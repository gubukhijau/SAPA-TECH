import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Home,
  Link2,
  Repeat,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { updatePageMeta } from '../lib/utils';
import {
  CloverGreen,
  FlowerOrange,
  RingSticker,
  SparkleYellow,
} from '../components/NeoDecorations';

export type MidtransEndpointKind = 'notification' | 'recurring' | 'account-linking';

interface EndpointMeta {
  title: string;
  badge: string;
  description: string;
  apiPath: string;
  dashboardField: string;
  envVar: string;
  payloadFields: string[];
  accentBg: string;
  icon: typeof Webhook;
  configUrlKey: 'notificationUrl' | 'recurringUrl' | 'accountLinkingUrl';
}

const ENDPOINT_MAP: Record<MidtransEndpointKind, EndpointMeta> = {
  notification: {
    title: 'Payment Notification URL Endpoint',
    badge: 'Webhook Transaksi',
    description:
      'Menerima notifikasi perubahan status pembayaran secara otomatis dari Midtrans (pending, settlement, capture, deny, expire, cancel) dengan verifikasi tanda tangan digital SHA-512.',
    apiPath: '/api/midtrans/webhook',
    dashboardField: 'Settings > Configuration > Payment Notification URL',
    envVar: 'MIDTRANS_NOTIFICATION_URL',
    payloadFields: ['order_id', 'status_code', 'gross_amount', 'transaction_status', 'signature_key'],
    accentBg: 'bg-[#A6EE9D]',
    icon: Webhook,
    configUrlKey: 'notificationUrl',
  },
  recurring: {
    title: 'Recurring Payment Notification URL',
    badge: 'Webhook Langganan',
    description:
      'Menerima pemberitahuan otomatis dari Midtrans untuk jadwal penagihan berulang (subscription / recurring payment) agar status pembayaran berkala dapat dipantau dengan aman.',
    apiPath: '/api/midtrans/recurring',
    dashboardField: 'Settings > Configuration > Recurring Notification URL',
    envVar: 'MIDTRANS_RECURRING_URL',
    payloadFields: ['id / subscription_id', 'order_id', 'status_code', 'gross_amount', 'signature_key'],
    accentBg: 'bg-[#C7B9EE]',
    icon: Repeat,
    configUrlKey: 'recurringUrl',
  },
  'account-linking': {
    title: 'Account Linking Notification URL',
    badge: 'Webhook Tautan Akun',
    description:
      'Menerima pemberitahuan resmi dari Midtrans saat status penautan akun pembayaran pelanggan (misalnya GoPay Tokenization) berubah menjadi aktif, tertunda, atau terputus.',
    apiPath: '/api/midtrans/account-linking',
    dashboardField: 'Settings > Configuration > Account Linking Notification URL',
    envVar: 'MIDTRANS_ACCOUNT_LINKING_URL',
    payloadFields: ['account_id', 'account_status', 'payment_type', 'signature_key'],
    accentBg: 'bg-[#27B0DF]',
    icon: Link2,
    configUrlKey: 'accountLinkingUrl',
  },
};

