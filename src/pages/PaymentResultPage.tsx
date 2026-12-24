import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Home,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  XCircle,
} from 'lucide-react';
import { useSiteBrand } from '../context/SiteBrandContext';
import { formatIDR, updatePageMeta } from '../lib/utils';
import {
  CloverGreen,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
} from '../components/NeoDecorations';

interface VerifiedStatus {
  orderId: string;
  transactionStatus: string;
  fraudStatus?: string;
  paymentType?: string;
  grossAmount?: number;
  transactionTime?: string;
  isPaid: boolean;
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

function formatWhatsAppDigits(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export function PaymentResultPage({ mode }: { mode: 'success' | 'failed' }) {
  const [searchParams] = useSearchParams();
  const { brand } = useSiteBrand();

  const orderId = (searchParams.get('order_id') || searchParams.get('orderId') || '').trim();
  const reason = (searchParams.get('reason') || searchParams.get('transaction_status') || '').trim();

  const [statusData, setStatusData] = useState<VerifiedStatus | null>(null);
  const [loading, setLoading] = useState(Boolean(orderId));
  const [errorMsg, setErrorMsg] = useState('');

  const isSuccessMode = mode === 'success';

  useEffect(() => {
    updatePageMeta({
      title: isSuccessMode
        ? 'Successful Payment | SAPA TECH'
        : 'Failed Payment | SAPA TECH',
      description: isSuccessMode
        ? 'Konfirmasi pembayaran berhasil melalui Midtrans Snap di SAPA TECH.'
        : 'Pembayaran belum berhasil atau dibatalkan. Silakan coba kembali melalui Midtrans Snap.',
      robots: 'noindex, nofollow',
    });
  }, [isSuccessMode]);

  const checkStatus = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const resp = await fetch(`/api/midtrans/status?orderId=${encodeURIComponent(orderId)}`);
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data) {
        setStatusData(null);
        setErrorMsg(data?.error || 'Status transaksi belum ditemukan di Midtrans.');
      } else {
        setStatusData(data as VerifiedStatus);
      }
    } catch {
      setStatusData(null);
      setErrorMsg('Gagal menghubungi server untuk memverifikasi status pembayaran.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (orderId) {
      void checkStatus();
    }
  }, [orderId, checkStatus]);

  const verifiedUnpaidWarning =
    isSuccessMode && Boolean(orderId) && !loading && statusData !== null && !statusData.isPaid;

  const waDigits = formatWhatsAppDigits(brand.whatsappNumber);
  const helpWaUrl =
    waDigits.length >= 8
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
          `Halo Admin ${brand.siteName || 'SAPA TECH'}, saya mengalami kendala pembayaran Midtrans.${
            orderId ? `\nNo. Pesanan: ${orderId}` : ''
          }${reason ? `\nStatus: ${reason}` : ''}\nMohon bantuannya.`,
        )}`
      : '';

  const cardBg = isSuccessMode
    ? verifiedUnpaidWarning
      ? 'bg-[#F7CE38] text-[#14141A]'
      : 'bg-[#A6EE9D] text-[#14141A]'
    : 'bg-[#F46024] text-white';

  const heading = isSuccessMode
    ? verifiedUnpaidWarning
      ? 'Menunggu Verifikasi Pembayaran'
      : 'Pembayaran Berhasil!'
    : 'Pembayaran Gagal';

  const badgeLabel = isSuccessMode
    ? verifiedUnpaidWarning
      ? 'Pending Verification'
      : 'Successful Payment'
    : 'Failed Payment';

  return (
    <div className="relative bg-[#F5F0E6] min-h-[75vh] text-[#14141A] overflow-x-clip">
      <RingSticker
        color="#9B7EDE"
        className="hidden xl:block absolute top-14 left-8 w-11 h-11 -rotate-12 pointer-events-none"
      />
      <CloverGreen className="hidden xl:block absolute bottom-12 right-8 w-16 h-16 rotate-12 pointer-events-none opacity-85" />

      <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 relative z-10 space-y-6">
        {/* Quick navigation pills across all Midtrans payment pages */}
        <div className="flex flex-wrap gap-2">
          <Link
            to="/payment/success"
            className={`nb-btn px-3 py-1.5 text-xs font-extrabold ${
              isSuccessMode ? 'bg-[#A6EE9D]' : 'bg-[#FFFDF8]'
            } text-[#14141A]`}
          >
            Successful Payment
          </Link>
          <Link
            to="/payment/failed"
            className={`nb-btn px-3 py-1.5 text-xs font-extrabold ${
              !isSuccessMode ? 'bg-[#F46024] text-white' : 'bg-[#FFFDF8] text-[#14141A]'
            }`}
          >
            Failed Payment
          </Link>
          <Link
            to="/payment/finish"
            className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]"
          >
            Finish Redirect
          </Link>
          <Link
            to="/payment/notification"
            className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]"
          >
            Notification URL
          </Link>
        </div>

        <section className={`nb-panel p-7 sm:p-10 relative overflow-hidden ${cardBg}`}>
          <SparkleYellow className="hidden sm:block absolute top-5 right-16 w-8 h-8 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-20 h-20 rotate-12 pointer-events-none opacity-80" />

          <div className="relative z-10 space-y-5">
            <div className="flex items-start sm:items-center gap-4">
              <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FFFDF8] border-2 border-[#14141A] shadow-[3px_3px_0_#14141A] text-[#14141A] shrink-0">
                {isSuccessMode ? (
                  verifiedUnpaidWarning ? (
                    <AlertTriangle className="w-8 h-8 text-[#14141A]" />
                  ) : (
                    <CheckCircle2 className="w-8 h-8 text-emerald-700" />
                  )
                ) : (
                  <XCircle className="w-8 h-8 text-[#F46024]" />
                )}
              </span>

              <div>
                <span className="inline-block px-2.5 py-0.5 text-[10px] font-extrabold uppercase bg-[#FFFDF8] text-[#14141A] border border-[#14141A] rounded-md mb-1.5">
                  {badgeLabel}
                </span>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                  {heading}
                </h1>
              </div>
            </div>

            {isSuccessMode ? (
              <p className="text-sm sm:text-base font-medium leading-relaxed max-w-xl opacity-95">
                {verifiedUnpaidWarning
                  ? 'Transaksi ini belum tercatat Lunas pada server Midtrans. Jika Anda baru saja membayar, tunggu beberapa detik lalu tekan Cek Ulang Status.'
                  : orderId
                    ? 'Terima kasih! Pembayaran Anda telah diterima dan terverifikasi oleh sistem Midtrans. Anda dapat memantau pesanan dan akses unduhan melalui halaman Akun Saya.'
                    : 'Halaman ini ditampilkan ketika transaksi pembayaran Midtrans Snap telah berhasil dan terverifikasi Lunas.'}
              </p>
            ) : (
              <p className="text-sm sm:text-base font-medium leading-relaxed max-w-xl text-white/95">
                {orderId
                  ? 'Transaksi pembayaran belum berhasil diselesaikan atau telah kedaluwarsa. Anda tidak dikenakan biaya untuk transaksi yang gagal.'
                  : 'Halaman ini ditampilkan apabila transaksi pembayaran Midtrans Snap gagal, ditolak, dibatalkan, atau melewati batas waktu.'}
              </p>
            )}

            {orderId && (
              <div className="bg-[#FFFDF8] text-[#14141A] border-2 border-[#14141A] rounded-xl p-5 space-y-3">
                {loading ? (
                  <p className="text-xs font-bold">Memverifikasi status transaksi dari server Midtrans...</p>
                ) : errorMsg ? (
                  <div className="text-xs space-y-1">
                    <p className="font-bold">
                      Nomor Pesanan: <span className="font-mono">{orderId}</span>
                    </p>
                    <p className="text-[#52525B] font-medium">{errorMsg}</p>
                  </div>
                ) : statusData ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="font-bold text-[#52525B] block">Nomor Pesanan</span>
                      <span className="font-mono font-extrabold text-sm">{statusData.orderId}</span>
                    </div>
                    <div>
                      <span className="font-bold text-[#52525B] block">Status Transaksi</span>
                      <span className="font-mono font-extrabold uppercase text-sm text-[#4356D6]">
                        {statusData.transactionStatus}
                      </span>
                    </div>
                    {statusData.grossAmount ? (
                      <div>
                        <span className="font-bold text-[#52525B] block">Nominal</span>
                        <span className="font-mono font-extrabold text-sm">
                          {formatIDR(statusData.grossAmount)}
                        </span>
                      </div>
                    ) : null}
                    {statusData.paymentType ? (
                      <div>
                        <span className="font-bold text-[#52525B] block">Metode / Kanal</span>
                        <span className="font-extrabold text-sm">
                          {formatPaymentType(statusData.paymentType)}
                        </span>
                      </div>
                    ) : null}
                    {statusData.transactionTime ? (
                      <div className="sm:col-span-2 pt-2 border-t border-dashed border-[#14141A]/20">
                        <span className="font-bold text-[#52525B]">Waktu Transaksi: </span>
                        <span className="font-mono font-bold">{statusData.transactionTime}</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}

            {!isSuccessMode && (
              <div className="bg-[#FFFDF8] text-[#14141A] border-2 border-[#14141A] rounded-xl p-4 space-y-1.5 text-xs">
                <p className="font-extrabold">Penyebab umum pembayaran gagal:</p>
                <ul className="list-disc pl-5 space-y-0.5 font-medium text-[#52525B]">
                  <li>Batas waktu pembayaran QRIS atau Virtual Account sudah habis.</li>
                  <li>Saldo E-Wallet atau limit kartu tidak mencukupi.</li>
                  <li>Jendela pembayaran Midtrans ditutup sebelum konfirmasi selesai.</li>
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {orderId && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void checkStatus()}
                  className="nb-btn inline-flex items-center gap-2 px-4 py-2.5 text-sm font-extrabold bg-[#FFFDF8] text-[#14141A] disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  Cek Ulang Status
                </button>
              )}

              {isSuccessMode ? (
                <>
                  <Link
                    to="/account"
                    className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold bg-[#F7CE38] text-[#14141A]"
                  >
                    <Package className="w-4 h-4" />
                    Lihat Pesanan Saya
                  </Link>
                  <Link
                    to="/store"
                    className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold bg-[#FFFDF8] text-[#14141A]"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Jelajahi Toko
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/store"
                    className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold bg-[#F7CE38] text-[#14141A]"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Coba Bayar Lagi
                  </Link>
                  {helpWaUrl && (
                    <a
                      href={helpWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold bg-[#A6EE9D] text-[#14141A]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Bantuan Admin
                    </a>
                  )}
                </>
              )}

              <Link
                to="/"
                className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold bg-[#FFFDF8] text-[#14141A]"
              >
                <Home className="w-4 h-4" />
                Back to Home
              </Link>
            </div>
          </div>
        </section>

        <div className="nb-panel bg-[#FFFDF8] p-5 flex items-start gap-3 text-xs font-medium text-[#52525B]">
          <ShieldCheck className="w-5 h-5 text-[#4356D6] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Status pembayaran selalu diverifikasi langsung ke server Midtrans, sehingga membuka halaman ini secara manual tanpa transaksi valid tidak akan menandai pesanan sebagai Lunas.
          </p>
        </div>
      </div>
    </div>
  );
}
