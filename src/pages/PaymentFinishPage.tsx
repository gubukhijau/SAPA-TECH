import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Home,
  Package,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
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

export function PaymentFinishPage() {
  const [searchParams] = useSearchParams();
  const orderId = (searchParams.get('order_id') || searchParams.get('orderId') || '').trim();
  const hintStatus = (searchParams.get('transaction_status') || '').trim();

  const [statusData, setStatusData] = useState<VerifiedStatus | null>(null);
  const [loading, setLoading] = useState(Boolean(orderId));
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    updatePageMeta({
      title: 'Status Pembayaran | SAPA TECH',
      description: 'Halaman Finish Redirect pembayaran Midtrans Snap untuk memverifikasi status pesanan Anda.',
      robots: 'noindex, nofollow',
    });
  }, []);

  const verifyStatus = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const resp = await fetch(`/api/midtrans/status?orderId=${encodeURIComponent(orderId)}`);
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data) {
        setErrorMsg(data?.error || 'Status pesanan belum dapat diverifikasi dari server Midtrans.');
        setStatusData(null);
      } else {
        setStatusData(data as VerifiedStatus);
      }
    } catch {
      setErrorMsg('Gagal menghubungi server untuk memeriksa status transaksi.');
      setStatusData(null);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (orderId) {
      void verifyStatus();
    }
  }, [orderId, verifyStatus]);

  const txStatus = statusData?.transactionStatus || hintStatus || '';
  const isPaid = Boolean(statusData?.isPaid);
  const isFailed = ['deny', 'cancel', 'expire', 'failure'].includes(txStatus.toLowerCase());

  const panelBg = isPaid
    ? 'bg-[#A6EE9D]'
    : isFailed
      ? 'bg-[#F46024] text-white'
      : 'bg-[#F7CE38]';

  const heading = !orderId
    ? 'Halaman Finish Redirect Midtrans'
    : isPaid
      ? 'Pembayaran Berhasil (Lunas)'
      : isFailed
        ? 'Pembayaran Gagal / Dibatalkan'
        : 'Menunggu Penyelesaian Pembayaran';

  return (
    <div className="relative bg-[#F5F0E6] min-h-[75vh] text-[#14141A] overflow-x-clip">
      <RingSticker
        color="#9B7EDE"
        className="hidden xl:block absolute top-14 left-8 w-11 h-11 -rotate-12 pointer-events-none"
      />
      <CloverGreen className="hidden xl:block absolute bottom-12 right-8 w-16 h-16 rotate-12 pointer-events-none opacity-85" />

      <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 relative z-10 space-y-6">
        <div className="flex flex-wrap gap-2">
          <Link to="/payment/success" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Successful Payment
          </Link>
          <Link to="/payment/failed" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Failed Payment
          </Link>
          <Link to="/payment/finish" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#F7CE38] text-[#14141A]">
            Finish Redirect
          </Link>
          <Link to="/payment/notification" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Notification URL
          </Link>
          <Link to="/payment/recurring" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Recurring URL
          </Link>
          <Link to="/payment/account-linking" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Account Linking URL
          </Link>
        </div>

        <section className={`nb-panel p-7 sm:p-10 relative overflow-hidden ${panelBg}`}>
          <SparkleYellow className="hidden sm:block absolute top-5 right-16 w-8 h-8 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-20 h-20 rotate-12 pointer-events-none opacity-85" />

          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#FFFDF8] border-2 border-[#14141A] shadow-[3px_3px_0_#14141A] text-[#14141A] shrink-0">
                {isPaid ? (
                  <CheckCircle2 className="w-7 h-7" />
                ) : isFailed ? (
                  <XCircle className="w-7 h-7 text-[#F46024]" />
                ) : (
                  <Clock className="w-7 h-7 text-[#4356D6]" />
                )}
              </span>
              <div>
                <span className="inline-block px-2 py-0.5 text-[10px] font-extrabold uppercase bg-[#FFFDF8] text-[#14141A] border border-[#14141A] rounded-md mb-1">
                  Midtrans Snap Finish Redirect
                </span>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {heading}
                </h1>
              </div>
            </div>

            {!orderId ? (
              <p className="text-sm font-medium leading-relaxed text-[#14141A]/90 max-w-xl">
                Halaman ini aktif sebagai tujuan <strong>Finish Redirect URL</strong> setelah pelanggan menyelesaikan pembayaran di Midtrans Snap. URL halaman ini dapat Anda salin dan atur melalui menu <strong>Admin &gt; Pengaturan</strong>.
              </p>
            ) : loading ? (
              <p className="text-sm font-bold">Memverifikasi status transaksi dari server Midtrans...</p>
            ) : errorMsg ? (
              <div className="bg-[#FFFDF8] text-[#14141A] border-2 border-[#14141A] rounded-xl p-4 text-xs font-bold space-y-1">
                <p>Nomor Pesanan: <span className="font-mono">{orderId}</span></p>
                <p className="text-[#52525B] font-medium">{errorMsg}</p>
              </div>
            ) : (
              <div className="bg-[#FFFDF8] text-[#14141A] border-2 border-[#14141A] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="font-bold text-[#52525B] block">Nomor Pesanan</span>
                  <span className="font-mono font-extrabold text-sm">{statusData?.orderId || orderId}</span>
                </div>
                <div>
                  <span className="font-bold text-[#52525B] block">Status Terverifikasi</span>
                  <span className="font-mono font-extrabold uppercase text-sm text-[#4356D6]">
                    {statusData?.transactionStatus || 'pending'}
                  </span>
                </div>
                {statusData?.grossAmount ? (
                  <div>
                    <span className="font-bold text-[#52525B] block">Total Pembayaran</span>
                    <span className="font-mono font-extrabold text-sm">
                      {formatIDR(statusData.grossAmount)}
                    </span>
                  </div>
                ) : null}
                {statusData?.paymentType ? (
                  <div>
                    <span className="font-bold text-[#52525B] block">Kanal Pembayaran</span>
                    <span className="font-extrabold text-sm">
                      {formatPaymentType(statusData.paymentType)}
                    </span>
                  </div>
                ) : null}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {orderId && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void verifyStatus()}
                  className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold bg-[#FFFDF8] text-[#14141A] disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  Cek Ulang Status
                </button>
              )}
              <Link
                to="/account"
                className="nb-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold bg-[#27B0DF] text-[#14141A]"
              >
                <Package className="w-4 h-4" />
                Lihat Pesanan Saya
              </Link>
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
            Status <strong>Lunas</strong> hanya ditampilkan setelah terverifikasi langsung ke API Midtrans di sisi server, bukan berdasarkan parameter URL semata.
          </p>
        </div>
      </div>
    </div>
  );
}
