import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, QrCode, ShieldCheck, Upload } from 'lucide-react';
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
import {
  CloverGreen,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
} from '../components/NeoDecorations';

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
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh] flex items-center justify-center px-5 py-16">
        <div className="nb-panel bg-[#FFFDF8] px-8 py-6 text-sm font-bold text-[#14141A]">
          Memuat halaman pembayaran...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh] flex items-center justify-center px-4 py-20">
        <div className="nb-panel max-w-md w-full bg-[#FFFDF8] p-8 text-center space-y-3">
          <h1 className="font-display text-2xl font-extrabold text-[#14141A]">
            Masuk untuk melanjutkan pembayaran
          </h1>
          <p className="text-sm font-medium text-[#52525B]">
            Pesanan dan lisensi unduhan terhubung secara aman ke akun terverifikasi Anda.
          </p>
          <Link
            to="/login"
            className="nb-btn mt-4 inline-block px-6 py-3 text-sm font-extrabold bg-[#F7CE38] text-[#14141A]"
          >
            Masuk Sekarang
          </Link>
        </div>
      </div>
    );
  }

  if (!product || product.isFree) {
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh] flex items-center justify-center px-4 py-20">
        <div className="nb-panel max-w-md w-full bg-[#FFFDF8] p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-extrabold text-[#14141A]">
            Produk tidak tersedia untuk pembayaran
          </h1>
          <Link
            to="/store"
            className="nb-btn inline-block px-6 py-3 text-sm font-extrabold bg-[#27B0DF] text-[#14141A]"
          >
            Kembali ke Toko Digital
          </Link>
        </div>
      </div>
    );
  }

  const price = getEffectivePrice(product.regularPrice, product.salePrice);

  return (
    <div className="relative bg-[#F5F0E6] min-h-[75vh] text-[#14141A] overflow-x-clip">
      <RingSticker
        color="#9B7EDE"
        className="hidden xl:block absolute top-14 left-8 w-11 h-11 -rotate-12 pointer-events-none"
      />
      <CloverGreen className="hidden xl:block absolute bottom-12 right-8 w-16 h-16 rotate-12 pointer-events-none opacity-85" />

      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 relative z-10 space-y-8">
        <header className="nb-panel bg-[#4356D6] text-white p-6 sm:p-8 relative overflow-hidden">
          <SparkleYellow className="hidden sm:block absolute top-5 right-20 w-8 h-8 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-20 h-20 rotate-12 pointer-events-none opacity-90" />
          <div className="relative z-10">
            <span className="inline-block px-2.5 py-0.5 text-[11px] font-extrabold bg-[#F7CE38] text-[#14141A] border-2 border-[#14141A] rounded-md mb-2">
              Pembayaran Terverifikasi
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Checkout Produk Digital
            </h1>
            <p className="mt-2 text-sm font-medium text-white/90 max-w-2xl">
              Verifikasi manual memastikan setiap pembelian template premium terkonfirmasi dengan aman sebelum akses unduhan diaktifkan.
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {!createdOrder ? (
              <form onSubmit={handleCreateOrder} className="nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-5">
                <h2 className="font-display text-lg font-extrabold text-[#14141A] pb-3 border-b-2 border-dashed border-[#14141A]/20">
                  1. Data pembeli &amp; metode pembayaran
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="co-name" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                      Nama lengkap
                    </label>
                    <input
                      id="co-name"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-phone" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                      WhatsApp / Telepon (opsional)
                    </label>
                    <input
                      id="co-phone"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="co-email" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                    Email untuk struk
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                  />
                </div>

                <div>
                  <span className="block text-xs font-extrabold text-[#14141A] mb-2">
                    Metode pembayaran
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setMethod('bank_transfer')}
                      className={`p-4 text-left rounded-xl border-2 transition-all ${
                        method === 'bank_transfer'
                          ? 'border-[#14141A] bg-[#F7CE38] shadow-[3px_3px_0_#14141A]'
                          : 'border-[#14141A]/50 bg-[#F5F0E6] hover:border-[#14141A]'
                      }`}
                    >
                      <p className="text-sm font-extrabold text-[#14141A] inline-flex items-center gap-2">
                        <CreditCard className="w-4 h-4" />
                        Transfer Bank Manual
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#14141A]/80">
                        Transfer &amp; unggah bukti
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMethod('qris')}
                      className={`p-4 text-left rounded-xl border-2 transition-all ${
                        method === 'qris'
                          ? 'border-[#14141A] bg-[#A6EE9D] shadow-[3px_3px_0_#14141A]'
                          : 'border-[#14141A]/50 bg-[#F5F0E6] hover:border-[#14141A]'
                      }`}
                    >
                      <p className="text-sm font-extrabold text-[#14141A] inline-flex items-center gap-2">
                        <QrCode className="w-4 h-4" />
                        QRIS Manual
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#14141A]/80">
                        Pindai kode QRIS merchant
                      </p>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="nb-btn w-full py-3 text-sm font-extrabold bg-[#27B0DF] text-[#14141A] disabled:opacity-60"
                >
                  {submitting ? 'Membuat Pesanan...' : `Buat Pesanan · ${formatIDR(price)}`}
                </button>
              </form>
            ) : createdOrder.status === 'payment_submitted' ? (
              <div className="nb-panel bg-[#A6EE9D] p-7 sm:p-8 space-y-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-[#14141A]" />
                  <h2 className="font-display text-2xl font-extrabold text-[#14141A]">
                    Bukti Pembayaran Terkirim
                  </h2>
                </div>
                <p className="text-sm font-medium text-[#14141A] leading-relaxed">
                  Pesanan <span className="font-mono font-extrabold">{createdOrder.orderNumber}</span> sedang menunggu verifikasi manual oleh admin SAPA TECH. Setelah ditandai <strong>Lunas</strong>, tombol unduhan akan terbuka otomatis di akun Anda.
                </p>
                <Link
                  to="/account"
                  className="nb-btn inline-block px-5 py-2.5 text-sm font-extrabold bg-[#FFFDF8] text-[#14141A]"
                >
                  Lihat Pesanan Saya
                </Link>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="nb-panel bg-[#F7CE38] p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-extrabold text-[#14141A]">
                      2. Petunjuk pembayaran
                    </h2>
                    <span className="font-mono text-xs font-extrabold px-2.5 py-1 bg-[#FFFDF8] border-2 border-[#14141A] rounded-lg">
                      {createdOrder.orderNumber}
                    </span>
                  </div>
                  <p className="text-sm text-[#14141A] font-mono tabular-nums">
                    Total tagihan: <strong>{formatIDR(createdOrder.amount)}</strong>
                  </p>

                  {createdOrder.paymentMethod === 'bank_transfer' ? (
                    paySettings?.bankAccountNumber ? (
                      <dl className="pt-3 border-t-2 border-dashed border-[#14141A]/30 text-sm space-y-1.5 bg-[#FFFDF8] p-4 rounded-xl border-2 border-[#14141A]">
                        <div className="flex justify-between gap-3"><dt className="font-bold text-[#52525B]">Bank</dt><dd className="font-extrabold">{paySettings.bankName}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="font-bold text-[#52525B]">Nomor Rekening</dt><dd className="font-mono font-extrabold">{paySettings.bankAccountNumber}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="font-bold text-[#52525B]">Atas Nama</dt><dd className="font-extrabold">{paySettings.bankAccountHolder}</dd></div>
                      </dl>
                    ) : (
                      <p className="pt-3 border-t-2 border-dashed border-[#14141A]/30 text-xs font-bold text-[#14141A]">
                        Detail rekening bank belum diatur. Lengkapi di menu Admin &gt; Pengaturan sebelum menerima transfer langsung.
                      </p>
                    )
                  ) : paySettings?.qrisImageUrl ? (
                    <div className="pt-3 border-t-2 border-dashed border-[#14141A]/30">
                      <SafeImage
                        src={paySettings.qrisImageUrl}
                        alt="Kode pembayaran QRIS merchant"
                        className="max-w-xs border-2 border-[#14141A] rounded-xl bg-white p-2 shadow-[3px_3px_0_#14141A]"
                      />
                    </div>
                  ) : (
                    <p className="pt-3 border-t-2 border-dashed border-[#14141A]/30 text-xs font-bold text-[#14141A]">
                      Kode QRIS merchant belum diatur. Tambahkan URL gambar QRIS yang valid di menu Admin &gt; Pengaturan.
                    </p>
                  )}
                </div>

                <form onSubmit={handleSubmitProof} className="nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-4">
                  <h2 className="font-display text-lg font-extrabold text-[#14141A]">
                    3. Unggah bukti pembayaran
                  </h2>

                  <div>
                    <label htmlFor="pay-sender" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                      Nama pemilik rekening pengirim
                    </label>
                    <input
                      id="pay-sender"
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                    />
                  </div>

                  <div>
                    <label htmlFor="pay-file" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                      File bukti transfer (JPG, PNG, atau PDF — maks 5 MB)
                    </label>
                    <label
                      htmlFor="pay-file"
                      className="flex items-center gap-3 px-4 py-3 border-2 border-dashed border-[#14141A] rounded-xl bg-[#F5F0E6] text-xs font-bold text-[#14141A] cursor-pointer hover:bg-[#A6EE9D]/40"
                    >
                      <Upload className="w-4 h-4 shrink-0" />
                      <span className="truncate">{proofFile ? proofFile.name : 'Pilih gambar bukti atau PDF'}</span>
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
                    <label htmlFor="pay-url" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                      Atau tempel URL gambar bukti (https://...)
                    </label>
                    <input
                      id="pay-url"
                      type="url"
                      value={proofUrl}
                      onChange={(e) => setProofUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                    />
                  </div>

                  <div>
                    <label htmlFor="pay-note" className="block text-xs font-extrabold text-[#14141A] mb-1.5">
                      Catatan (opsional)
                    </label>
                    <input
                      id="pay-note"
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                      placeholder="Waktu transfer atau nomor referensi"
                      className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="nb-btn w-full py-3 text-sm font-extrabold bg-[#A6EE9D] text-[#14141A] disabled:opacity-60"
                  >
                    {submitting ? 'Mengirim Bukti...' : 'Kirim Bukti Pembayaran'}
                  </button>
                </form>
              </div>
            )}
          </div>

          <aside className="lg:col-span-5 lg:sticky lg:top-24 nb-panel bg-[#C7B9EE] p-6 space-y-5">
            <h2 className="font-display text-base font-extrabold text-[#14141A]">
              Ringkasan Pesanan
            </h2>
            <div className="flex items-start gap-4 p-3.5 bg-[#FFFDF8] border-2 border-[#14141A] rounded-xl shadow-[3px_3px_0_#14141A]">
              <SafeImage
                src={product.previewImage}
                alt={product.name}
                className="w-20 h-16 object-cover border-2 border-[#14141A] rounded-lg shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-extrabold text-[#14141A]">
                  {product.name}
                </p>
                <p className="mt-1 text-xs font-mono font-bold text-[#52525B]">
                  {product.fileFormat}
                </p>
              </div>
            </div>
            <div className="flex justify-between items-baseline p-3.5 bg-[#F7CE38] border-2 border-[#14141A] rounded-xl text-sm font-mono tabular-nums">
              <span className="text-[#14141A] font-sans font-extrabold">Total Bayar</span>
              <span className="text-lg font-extrabold text-[#14141A]">{formatIDR(price)}</span>
            </div>
            <div className="flex items-start gap-2.5 text-xs font-semibold text-[#14141A]/90 bg-[#FFFDF8] p-3.5 rounded-xl border-2 border-[#14141A]">
              <ShieldCheck className="w-4 h-4 text-[#4356D6] shrink-0 mt-0.5" />
              <span>
                Pesanan tidak pernah otomatis ditandai lunas. Unduhan hanya terbuka setelah verifikasi resmi dari admin.
              </span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
