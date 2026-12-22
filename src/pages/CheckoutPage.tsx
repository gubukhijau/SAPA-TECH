import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatIDR, getEffectivePrice, makeId, updatePageMeta } from '../lib/utils';
import type { Order, Product } from '../types/models';
import { SafeImage } from '../components/SafeImage';
import {
  CloverGreen,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
} from '../components/NeoDecorations';

interface MidtransPublicConfig {
  enabled: boolean;
  configuredEnabled: boolean;
  isProduction: boolean;
  merchantId: string;
  clientKey: string;
  serverKeyConfigured: boolean;
  serverKeyMode?: string;
  keyIssue?: string | null;
  keyIssueMessage?: string | null;
  snapScriptUrl: string;
  source: 'env' | 'settings' | 'none';
}

interface MidtransStatusResult {
  orderId: string;
  transactionStatus: string;
  fraudStatus?: string;
  paymentType?: string;
  grossAmount?: number;
  transactionTime?: string;
  isPaid: boolean;
}

interface MidtransSnapInstance {
  pay: (
    token: string,
    callbacks?: {
      onSuccess?: (result: unknown) => void;
      onPending?: (result: unknown) => void;
      onError?: (result: unknown) => void;
      onClose?: () => void;
    },
  ) => void;
}

declare global {
  interface Window {
    snap?: MidtransSnapInstance;
  }
}

