import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Upload } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatIDR, getEffectivePrice, isSafeUrl, makeId, updatePageMeta } from '../lib/utils';
import type { Order, PaymentMethod, Product, SiteSettings } from '../types/models';
import { SafeImage } from '../components/SafeImage';

export function CheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, profile, authReady } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [paySettings, setPaySettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const [senderName, setSenderName] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    updatePageMeta({
      title: 'Pembayaran | Toko Digital SAPA TECH',
      description: 'Selesaikan pesanan template digital Anda melalui transfer bank manual atau QRIS terverifikasi.',
    });
  }, []);

  useEffect(() => {
    if (profile || user) {
      setCustomerName((v) => v || profile?.displayName || user?.displayName || '');
      setCustomerEmail((v) => v || user?.email || '');
      setSenderName((v) => v || profile?.displayName || user?.displayName || '');
    }
  }, [profile, user]);

  useEffect(() => {
    async function load() {
      if (!slug) return;
      setLoading(true);
      try {
        const snap = await getDocs(
          query(
            collection(db, 'products'),
            where('slug', '==', slug),
            where('status', '==', 'active'),
            limit(1),
          ),
        );
        const found = snap.docs.length ? (snap.docs[0].data() as Product) : null;
        setProduct(found);

        if (user?.emailVerified) {
          const paySnap = await getDoc(doc(db, 'siteSettings', 'payment'));
          if (paySnap.exists()) {
            setPaySettings(paySnap.data() as SiteSettings);
          }
        }
      } catch (err) {
        console.error('Checkout load error:', err);
      } finally {
        setLoading(false);
      }
    }

    if (authReady) void load();
  }, [slug, user, authReady]);

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !product) {
      navigate('/login');
      return;
    }
    if (!user.emailVerified) {
      showToast('Harap verifikasi alamat email Anda sebelum membuat pesanan.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const orderId = makeId('ord');
      const orderNumber = `ST-${Date.now().toString().slice(-6)}`;
      const amount = getEffectivePrice(product.regularPrice, product.salePrice);

      const payload: Order = {
        id: orderId,
        orderNumber,
        userId: user.uid,
        customerName: customerName.trim().slice(0, 120),
        customerEmail: customerEmail.trim().slice(0, 200),
        customerPhone: customerPhone.trim().slice(0, 40),
        productId: product.id,
        productName: product.name.slice(0, 160),
        amount,
        currency: 'IDR',
        paymentMethod: method,
        status: 'awaiting_payment',
      };

      await setDoc(doc(db, 'orders', orderId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setCreatedOrder(payload);
      showToast('Pesanan dibuat. Silakan ikuti petunjuk pembayaran di bawah ini.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitProof = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !createdOrder) return;
    setSubmitting(true);
    try {
      let finalProofUrl = proofUrl.trim();
      if (proofFile) {
        const storageRef = ref(
          storage,
          `private/payment-proofs/${user.uid}/${createdOrder.id}-${proofFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        );
        await uploadBytes(storageRef, proofFile);
        finalProofUrl = await getDownloadURL(storageRef);
      }

      if (!finalProofUrl || !isSafeUrl(finalProofUrl)) {
        showToast('Unggah gambar/PDF bukti transfer atau masukkan URL bukti yang valid.', 'error');
        setSubmitting(false);
        return;
      }

      const paymentId = makeId('pay');
      await setDoc(doc(db, 'payments', paymentId), {
        id: paymentId,
        orderId: createdOrder.id,
        userId: user.uid,
        amount: createdOrder.amount,
        method: createdOrder.paymentMethod,
        senderName: senderName.trim().slice(0, 120),
        proofUrl: finalProofUrl.slice(0, 1000),
        status: 'submitted',
        notes: proofNote.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'orders', createdOrder.id), {
        status: 'payment_submitted',
        paymentProofUrl: finalProofUrl.slice(0, 1000),
        paymentNote: proofNote.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });

      setCreatedOrder({ ...createdOrder, status: 'payment_submitted', paymentProofUrl: finalProofUrl });
      showToast('Bukti pembayaran terkirim. Admin akan segera memverifikasi pembayaran Anda.', 'success');
    } catch (err) {
      console.error('Payment proof submission error:', err);
      showToast('Gagal mengunggah bukti. Pastikan Firebase Storage sudah aktif, atau tempel URL bukti yang aman.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !authReady) {
    return <div className="max-w-[960px] mx-auto px-5 py-16 text-sm text-[#71717A]">Memuat halaman pembayaran...</div>;
  }

  if (!user) {
    return (
      <div className="max-w-[540px] mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#171923]">Masuk untuk melanjutkan pembayaran</h1>
        <p className="mt-2 text-sm text-[#71717A]">
          Pesanan dan lisensi unduhan terhubung secara aman ke akun terverifikasi Anda.
        </p>
        <Link to="/login" className="mt-6 inline-block px-6 py-3 text-sm font-medium bg-[#171923] text-white">
          Masuk
        </Link>
      </div>
    );
  }

  if (!product || product.isFree) {
    return (
      <div className="max-w-[540px] mx-auto px-5 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#171923]">Produk tidak tersedia untuk pembayaran</h1>
        <Link to="/store" className="mt-6 inline-block px-6 py-3 text-sm font-medium bg-[#171923] text-white">
          Kembali ke Toko Digital
        </Link>
      </div>
    );
  }

  const price = getEffectivePrice(product.regularPrice, product.salePrice);

  return (
    <div className="max-w-[1080px] mx-auto px-5 lg:px-8 py-12 lg:py-16">
      <h1 className="font-display text-3xl font-bold tracking-tight text-[#171923] mb-2">
        Checkout Produk Digital
      </h1>
      <p className="text-sm text-[#71717A] mb-8">
        Verifikasi manual memastikan setiap pembelian template premium terkonfirmasi dengan aman sebelum akses unduhan diaktifkan.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          {!createdOrder ? (
            <form onSubmit={handleCreateOrder} className="border border-[#E5E7EB] bg-white p-7 space-y-5">
              <h2 className="font-display text-lg font-semibold text-[#171923]">
                1. Data pembeli &amp; metode pembayaran
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="co-name" className="block text-xs font-medium text-[#171923] mb-1.5">Nama lengkap</label>
                  <input
                    id="co-name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
                  />
                </div>
                <div>
                  <label htmlFor="co-phone" className="block text-xs font-medium text-[#171923] mb-1.5">WhatsApp / Telepon (opsional)</label>
                  <input
                    id="co-phone"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="co-email" className="block text-xs font-medium text-[#171923] mb-1.5">Email untuk struk</label>
                <input
                  id="co-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#171923] mb-2">Metode pembayaran</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMethod('bank_transfer')}
                    className={`p-4 text-left border transition-colors ${
                      method === 'bank_transfer' ? 'border-[#6366F1] bg-[#F5F6FA]' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#171923]">Transfer Bank Manual</p>
                    <p className="mt-1 text-xs text-[#71717A]">Transfer &amp; unggah bukti</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod('qris')}
                    className={`p-4 text-left border transition-colors ${
                      method === 'qris' ? 'border-[#6366F1] bg-[#F5F6FA]' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#171923]">QRIS Manual</p>
                    <p className="mt-1 text-xs text-[#71717A]">Pindai kode QRIS merchant</p>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-medium bg-[#171923] text-white hover:bg-[#2a2d3d] disabled:opacity-60"
              >
                {submitting ? 'Membuat Pesanan...' : `Buat Pesanan · ${formatIDR(price)}`}
              </button>
            </form>
          ) : createdOrder.status === 'payment_submitted' ? (
            <div className="border border-emerald-200 bg-emerald-50/40 p-8 space-y-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                <h2 className="font-display text-xl font-bold text-[#171923]">Bukti Pembayaran Terkirim</h2>
              </div>
              <p className="text-sm text-[#171923] leading-relaxed">
                Pesanan <span className="font-mono font-semibold">{createdOrder.orderNumber}</span> sedang menunggu verifikasi manual oleh admin SAPA TECH. Setelah ditandai <strong>Lunas</strong>, tombol unduhan akan terbuka otomatis di akun Anda.
              </p>
              <Link to="/account" className="inline-block px-5 py-2.5 text-sm font-medium bg-[#171923] text-white">
                Lihat Pesanan Saya
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="border border-[#E5E7EB] bg-[#F5F6FA] p-6 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-lg font-semibold text-[#171923]">
                    2. Petunjuk pembayaran
                  </h2>
                  <span className="font-mono text-xs text-[#6366F1] font-semibold">
                    {createdOrder.orderNumber}
                  </span>
                </div>
                <p className="text-sm text-[#171923] font-mono tabular-nums">
                  Total tagihan: <strong>{formatIDR(createdOrder.amount)}</strong>
                </p>

                {createdOrder.paymentMethod === 'bank_transfer' ? (
                  paySettings?.bankAccountNumber ? (
                    <dl className="pt-3 border-t border-[#D4D4D8] text-sm space-y-1.5">
                      <div className="flex justify-between"><dt className="text-[#71717A]">Bank</dt><dd className="font-medium">{paySettings.bankName}</dd></div>
                      <div className="flex justify-between"><dt className="text-[#71717A]">Nomor Rekening</dt><dd className="font-mono font-semibold">{paySettings.bankAccountNumber}</dd></div>
                      <div className="flex justify-between"><dt className="text-[#71717A]">Atas Nama</dt><dd className="font-medium">{paySettings.bankAccountHolder}</dd></div>
                    </dl>
                  ) : (
                    <p className="pt-3 border-t border-[#D4D4D8] text-xs text-amber-900">
                      Detail rekening bank belum diatur. Lengkapi di menu Admin &gt; Pengaturan sebelum menerima transfer langsung.
                    </p>
                  )
                ) : paySettings?.qrisImageUrl ? (
                  <div className="pt-3 border-t border-[#D4D4D8]">
                    <SafeImage
                      src={paySettings.qrisImageUrl}
                      alt="Kode pembayaran QRIS merchant"
                      className="max-w-xs border border-[#E5E7EB] bg-white p-2"
                    />
                  </div>
                ) : (
                  <p className="pt-3 border-t border-[#D4D4D8] text-xs text-amber-900">
                    Kode QRIS merchant belum diatur. Tambahkan URL gambar QRIS yang valid di menu Admin &gt; Pengaturan.
                  </p>
                )}
              </div>

              <form onSubmit={handleSubmitProof} className="border border-[#E5E7EB] bg-white p-7 space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#171923]">
                  3. Unggah bukti pembayaran
                </h2>

                <div>
                  <label htmlFor="pay-sender" className="block text-xs font-medium text-[#171923] mb-1.5">Nama pemilik rekening pengirim</label>
                  <input
                    id="pay-sender"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
                  />
                </div>

                <div>
                  <label htmlFor="pay-file" className="block text-xs font-medium text-[#171923] mb-1.5">
                    File bukti transfer (JPG, PNG, atau PDF — maks 5 MB)
                  </label>
                  <label
                    htmlFor="pay-file"
                    className="flex items-center gap-3 px-4 py-3 border border-dashed border-[#D4D4D8] bg-[#F5F6FA] text-xs text-[#71717A] cursor-pointer hover:border-[#6366F1]"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{proofFile ? proofFile.name : 'Pilih gambar bukti atau PDF'}</span>
                    <input
                      id="pay-file"
                      type="file"
                      accept="image/*,application/pdf"
                      className="sr-only"
                      onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <div>
                  <label htmlFor="pay-url" className="block text-xs font-medium text-[#171923] mb-1.5">
                    Atau tempel URL gambar bukti (https://...)
                  </label>
                  <input
                    id="pay-url"
                    type="url"
                    value={proofUrl}
                    onChange={(e) => setProofUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
                  />
                </div>

                <div>
                  <label htmlFor="pay-note" className="block text-xs font-medium text-[#171923] mb-1.5">Catatan (opsional)</label>
                  <input
                    id="pay-note"
                    value={proofNote}
                    onChange={(e) => setProofNote(e.target.value)}
                    placeholder="Waktu transfer atau nomor referensi"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E5E7EB] focus:outline-none focus:border-[#6366F1]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 text-sm font-medium bg-[#6366F1] text-white hover:bg-[#4F46E5] disabled:opacity-60"
                >
                  {submitting ? 'Mengirim Bukti...' : 'Kirim Bukti Pembayaran'}
                </button>
              </form>
            </div>
          )}
        </div>

        <aside className="lg:col-span-5 border border-[#E5E7EB] bg-[#F5F6FA] p-6 space-y-5">
          <h2 className="font-display text-sm font-semibold text-[#171923]">Ringkasan Pesanan</h2>
          <div className="flex items-start gap-4 pb-5 border-b border-[#D4D4D8]">
            <SafeImage
              src={product.previewImage}
              alt={product.name}
              className="w-20 h-16 object-cover border border-[#E5E7EB] shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-[#171923]">{product.name}</p>
              <p className="mt-1 text-xs text-[#71717A]">{product.fileFormat}</p>
            </div>
          </div>
          <div className="flex justify-between text-sm font-mono tabular-nums">
            <span className="text-[#71717A] font-sans">Total</span>
            <span className="font-bold text-[#171923]">{formatIDR(price)}</span>
          </div>
          <div className="pt-4 border-t border-[#D4D4D8] flex items-start gap-2.5 text-xs text-[#71717A]">
            <ShieldCheck className="w-4 h-4 text-[#6366F1] shrink-0 mt-0.5" />
            <span>
              Pesanan tidak pernah otomatis ditandai lunas. Unduhan hanya terbuka setelah verifikasi resmi dari admin.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
