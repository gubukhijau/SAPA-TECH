import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { extractAdClientId, parseAdSenseHtml, type ParsedAdUnit } from '../lib/adsense';
import type { AdsSettings } from '../types/models';
import { FlowerOrange, SparkleYellow } from './NeoDecorations';

type AdPlacement = 'articleTop' | 'articleMiddle' | 'articleBottom' | 'sidebar' | 'homepage' | 'store';

interface AdSlotProps {
  placement: AdPlacement;
}

const PLACEMENT_META: Record<
  AdPlacement,
  {
    label: string;
    headerBg: string;
    headerText: string;
    frameBg: string;
    surfaceClass: string;
    spacingClass: string;
    nested?: boolean;
  }
> = {
  homepage: {
    label: 'Beranda',
    headerBg: 'bg-[#F7CE38]',
    headerText: 'text-[#14141A]',
    frameBg: 'bg-[#FFFDF8]',
    surfaceClass: 'nb-panel',
    spacingClass: 'my-4',
  },
  articleTop: {
    label: 'Atas Artikel',
    headerBg: 'bg-[#C7B9EE]',
    headerText: 'text-[#14141A]',
    frameBg: 'bg-[#F5F0E6]',
    surfaceClass: 'border-2 border-[#14141A] rounded-xl shadow-[3px_3px_0_#14141A]',
    spacingClass: 'mb-7',
    nested: true,
  },
  articleMiddle: {
    label: 'Tengah Artikel',
    headerBg: 'bg-[#A6EE9D]',
    headerText: 'text-[#14141A]',
    frameBg: 'bg-[#F5F0E6]',
    surfaceClass: 'border-2 border-[#14141A] rounded-xl shadow-[3px_3px_0_#14141A]',
    spacingClass: 'my-8',
    nested: true,
  },
  articleBottom: {
    label: 'Bawah Artikel',
    headerBg: 'bg-[#27B0DF]',
    headerText: 'text-[#14141A]',
    frameBg: 'bg-[#F5F0E6]',
    surfaceClass: 'border-2 border-[#14141A] rounded-xl shadow-[3px_3px_0_#14141A]',
    spacingClass: 'mt-8',
    nested: true,
  },
  sidebar: {
    label: 'Sidebar',
    headerBg: 'bg-[#F7CE38]',
    headerText: 'text-[#14141A]',
    frameBg: 'bg-[#FFFDF8]',
    surfaceClass: 'nb-panel',
    spacingClass: '',
  },
  store: {
    label: 'Toko Digital',
    headerBg: 'bg-[#A6EE9D]',
    headerText: 'text-[#14141A]',
    frameBg: 'bg-[#FFFDF8]',
    surfaceClass: 'nb-panel',
    spacingClass: 'mb-8',
  },
};

function ensureAdSenseScript(clientId: string) {
  if (!/^ca-pub-\d{10,20}$/.test(clientId)) return;
  if (document.getElementById('sapa-adsense-script')) return;
  const script = document.createElement('script');
  script.id = 'sapa-adsense-script';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  document.head.appendChild(script);
}

export function AdSlot({ placement }: AdSlotProps) {
  const [settings, setSettings] = useState<AdsSettings | null>(null);

  useEffect(() => {
    let active = true;
    getDoc(doc(db, 'adsSettings', 'config'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as AdsSettings;
        setSettings(data);

        const clientId = extractAdClientId(data.adClientId);
        if (data.enabled && clientId) {
          ensureAdSenseScript(clientId);
        }
      })
      .catch(() => {
        // Lewati iklan secara diam-diam jika belum dikonfigurasi
      });
    return () => {
      active = false;
    };
  }, []);

  const enabledMap: Record<AdPlacement, boolean | undefined> = {
    articleTop: settings?.enableArticleTop,
    articleMiddle: settings?.enableArticleMiddle,
    articleBottom: settings?.enableArticleBottom,
    sidebar: settings?.enableSidebar,
    homepage: settings?.enableHomepage,
    store: settings?.enableStore,
  };

  const slotMap: Record<AdPlacement, string | undefined> = {
    articleTop: settings?.slotArticleTop,
    articleMiddle: settings?.slotArticleMiddle,
    articleBottom: settings?.slotArticleBottom,
    sidebar: settings?.slotSidebar,
    homepage: settings?.slotHomepage,
    store: settings?.slotStore,
  };

  const parsed = useMemo(
    () => parseAdSenseHtml(slotMap[placement], settings?.adClientId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placement, settings?.adClientId, settings?.slotArticleTop, settings?.slotArticleMiddle, settings?.slotArticleBottom, settings?.slotSidebar, settings?.slotHomepage, settings?.slotStore],
  );

  if (!settings || !settings.enabled || !enabledMap[placement]) {
    return null;
  }

  return <AdSlotUnit placement={placement} unit={parsed} />;
}