function loadSnapScript(scriptUrl: string, clientKey: string): Promise<boolean> {
  return new Promise((resolve) => {
    const existing = document.getElementById('midtrans-snap-script') as HTMLScriptElement | null;
    if (
      existing &&
      existing.src === scriptUrl &&
      existing.getAttribute('data-client-key') === clientKey &&
      window.snap
    ) {
      resolve(true);
      return;
    }
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.id = 'midtrans-snap-script';
    script.src = scriptUrl;
    script.setAttribute('data-client-key', clientKey);
    script.async = true;
    script.onload = () => resolve(Boolean(window.snap));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

function formatPaymentType(raw?: string): string {
  if (!raw) return 'Midtrans';
  const map: Record<string, string> = {
    bank_transfer: 'Virtual Account',
    echannel: 'Mandiri Bill',
    qris: 'QRIS',
    gopay: 'GoPay',
    shopeepay: 'ShopeePay',
    credit_card: 'Kartu Kredit / Debit',
    cstore: 'Minimarket',
  };
  return map[raw] || raw.replace(/_/g, ' ').toUpperCase();
}

export function CheckoutPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, profile, authReady } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [midtransCfg, setMidtransCfg] = useState<MidtransPublicConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [snapToken, setSnapToken] = useState('');
  const [redirectUrl, setRedirectUrl] = useState('');
  const [txStatus, setTxStatus] = useState<MidtransStatusResult | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  useEffect(() => {
    updatePageMeta({
      title: 'Pembayaran Midtrans | Toko Digital SAPA TECH',
      description:
        'Selesaikan pembelian template digital Anda secara aman dan instan melalui Midtrans Snap.',
    });
  }, []);

  useEffect(() => {
    if (profile || user) {
      setCustomerName((v) => v || profile?.displayName || user?.displayName || '');
      setCustomerEmail((v) => v || user?.email || '');
    }
  }, [profile, user]);

  useEffect(() => {
    async function load() {
      if (!slug) return;
      setLoading(true);
      try {
        const [prodSnap, cfgResp] = await Promise.all([
          getDocs(
            query(
              collection(db, 'products'),
              where('slug', '==', slug),
              where('status', '==', 'active'),
              limit(1),
            ),
          ),
          fetch('/api/midtrans/config').catch(() => null),
        ]);

        const found = prodSnap.docs.length ? (prodSnap.docs[0].data() as Product) : null;
        setProduct(found);

        if (cfgResp && cfgResp.ok) {
          const data = (await cfgResp.json()) as MidtransPublicConfig;
          setMidtransCfg(data);
          if (data.enabled && data.clientKey && data.snapScriptUrl) {
            void loadSnapScript(data.snapScriptUrl, data.clientKey);
          }
        }
      } catch (err) {
        console.error('Checkout load error:', err);
      } finally {
        setLoading(false);
      }
    }

    if (authReady) void load();
  }, [slug, authReady]);

  const checkMidtransStatus = useCallback(
    async (orderNumber: string, silent = false) => {
      setCheckingStatus(true);
      try {
        const resp = await fetch(`/api/midtrans/status?orderId=${encodeURIComponent(orderNumber)}`);
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data) {
          if (!silent) {
            showToast(
              data?.error || 'Status pembayaran belum tersedia di Midtrans.',
              'info',
            );
          }
          return;
        }
        const statusData = data as MidtransStatusResult;
        setTxStatus(statusData);
        if (statusData.isPaid) {
          showToast('Pembayaran terverifikasi LUNAS oleh Midtrans!', 'success');
        } else if (!silent) {
          showToast(`Status Midtrans: ${statusData.transactionStatus}`, 'info');
        }
      } catch {
        if (!silent) showToast('Gagal memeriksa status pembayaran.', 'error');
      } finally {
        setCheckingStatus(false);
      }
    },
    [showToast],
  );

  const openSnapPopup = useCallback(
    async (token: string, orderNumber: string, fallbackUrl: string) => {
      if (!midtransCfg?.enabled || !midtransCfg.clientKey) {
        if (fallbackUrl) {
          window.location.assign(fallbackUrl);
        }
        return;
      }

      const loaded = await loadSnapScript(midtransCfg.snapScriptUrl, midtransCfg.clientKey);
      if (!loaded || !window.snap) {
        if (fallbackUrl) {
          showToast('Membuka halaman pembayaran Midtrans...', 'info');
          window.location.assign(fallbackUrl);
        } else {
          showToast('Popup Midtrans gagal dimuat. Coba tombol Buka Halaman Midtrans.', 'error');
        }
        return;
      }

      window.snap.pay(token, {
        onSuccess: () => {
          navigate(`/payment/success?order_id=${encodeURIComponent(orderNumber)}`);
        },
        onPending: () => {
          void checkMidtransStatus(orderNumber, false);
        },
        onError: () => {
          navigate(`/payment/failed?order_id=${encodeURIComponent(orderNumber)}&reason=payment_failed`);
        },
        onClose: () => {
          showToast(
            'Jendela pembayaran ditutup. Anda bisa melanjutkannya kapan saja dari halaman ini.',
            'info',
          );
          void checkMidtransStatus(orderNumber, true);
        },
      });
    },
    [midtransCfg, checkMidtransStatus, showToast, navigate],
  );

  const handlePayWithMidtrans = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !product) {
      navigate('/login');
      return;
    }
    if (!user.emailVerified) {
      showToast('Harap verifikasi alamat email Anda sebelum melanjutkan pembayaran.', 'error');
      return;
    }
    if (!midtransCfg?.enabled) {
      const msg =
        'Pembayaran Midtrans belum diaktifkan. Silakan atur Client Key & Server Key di Admin > Pengaturan.';
      setCheckoutError(msg);
      showToast(msg, 'error');
      return;
    }
    if (midtransCfg.keyIssueMessage) {
      setCheckoutError(midtransCfg.keyIssueMessage);
      showToast(midtransCfg.keyIssueMessage, 'error');
      return;
    }

    setCheckoutError('');
    setSubmitting(true);
    try {
      let activeOrder = createdOrder;
      let activeToken = snapToken;
      let activeRedirect = redirectUrl;

      if (!activeOrder) {
        const orderId = makeId('ord');
        const orderNumber = `ST-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;
        const amount = getEffectivePrice(product.regularPrice, product.salePrice);
        const cleanName = customerName.trim().slice(0, 120);
        const cleanEmail = customerEmail.trim().slice(0, 200);
        const cleanPhone = customerPhone.trim().slice(0, 40);

        const txResp = await fetch('/api/midtrans/transaction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId,
            orderNumber,
            productId: product.id,
            customerName: cleanName,
            customerEmail: cleanEmail,
            customerPhone: cleanPhone,
          }),
        });
        const txData = await txResp.json().catch(() => ({}));
        if (!txResp.ok || !txData?.token) {
          throw new Error(txData?.error || 'Gagal membuat transaksi Midtrans Snap.');
        }

        activeToken = String(txData.token).slice(0, 200);
        activeRedirect = String(txData.redirectUrl || '').slice(0, 600);

        const payload: Order = {
          id: orderId,
          orderNumber,
          userId: user.uid,
          customerName: cleanName,
          customerEmail: cleanEmail,
          customerPhone: cleanPhone,
          productId: product.id,
          productName: product.name.slice(0, 160),
          amount,
          currency: 'IDR',
          paymentMethod: 'midtrans',
          status: 'awaiting_payment',
          midtransToken: activeToken,
          ...(activeRedirect ? { midtransRedirectUrl: activeRedirect } : {}),
        };

        await setDoc(doc(db, 'orders', orderId), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        activeOrder = payload;
        setCreatedOrder(payload);
        setSnapToken(activeToken);
        setRedirectUrl(activeRedirect);
      } else if (!activeToken) {
        const txResp = await fetch('/api/midtrans/transaction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: activeOrder.id,
            orderNumber: activeOrder.orderNumber,
            productId: product.id,
            customerName: activeOrder.customerName,
            customerEmail: activeOrder.customerEmail,
            customerPhone: activeOrder.customerPhone || '',
          }),
        });
        const txData = await txResp.json().catch(() => ({}));
        if (!txResp.ok || !txData?.token) {
          const errMsg = txData?.error || 'Gagal membuat transaksi Midtrans Snap.';
          if (/already been taken/i.test(errMsg)) {
            setCreatedOrder(null);
          }
          throw new Error(errMsg);
        }
        activeToken = String(txData.token).slice(0, 200);
        activeRedirect = String(txData.redirectUrl || '').slice(0, 600);
        setSnapToken(activeToken);
        setRedirectUrl(activeRedirect);
      }

      await openSnapPopup(activeToken, activeOrder.orderNumber, activeRedirect);
    } catch (err) {
      if (typeof err === 'object' && err !== null && 'code' in err) {
        handleFirestoreError(err, OperationType.CREATE, 'orders');
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal memulai pembayaran Midtrans.';
        setCheckoutError(msg);
        showToast(msg, 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !authReady) {
    return (
      <div className="bg-[#F5F0E6] min-h-[70vh] flex items-center justify-center px-5 py-16">
        <div className="nb-panel bg-[#FFFDF8] px-8 py-6 text-sm font-bold text-[#14141A]">
          Memuat pembayaran Midtrans...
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
              Midtrans Snap Payment
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Checkout Produk Digital
            </h1>
            <p className="mt-2 text-sm font-medium text-white/90 max-w-2xl">
              Bayar aman dan praktis melalui Midtrans (QRIS, Virtual Account, GoPay, ShopeePay, dan Kartu Kredit/Debit).
            </p>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            {!midtransCfg?.enabled && (
              <div className="nb-panel bg-[#F7CE38] p-5 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#14141A] shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-[#14141A]">
                  <p className="font-extrabold text-sm">Midtrans belum aktif</p>
                  <p className="font-medium leading-relaxed">
                    Admin perlu mengaktifkan Midtrans dan mengisi <strong>Client Key</strong> serta{' '}
                    <strong>Server Key</strong> di menu <strong>Admin &gt; Pengaturan &gt; Payment Gateway Midtrans</strong> sebelum checkout dapat menerima transaksi.
                  </p>
                </div>
              </div>
            )}

            {midtransCfg?.enabled && midtransCfg.keyIssueMessage && (
              <div className="nb-panel bg-[#F46024] text-white p-5 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-white shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-extrabold text-sm">Konfigurasi Kunci Midtrans Bermasalah</p>
                  <p className="font-medium leading-relaxed">{midtransCfg.keyIssueMessage}</p>
                </div>
              </div>
            )}

            {checkoutError && (
              <div
                role="alert"
                className="nb-panel bg-[#FEE2E2] p-4 flex items-start gap-3 text-[#14141A]"
              >
                <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-extrabold text-sm text-[#991B1B]">
                    Transaksi Midtrans Gagal Dibuat
                  </p>
                  <p className="font-medium leading-relaxed">{checkoutError}</p>
                </div>
              </div>
            )}

            {txStatus?.isPaid ? (
              <div className="nb-panel bg-[#A6EE9D] p-7 sm:p-8 space-y-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-7 h-7 text-[#14141A]" />
                  <h2 className="font-display text-2xl font-extrabold text-[#14141A]">
                    Pembayaran Berhasil (Lunas)
                  </h2>
                </div>
                <p className="text-sm font-medium text-[#14141A] leading-relaxed">
                  Transaksi <span className="font-mono font-extrabold">{txStatus.orderId}</span> telah diverifikasi oleh Midtrans melalui{' '}
                  <strong>{formatPaymentType(txStatus.paymentType)}</strong>. Admin akan memproses akses file digital di akun Anda.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    to="/account"
                    className="nb-btn inline-block px-5 py-2.5 text-sm font-extrabold bg-[#F7CE38] text-[#14141A]"
                  >
                    Lihat Pesanan Saya
                  </Link>
                  <Link
                    to="/store"
                    className="nb-btn inline-block px-5 py-2.5 text-sm font-extrabold bg-[#FFFDF8] text-[#14141A]"
                  >
                    Kembali ke Toko
                  </Link>
                </div>
              </div>
            ) : !createdOrder ? (
              <form
                onSubmit={handlePayWithMidtrans}
                className="nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-5"
              >
                <h2 className="font-display text-lg font-extrabold text-[#14141A] pb-3 border-b-2 border-dashed border-[#14141A]/20">
                  Data Pembeli &amp; Pembayaran Midtrans
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="co-name"
                      className="block text-xs font-extrabold text-[#14141A] mb-1.5"
                    >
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
                    <label
                      htmlFor="co-phone"
                      className="block text-xs font-extrabold text-[#14141A] mb-1.5"
                    >
                      Nomor HP / WhatsApp (opsional)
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
                  <label
                    htmlFor="co-email"
                    className="block text-xs font-extrabold text-[#14141A] mb-1.5"
                  >
                    Email untuk bukti transaksi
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

                <div className="p-4 rounded-xl border-2 border-[#14141A] bg-[#A6EE9D] shadow-[3px_3px_0_#14141A] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-[#14141A] inline-flex items-center gap-2">
                      <CreditCard className="w-4 h-4" />
                      Metode Pembayaran: Midtrans
                    </p>
                    {midtransCfg && (
                      <span className="px-2 py-0.5 text-[10px] font-extrabold bg-[#FFFDF8] border border-[#14141A] rounded-md uppercase">
                        {midtransCfg.isProduction ? 'Live' : 'Sandbox'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#14141A]/85 leading-relaxed">
                    Pilih QRIS, Virtual Account (BCA, BNI, BRI, Mandiri, Permata), E-Wallet (GoPay, ShopeePay), atau Kartu setelah popup Midtrans terbuka.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !midtransCfg?.enabled || Boolean(midtransCfg?.keyIssueMessage)}
                  className="nb-btn w-full py-3.5 text-sm font-extrabold bg-[#27B0DF] text-[#14141A] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {submitting
                    ? 'Membuka Midtrans...'
                    : `Bayar dengan Midtrans · ${formatIDR(price)}`}
                </button>
              </form>
            ) : (
              <div className="nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-dashed border-[#14141A]/20">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-5 h-5 text-[#4356D6]" />
                    <h2 className="font-display text-lg font-extrabold text-[#14141A]">
                      Selesaikan Pembayaran Midtrans
                    </h2>
                  </div>
                  <span className="font-mono text-xs font-extrabold px-2.5 py-1 bg-[#F7CE38] border-2 border-[#14141A] rounded-lg">
                    {createdOrder.orderNumber}
                  </span>
                </div>

                <div className="p-4 rounded-xl border-2 border-[#14141A] bg-[#F5F0E6] text-xs space-y-1.5">
                  <div className="flex justify-between gap-3">
                    <span className="font-bold text-[#52525B]">Total Tagihan</span>
                    <span className="font-mono font-extrabold text-[#14141A]">
                      {formatIDR(createdOrder.amount)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="font-bold text-[#52525B]">Status Terkini</span>
                    <span className="font-mono font-extrabold text-[#4356D6] uppercase">
                      {txStatus?.transactionStatus || 'awaiting_payment'}
                    </span>
                  </div>
                  {txStatus?.paymentType && (
                    <div className="flex justify-between gap-3">
                      <span className="font-bold text-[#52525B]">Kanal</span>
                      <span className="font-extrabold text-[#14141A]">
                        {formatPaymentType(txStatus.paymentType)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  {snapToken && (
                    <button
                      type="button"
                      onClick={() =>
                        void openSnapPopup(snapToken, createdOrder.orderNumber, redirectUrl)
                      }
                      className="nb-btn px-5 py-2.5 text-sm font-extrabold bg-[#F7CE38] text-[#14141A]"
                    >
                      Buka Popup Midtrans
                    </button>
                  )}

                  {redirectUrl && (
                    <a
                      href={redirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nb-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-extrabold bg-[#27B0DF] text-[#14141A]"
                    >
                      Halaman Midtrans
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => void checkMidtransStatus(createdOrder.orderNumber, false)}
                    className="nb-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-extrabold bg-[#A6EE9D] text-[#14141A] disabled:opacity-60"
                  >
                    <RefreshCw className={`w-4 h-4 ${checkingStatus ? 'animate-spin' : ''}`} />
                    {checkingStatus ? 'Memeriksa...' : 'Cek Status Pembayaran'}
                  </button>
                </div>

                <div className="pt-2 border-t border-dashed border-[#14141A]/20 flex items-center justify-between gap-3 text-xs">
                  <Link to="/account" className="font-extrabold text-[#4356D6] hover:underline">
                    Lihat riwayat di Akun Saya
                  </Link>
                  {!snapToken && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={(e) => void handlePayWithMidtrans(e as unknown as FormEvent)}
                        className="font-extrabold text-[#14141A] underline"
                      >
                        Buat Ulang Token Snap
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setCreatedOrder(null);
                          setCheckoutError('');
                        }}
                        className="font-bold text-[#52525B] hover:text-[#14141A] underline"
                      >
                        Ganti Nomor Pesanan
                      </button>
                    </div>
                  )}
                </div>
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
                Nominal transaksi dihitung ulang di sisi server dan setiap notifikasi pembayaran diverifikasi dengan tanda tangan digital Midtrans.
              </span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