export function MidtransEndpointPage({ kind }: { kind: MidtransEndpointKind }) {
  const meta = ENDPOINT_MAP[kind];
  const Icon = meta.icon;
  const { showToast } = useToast();

  const [cfg, setCfg] = useState<{
    appUrl?: string;
    isProduction?: boolean;
    serverKeyConfigured?: boolean;
    notificationUrl?: string;
    recurringUrl?: string;
    accountLinkingUrl?: string;
  } | null>(null);

  useEffect(() => {
    updatePageMeta({
      title: `${meta.title} | SAPA TECH`,
      description: meta.description,
      robots: 'noindex, nofollow',
    });
  }, [meta.title, meta.description]);

  useEffect(() => {
    fetch('/api/midtrans/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setCfg(data);
      })
      .catch(() => null);
  }, []);

  const fallbackOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://sapatech.cloud';
  const endpointUrl = cfg?.[meta.configUrlKey] || `${cfg?.appUrl || fallbackOrigin}${meta.apiPath}`;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(endpointUrl);
      showToast('URL endpoint berhasil disalin.', 'success');
    } catch {
      showToast('Gagal menyalin URL endpoint.', 'error');
    }
  };

  return (
    <div className="relative bg-[#F5F0E6] min-h-[75vh] text-[#14141A] overflow-x-clip">
      <RingSticker
        color="#9B7EDE"
        className="hidden xl:block absolute top-14 left-8 w-11 h-11 -rotate-12 pointer-events-none"
      />
      <CloverGreen className="hidden xl:block absolute bottom-12 right-8 w-16 h-16 rotate-12 pointer-events-none opacity-85" />

      <div className="max-w-[860px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 relative z-10 space-y-6">
        {/* Quick navigation between all 4 Midtrans pages */}
        <div className="flex flex-wrap gap-2">
          <Link to="/payment/success" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Successful Payment
          </Link>
          <Link to="/payment/failed" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Failed Payment
          </Link>
          <Link to="/payment/finish" className="nb-btn px-3 py-1.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]">
            Finish Redirect
          </Link>
          <Link
            to="/payment/notification"
            className={`nb-btn px-3 py-1.5 text-xs font-extrabold ${kind === 'notification' ? 'bg-[#A6EE9D]' : 'bg-[#FFFDF8]'} text-[#14141A]`}
          >
            Notification URL
          </Link>
          <Link
            to="/payment/recurring"
            className={`nb-btn px-3 py-1.5 text-xs font-extrabold ${kind === 'recurring' ? 'bg-[#C7B9EE]' : 'bg-[#FFFDF8]'} text-[#14141A]`}
          >
            Recurring URL
          </Link>
          <Link
            to="/payment/account-linking"
            className={`nb-btn px-3 py-1.5 text-xs font-extrabold ${kind === 'account-linking' ? 'bg-[#27B0DF]' : 'bg-[#FFFDF8]'} text-[#14141A]`}
          >
            Account Linking URL
          </Link>
        </div>

        <section className={`nb-panel p-7 sm:p-9 relative overflow-hidden ${meta.accentBg}`}>
          <SparkleYellow className="hidden sm:block absolute top-5 right-16 w-8 h-8 pointer-events-none" />
          <FlowerOrange className="hidden sm:block absolute -bottom-6 -right-6 w-20 h-20 rotate-12 pointer-events-none opacity-85" />

          <div className="relative z-10 space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#FFFDF8] border-2 border-[#14141A] shadow-[3px_3px_0_#14141A] shrink-0">
                <Icon className="w-6 h-6 text-[#14141A]" />
              </span>
              <div>
                <span className="inline-block px-2.5 py-0.5 text-[10px] font-extrabold uppercase bg-[#FFFDF8] text-[#14141A] border border-[#14141A] rounded-md mb-1">
                  {meta.badge} · HTTP POST
                </span>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14141A]">
                  {meta.title}
                </h1>
              </div>
            </div>

            <p className="text-sm font-medium text-[#14141A]/90 leading-relaxed max-w-2xl">
              {meta.description}
            </p>
          </div>
        </section>

        <section className="nb-panel bg-[#FFFDF8] p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-[#14141A]">
              Alamat Endpoint Aktif
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-extrabold border-2 border-[#14141A] rounded-lg bg-[#F5F0E6]">
              <CheckCircle2 className={`w-3.5 h-3.5 ${cfg?.serverKeyConfigured ? 'text-emerald-700' : 'text-[#52525B]'}`} />
              {cfg?.serverKeyConfigured
                ? `Siap (${cfg.isProduction ? 'Production' : 'Sandbox'})`
                : 'Menunggu Server Key'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <code className="flex-1 text-xs sm:text-sm font-mono font-bold bg-[#F5F0E6] border-2 border-[#14141A] rounded-xl px-3.5 py-3 break-all">
              {endpointUrl}
            </code>
            <button
              type="button"
              onClick={() => void copyUrl()}
              className="nb-btn inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-extrabold bg-[#F7CE38] text-[#14141A] shrink-0"
            >
              <Copy className="w-4 h-4" />
              Salin Endpoint
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t-2 border-dashed border-[#14141A]/20 text-xs">
            <div>
              <span className="font-bold text-[#52525B] block mb-1">Lokasi Pengaturan Midtrans</span>
              <span className="font-extrabold text-[#14141A]">{meta.dashboardField}</span>
            </div>
            <div>
              <span className="font-bold text-[#52525B] block mb-1">Variabel Lingkungan</span>
              <code className="font-mono font-extrabold text-[#4356D6]">{meta.envVar}</code>
            </div>
          </div>

          <div>
            <span className="text-xs font-bold text-[#52525B] block mb-2">
              Field Payload Utama yang Divalidasi (POST JSON)
            </span>
            <div className="flex flex-wrap gap-2">
              {meta.payloadFields.map((field) => (
                <code
                  key={field}
                  className="px-2.5 py-1 text-[11px] font-mono font-bold bg-[#F5F0E6] border border-[#14141A] rounded-lg"
                >
                  {field}
                </code>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl border-2 border-[#14141A] bg-[#F5F0E6] flex items-start gap-2.5 text-xs font-medium text-[#14141A]/90">
            <ShieldCheck className="w-4 h-4 text-[#4356D6] shrink-0 mt-0.5" />
            <span>
              Seluruh permintaan POST ke <code className="font-mono font-bold">{meta.apiPath}</code> memvalidasi tanda tangan digital SHA-512 terhadap Server Key di server sebelum diterima.
            </span>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/admin"
              className="nb-btn px-4 py-2.5 text-xs font-extrabold bg-[#F7CE38] text-[#14141A]"
            >
              Atur di Admin &gt; Pengaturan
            </Link>
            <Link
              to="/"
              className="nb-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold bg-[#FFFDF8] text-[#14141A]"
            >
              <Home className="w-3.5 h-3.5" />
              Back to Home
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
