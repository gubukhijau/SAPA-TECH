import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  CreditCard,
  Download,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Package,
  Trash2,
  User,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useSiteBrand } from '../context/SiteBrandContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatIDR, isSafeUrl, makeId, updatePageMeta } from '../lib/utils';
import {
  isSafeMidtransUrl,
  loadSnapScript,
  type MidtransPublicConfig,
} from '../lib/midtransSnap';
import type { DownloadRecord, FavoriteItem, Order } from '../types/models';
import {
  CloverGreen,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
} from '../components/NeoDecorations';

function formatWhatsAppDigits(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export function AccountPage() {
  const { user, profile, role, isAdmin, authReady, logout, refreshProfile } = useAuth();
  const { brand } = useSiteBrand();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [orders, setOrders] = useState<Order[]>([]);
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resumingOrderId, setResumingOrderId] = useState('');
  const [popupOrderId, setPopupOrderId] = useState('');
  const [generatedPayUrls, setGeneratedPayUrls] = useState<Record<string, string>>({});
  const [generatedSnapTokens, setGeneratedSnapTokens] = useState<Record<string, string>>({});
  const [midtransCfg, setMidtransCfg] = useState<MidtransPublicConfig | null>(null);

  useEffect(() => {
    updatePageMeta({
      title: 'Akun Saya | SAPA TECH',
      description: 'Kelola pesanan SAPA TECH, unduhan resmi, dan favorit yang tersimpan.',
    });
  }, []);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }

    async function load() {
      if (!user) return;
      setLoading(true);
      try {
        const [ordSnap, dlSnap, favSnap, cfgResp] = await Promise.all([
          getDocs(query(collection(db, 'orders'), where('userId', '==', user.uid), limit(50))),
          getDocs(query(collection(db, 'downloads'), where('userId', '==', user.uid), limit(50))),
          getDocs(query(collection(db, 'favorites'), where('userId', '==', user.uid), limit(50))),
          fetch('/api/midtrans/config').catch(() => null),
        ]);
        setOrders(ordSnap.docs.map((d) => d.data() as Order));
        setDownloads(dlSnap.docs.map((d) => d.data() as DownloadRecord));
        setFavorites(favSnap.docs.map((d) => d.data() as FavoriteItem));
        if (cfgResp && cfgResp.ok) {
          const cfgData = (await cfgResp.json()) as MidtransPublicConfig;
          setMidtransCfg(cfgData);
          if (cfgData.enabled && cfgData.clientKey && cfgData.snapScriptUrl) {
            void loadSnapScript(cfgData.snapScriptUrl, cfgData.clientKey);
          }
        }
      } catch (err) {
        console.error('Account data error:', err);
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [user, authReady, navigate]);

  const handleSaveProfile = async () => {
    if (!user || !user.emailVerified) {
      showToast('Harap verifikasi email Anda untuk memperbarui profil.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: displayName.trim().slice(0, 120),
        phone: phone.trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      showToast('Profil berhasil diperbarui.', 'success');
    } catch {
      showToast('Gagal memperbarui profil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAuthorizedDownload = async (order: Order) => {
    if (!user || order.status !== 'paid') return;
    try {
      const dlId = makeId('dl');
      await setDoc(doc(db, 'downloads', dlId), {
        id: dlId,
        userId: user.uid,
        productId: order.productId,
        productName: order.productName,
        orderId: order.id,
        isFree: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const res = await fetch('/api/downloads/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: order.productId,
          productName: order.productName,
          isFree: false,
          orderId: order.id,
        }),
      });
      const data = await res.json();
      showToast(data.message || 'Pembelian terverifikasi dan unduhan dicatat.', 'info');
    } catch {
      showToast('Gagal memverifikasi unduhan saat ini.', 'error');
    }
  };

  const handleRemoveFavorite = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'favorites', id));
      setFavorites((prev) => prev.filter((f) => f.id !== id));
      showToast('Dihapus dari favorit.', 'success');
    } catch {
      showToast('Gagal menghapus favorit.', 'error');
    }
  };

  if (!user) return null;

  const avatarUrl = profile?.photoURL || user.photoURL || '';
  const showAvatar = Boolean(avatarUrl && isSafeUrl(avatarUrl));
  const initials = (profile?.displayName || user.displayName || user.email || 'ST')
    .slice(0, 2)
    .toUpperCase();
  const roleLabel =
    role === 'super_admin' ? 'Super Admin' : role === 'author' ? 'Penulis' : 'Pelanggan';
  const adminWaDigits = formatWhatsAppDigits(brand.whatsappNumber);

  const getOrderPaymentUrl = (ord: Order): string => {
    const candidate = ord.midtransRedirectUrl || generatedPayUrls[ord.id] || '';
    return isSafeMidtransUrl(candidate) ? candidate : '';
  };

  const getOrderSnapToken = (ord: Order): string =>
    (ord.midtransToken || generatedSnapTokens[ord.id] || '').trim();

  const requestOrderTransaction = async (ord: Order) => {
    const txResp = await fetch('/api/midtrans/transaction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        productId: ord.productId,
        customerName: ord.customerName || profile?.displayName || user.displayName || 'Pelanggan',
        customerEmail: ord.customerEmail || user.email || '',
        customerPhone: ord.customerPhone || '',
      }),
    });
    const txData = await txResp.json().catch(() => ({}));
    return { ok: txResp.ok, data: txData };
  };

  const handleAlreadyTakenOrder = async (ord: Order) => {
    const statusResp = await fetch(
      `/api/midtrans/status?orderId=${encodeURIComponent(ord.orderNumber)}`,
    );
    const statusData = await statusResp.json().catch(() => null);
    if (statusResp.ok && statusData?.isPaid) {
      navigate(`/payment/success?order_id=${encodeURIComponent(ord.orderNumber)}`);
      return;
    }
    navigate(`/payment/finish?order_id=${encodeURIComponent(ord.orderNumber)}`);
  };

  const handleOpenSnapPopup = async (ord: Order) => {
    setPopupOrderId(ord.id);
    try {
      let cfg = midtransCfg;
      if (!cfg) {
        const cfgResp = await fetch('/api/midtrans/config').catch(() => null);
        if (cfgResp && cfgResp.ok) {
          cfg = (await cfgResp.json()) as MidtransPublicConfig;
          setMidtransCfg(cfg);
        }
      }

      let token = getOrderSnapToken(ord);
      let fallbackUrl = getOrderPaymentUrl(ord);

      if (!token) {
        const { ok, data } = await requestOrderTransaction(ord);
        if (!ok || !data?.token) {
          const errMsg = String(data?.error || '');
          if (/already been taken/i.test(errMsg)) {
            await handleAlreadyTakenOrder(ord);
            return;
          }
          showToast(errMsg || 'Token popup Midtrans belum tersedia untuk pesanan ini.', 'error');
          return;
        }
        token = String(data.token).trim();
        setGeneratedSnapTokens((prev) => ({ ...prev, [ord.id]: token }));
        const nextUrl = String(data?.redirectUrl || '');
        if (isSafeMidtransUrl(nextUrl)) {
          fallbackUrl = nextUrl;
          setGeneratedPayUrls((prev) => ({ ...prev, [ord.id]: nextUrl }));
        }
      }

      if (!cfg?.enabled || !cfg.clientKey) {
        if (fallbackUrl) {
          window.location.assign(fallbackUrl);
        } else {
          showToast('Konfigurasi Midtrans belum aktif di Admin > Pengaturan.', 'error');
        }
        return;
      }

      const loaded = await loadSnapScript(cfg.snapScriptUrl, cfg.clientKey);
      if (!loaded || !window.snap) {
        if (fallbackUrl) {
          showToast('Popup gagal dimuat, membuka halaman pembayaran Midtrans...', 'info');
          window.location.assign(fallbackUrl);
        } else {
          showToast('Popup Midtrans gagal dimuat. Coba tombol Lanjutkan Pembayaran.', 'error');
        }
        return;
      }

      window.snap.pay(token, {
        onSuccess: () => {
          navigate(`/payment/success?order_id=${encodeURIComponent(ord.orderNumber)}`);
        },
        onPending: () => {
          showToast('Pembayaran masih menunggu penyelesaian di Midtrans.', 'info');
        },
        onError: () => {
          navigate(`/payment/failed?order_id=${encodeURIComponent(ord.orderNumber)}&reason=payment_failed`);
        },
        onClose: () => {
          showToast('Popup pembayaran ditutup. Anda bisa membukanya kembali kapan saja.', 'info');
        },
      });
    } catch {
      showToast('Gagal membuka popup pembayaran Midtrans.', 'error');
    } finally {
      setPopupOrderId('');
    }
  };

  const handleResumePayment = async (ord: Order) => {
    const existingUrl = getOrderPaymentUrl(ord);
    if (existingUrl) {
      window.location.assign(existingUrl);
      return;
    }

    setResumingOrderId(ord.id);
    try {
      const { ok, data } = await requestOrderTransaction(ord);
      const nextUrl = String(data?.redirectUrl || '');
      if (ok && data?.token) {
        setGeneratedSnapTokens((prev) => ({ ...prev, [ord.id]: String(data.token).trim() }));
      }
      if (ok && isSafeMidtransUrl(nextUrl)) {
        setGeneratedPayUrls((prev) => ({ ...prev, [ord.id]: nextUrl }));
        window.location.assign(nextUrl);
        return;
      }

      const errMsg = String(data?.error || '');
      if (/already been taken/i.test(errMsg)) {
        await handleAlreadyTakenOrder(ord);
        return;
      }

      showToast(errMsg || 'Link pembayaran belum tersedia untuk pesanan ini.', 'error');
    } catch {
      showToast('Gagal membuka link pembayaran Midtrans.', 'error');
    } finally {
      setResumingOrderId('');
    }
  };

  const buildOrderWaUrl = (ord?: Order): string => {
    if (adminWaDigits.length < 8) return '';
    const buyerName = ord?.customerName || profile?.displayName || user.displayName || 'Pelanggan';
    const buyerEmail = ord?.customerEmail || user.email || '-';
    const lines = ord
      ? [
          `Halo Admin ${brand.siteName || 'SAPA TECH'}, saya ingin menanyakan pesanan yang sudah dibayar:`,
          '',
          `No. Pesanan: ${ord.orderNumber}`,
          `Produk: ${ord.productName}`,
          `Total: ${formatIDR(ord.amount)}`,
          `Status: Lunas`,
          `Nama: ${buyerName}`,
          `Email: ${buyerEmail}`,
          '',
          'Mohon bantuannya terkait akses produk. Terima kasih.',
        ]
      : [
          `Halo Admin ${brand.siteName || 'SAPA TECH'}, saya butuh bantuan terkait pesanan produk digital.`,
          `Nama: ${buyerName}`,
          `Email: ${buyerEmail}`,
          '',
          'Mohon bantuannya. Terima kasih.',
        ];
    return `https://wa.me/${adminWaDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const pendingOrder = orders.find((o) => o.status !== 'paid');
  const paidOrder = orders.find((o) => o.status === 'paid');
  const pendingHeaderUrl = pendingOrder ? getOrderPaymentUrl(pendingOrder) : '';
  const contactAdminWaUrl = buildOrderWaUrl(paidOrder);

  return (
    <div className="relative bg-[#F5F0E6] min-h-[75vh] text-[#14141A] overflow-x-clip">
      <RingSticker
        color="#9B7EDE"
        className="hidden xl:block absolute top-14 left-6 w-11 h-11 -rotate-12 pointer-events-none"
      />
      <CloverGreen className="hidden xl:block absolute bottom-12 right-8 w-16 h-16 rotate-12 pointer-events-none opacity-85" />

      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8 relative z-10">
        {/* Neo-Brutalist Electric Blue Account Header */}
        <div className="nb-panel bg-[#4356D6] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
          <SparkleYellow className="hidden sm:block absolute top-4 right-56 w-8 h-8 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-20 h-20 rotate-12 pointer-events-none opacity-90" />

          <div className="flex items-center gap-4 min-w-0 relative z-10">
            <div className="w-16 h-16 rounded-2xl border-2 border-[#14141A] shadow-[3px_3px_0_#14141A] bg-[#F7CE38] overflow-hidden flex items-center justify-center shrink-0">
              {showAvatar ? (
                <img
                  src={avatarUrl}
                  alt={profile?.displayName || user.email || 'Profil'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-xl font-extrabold text-[#14141A]">
                  {initials}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <span className="inline-block px-2.5 py-0.5 text-[11px] font-extrabold bg-[#A6EE9D] text-[#14141A] border-2 border-[#14141A] rounded-md">
                Akun {roleLabel}
              </span>
              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white truncate">
                {profile?.displayName || user.email}
              </h1>
              <p className="text-xs font-mono text-white/85 truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 relative z-10 shrink-0">
            {isAdmin && (
              <Link
                to="/admin"
                className="nb-btn inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold bg-[#F7CE38] text-[#14141A]"
              >
                <LayoutDashboard className="w-4 h-4" />
                Dasbor Admin
              </Link>
            )}
            <button
              type="button"
              onClick={() => logout().then(() => navigate('/'))}
              className="nb-btn inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold bg-[#F46024] text-white"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>

        {/* Profile Settings & Account Data */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-4 nb-panel bg-[#FFFDF8] p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b-2 border-dashed border-[#14141A]/20">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#C7B9EE] border-2 border-[#14141A]">
                <User className="w-4 h-4 text-[#14141A]" />
              </span>
              <h2 className="font-display text-base font-extrabold text-[#14141A]">
                Detail Profil
              </h2>
            </div>

            <div>
              <label
                htmlFor="acc-name"
                className="block text-xs font-extrabold text-[#14141A] mb-1.5"
              >
                Nama Tampilan
              </label>
              <input
                id="acc-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-medium border-2 border-[#14141A] rounded-xl bg-[#F5F0E6] focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
              />
            </div>

            <div>
              <label
                htmlFor="acc-phone"
                className="block text-xs font-extrabold text-[#14141A] mb-1.5"
              >
                Telepon / WhatsApp
              </label>
              <input
                id="acc-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono border-2 border-[#14141A] rounded-xl bg-[#F5F0E6] focus:outline-none focus:bg-white focus:shadow-[3px_3px_0_#4356D6] transition-shadow"
              />
            </div>

            <p className="text-xs font-mono text-[#52525B] break-all">{user.email}</p>

            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={saving}
              className="nb-btn w-full py-2.5 text-xs font-extrabold bg-[#27B0DF] text-[#14141A] disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>

          <div className="lg:col-span-8 space-y-6">
            {/* Orders */}
            <div className="nb-panel bg-[#FFFDF8] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#F7CE38] border-2 border-[#14141A]">
                    <Package className="w-4 h-4 text-[#14141A]" />
                  </span>
                  <h2 className="font-display text-xl font-extrabold text-[#14141A]">Pesanan Saya</h2>
                </div>

                {pendingOrder ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={popupOrderId === pendingOrder.id}
                      onClick={() => void handleOpenSnapPopup(pendingOrder)}
                      className="nb-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#F7CE38] text-[#14141A] whitespace-nowrap disabled:opacity-60"
                    >
                      <CreditCard className="w-4 h-4" />
                      {popupOrderId === pendingOrder.id ? 'Membuka Popup...' : 'Popup Midtrans'}
                    </button>
                    {pendingHeaderUrl ? (
                      <a
                        href={pendingHeaderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nb-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#27B0DF] text-[#14141A] whitespace-nowrap"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Lanjutkan Pembayaran
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={resumingOrderId === pendingOrder.id}
                        onClick={() => void handleResumePayment(pendingOrder)}
                        className="nb-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#27B0DF] text-[#14141A] whitespace-nowrap disabled:opacity-60"
                      >
                        <ExternalLink className="w-4 h-4" />
                        {resumingOrderId === pendingOrder.id
                          ? 'Membuka...'
                          : 'Lanjutkan Pembayaran'}
                      </button>
                    )}
                  </div>
                ) : contactAdminWaUrl ? (
                  <a
                    href={contactAdminWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nb-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#A6EE9D] text-[#14141A] whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Hubungi Admin
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        'Nomor WhatsApp admin belum diatur. Tambahkan di Admin > Profil & Identitas.',
                        'info',
                      )
                    }
                    className="nb-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-[#F5F0E6] text-[#14141A] whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Hubungi Admin
                  </button>
                )}
              </div>

              {loading ? (
                <p className="text-sm font-medium text-[#52525B]">Memuat pesanan...</p>
              ) : orders.length === 0 ? (
                <div className="border-2 border-dashed border-[#14141A]/30 rounded-xl bg-[#F5F0E6] p-5 text-sm font-medium text-[#52525B]">
                  Anda belum memiliki pesanan.{' '}
                  <Link to="/store" className="font-bold text-[#4356D6] underline">
                    Jelajahi Toko Digital
                  </Link>
                  .
                </div>
              ) : (
                <div className="overflow-x-auto border-2 border-[#14141A] rounded-xl">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-[#F7CE38] border-b-2 border-[#14141A] text-xs font-extrabold text-[#14141A]">
                      <tr>
                        <th className="px-4 py-3">Pesanan</th>
                        <th className="px-4 py-3">Produk</th>
                        <th className="px-4 py-3">Nominal</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#14141A]/20">
                      {orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#F5F0E6]/70">
                          <td className="px-4 py-3 font-mono text-xs font-bold">
                            {ord.orderNumber}
                          </td>
                          <td className="px-4 py-3 font-bold text-[#14141A]">{ord.productName}</td>
                          <td className="px-4 py-3 font-mono text-xs font-bold tabular-nums">
                            {formatIDR(ord.amount)}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span
                              className={`inline-block px-2 py-0.5 text-[10px] font-extrabold border border-[#14141A] rounded-md ${
                                ord.status === 'paid'
                                  ? 'bg-[#A6EE9D]'
                                  : ord.status === 'payment_submitted'
                                    ? 'bg-[#27B0DF]'
                                    : ord.status === 'rejected'
                                      ? 'bg-[#F46024] text-white'
                                      : 'bg-[#F7CE38]'
                              }`}
                            >
                              {ord.status === 'paid'
                                ? 'Lunas'
                                : ord.status === 'payment_submitted'
                                  ? 'Menunggu Verifikasi'
                                  : ord.status === 'awaiting_payment'
                                    ? 'Menunggu Pembayaran'
                                    : ord.status === 'rejected'
                                      ? 'Ditolak'
                                      : ord.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {ord.status === 'paid' ? (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleAuthorizedDownload(ord)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold bg-[#A6EE9D] border border-[#14141A] rounded-md hover:bg-[#F7CE38]"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  Unduh
                                </button>
                                {buildOrderWaUrl(ord) ? (
                                  <a
                                    href={buildOrderWaUrl(ord)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold bg-[#C7B9EE] text-[#14141A] border border-[#14141A] rounded-md hover:bg-[#F7CE38]"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    Hubungi Admin
                                  </a>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      showToast(
                                        'Nomor WhatsApp admin belum diatur. Tambahkan di Admin > Profil & Identitas.',
                                        'info',
                                      )
                                    }
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold bg-[#F5F0E6] text-[#52525B] border border-[#14141A] rounded-md hover:bg-[#F7CE38] hover:text-[#14141A]"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    Hubungi Admin
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={popupOrderId === ord.id}
                                  onClick={() => void handleOpenSnapPopup(ord)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold bg-[#F7CE38] text-[#14141A] border border-[#14141A] rounded-md hover:bg-[#A6EE9D] disabled:opacity-60"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  {popupOrderId === ord.id ? 'Membuka...' : 'Popup Midtrans'}
                                </button>
                                {getOrderPaymentUrl(ord) ? (
                                  <a
                                    href={getOrderPaymentUrl(ord)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold bg-[#27B0DF] text-[#14141A] border border-[#14141A] rounded-md hover:bg-[#F7CE38]"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    Lanjutkan Pembayaran
                                  </a>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={resumingOrderId === ord.id}
                                    onClick={() => void handleResumePayment(ord)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-extrabold bg-[#27B0DF] text-[#14141A] border border-[#14141A] rounded-md hover:bg-[#F7CE38] disabled:opacity-60"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    {resumingOrderId === ord.id
                                      ? 'Membuka...'
                                      : 'Lanjutkan Pembayaran'}
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Downloads History */}
            <div className="nb-panel bg-[#FFFDF8] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#A6EE9D] border-2 border-[#14141A]">
                  <Download className="w-4 h-4 text-[#14141A]" />
                </span>
                <h2 className="font-display text-xl font-extrabold text-[#14141A]">
                  Riwayat Unduhan
                </h2>
              </div>

              {downloads.length === 0 ? (
                <p className="text-sm font-medium text-[#52525B]">
                  Belum ada riwayat unduhan yang tercatat.
                </p>
              ) : (
                <ul className="divide-y-2 divide-[#14141A]/15 border-2 border-[#14141A] rounded-xl bg-[#F5F0E6]">
                  {downloads.map((dl) => (
                    <li
                      key={dl.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="font-bold text-[#14141A]">{dl.productName}</span>
                      <span className="text-xs font-mono font-semibold text-[#52525B] shrink-0">
                        {dl.isFree ? 'Gratis' : 'Dibeli'} · {formatDate(dl.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Favorites */}
            <div className="nb-panel bg-[#FFFDF8] p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#C7B9EE] border-2 border-[#14141A]">
                  <Bookmark className="w-4 h-4 text-[#14141A]" />
                </span>
                <h2 className="font-display text-xl font-extrabold text-[#14141A]">
                  Favorit Tersimpan
                </h2>
              </div>

              {favorites.length === 0 ? (
                <p className="text-sm font-medium text-[#52525B]">
                  Belum ada artikel atau template yang disimpan.
                </p>
              ) : (
                <ul className="divide-y-2 divide-[#14141A]/15 border-2 border-[#14141A] rounded-xl bg-[#F5F0E6]">
                  {favorites.map((fav) => (
                    <li
                      key={fav.id}
                      className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                    >
                      <Link
                        to={
                          fav.itemType === 'article'
                            ? `/tutorials/${fav.itemSlug}`
                            : `/store/${fav.itemSlug}`
                        }
                        className="font-bold text-[#14141A] hover:text-[#4356D6] hover:underline"
                      >
                        {fav.itemTitle}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveFavorite(fav.id)}
                        aria-label="Hapus favorit"
                        className="p-1.5 rounded-lg border border-transparent text-[#52525B] hover:text-[#F46024] hover:border-[#14141A] hover:bg-[#FFFDF8]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