function AdSlotUnit({
  placement,
  unit,
}: {
  placement: AdPlacement;
  unit: ParsedAdUnit;
}) {
  const meta = PLACEMENT_META[placement];

  useEffect(() => {
    if (!unit.isValid) return;
    ensureAdSenseScript(unit.adClient);
    try {
      const win = window as Window & { adsbygoogle?: unknown[] };
      (win.adsbygoogle = win.adsbygoogle || []).push({});
    } catch {
      // Abaikan jika diblokir oleh ad blocker atau skrip belum selesai dimuat
    }
  }, [unit.isValid, unit.adClient, unit.adSlot]);

  // Tidak pernah menyimulasikan iklan Google; placeholder hanya muncul di mode pengembangan.
  if (!unit.isValid) {
    if (!import.meta.env.DEV) return null;
    return (
      <aside
        className={`no-print relative overflow-hidden w-full ${meta.spacingClass} ${meta.surfaceClass} ${meta.frameBg}`}
        aria-label={`Slot iklan mode pengembangan (${meta.label})`}
      >
        <div
          className={`flex items-center px-4 py-2 border-b-2 border-[#14141A] ${meta.headerBg} ${meta.headerText}`}
        >
          <span className="font-display text-xs font-extrabold tracking-tight">
            Iklan
          </span>
        </div>

        <div className="relative p-4 sm:p-5">
          {placement === 'homepage' && (
            <>
              <SparkleYellow className="hidden sm:block absolute top-3 right-14 w-6 h-6 pointer-events-none opacity-90" />
              <FlowerOrange className="hidden sm:block absolute -bottom-5 -right-5 w-14 h-14 rotate-12 pointer-events-none opacity-80" />
            </>
          )}
          <div className="relative z-10 border-2 border-dashed border-[#14141A]/35 rounded-lg bg-[#FFFDF8] px-4 py-5 sm:py-6 text-center space-y-1">
            <p className="font-display text-xs sm:text-sm font-extrabold text-[#14141A]">
              Ruang Iklan Google AdSense
            </p>
            <p className="text-[11px] sm:text-xs font-medium text-[#52525B] max-w-md mx-auto leading-relaxed">
              Placeholder ini hanya tampil saat pengembangan. Atur ID slot{' '}
              <strong className="text-[#14141A]">{meta.label}</strong> di menu{' '}
              <strong className="text-[#14141A]">Admin &rarr; Iklan</strong>.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className={`no-print relative overflow-hidden w-full ${meta.spacingClass} ${meta.surfaceClass} ${meta.frameBg}`}
      aria-label="Iklan"
    >
      <div
        className={`flex items-center px-4 py-2 border-b-2 border-[#14141A] ${meta.headerBg} ${meta.headerText}`}
      >
        <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold tracking-tight">
          {placement === 'homepage' && (
            <SparkleYellow className="w-4 h-4 shrink-0" />
          )}
          Iklan
        </span>
      </div>

      <div className="p-3 sm:p-4 bg-[#FFFDF8]">
        <div className="min-w-0 w-full overflow-hidden">
          <ins
            className="adsbygoogle block"
            style={{ display: 'block' }}
            data-ad-client={unit.adClient}
            data-ad-slot={unit.adSlot}
            data-ad-format={unit.adFormat}
            data-ad-layout={unit.adLayout}
            data-ad-layout-key={unit.adLayoutKey}
            data-full-width-responsive={unit.fullWidthResponsive}
          />
        </div>
      </div>
    </aside>
  );
}
