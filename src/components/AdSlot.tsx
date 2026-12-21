import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { extractAdClientId, parseAdSenseHtml, type ParsedAdUnit } from '../lib/adsense';
import type { AdsSettings } from '../types/models';

type AdPlacement = 'articleTop' | 'articleMiddle' | 'articleBottom' | 'sidebar' | 'homepage';

interface AdSlotProps {
  placement: AdPlacement;
}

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
  };

  const slotMap: Record<AdPlacement, string | undefined> = {
    articleTop: settings?.slotArticleTop,
    articleMiddle: settings?.slotArticleMiddle,
    articleBottom: settings?.slotArticleBottom,
    sidebar: settings?.slotSidebar,
    homepage: settings?.slotHomepage,
  };

  const parsed = useMemo(
    () => parseAdSenseHtml(slotMap[placement], settings?.adClientId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placement, settings?.adClientId, settings?.slotArticleTop, settings?.slotArticleMiddle, settings?.slotArticleBottom, settings?.slotSidebar, settings?.slotHomepage],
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
        className="no-print my-6 border-2 border-dashed border-[#14141A]/40 rounded-xl bg-[#F5F0E6] px-4 py-6 text-center text-xs font-bold text-[#52525B]"
        aria-label="Slot iklan mode pengembangan"
      >
        Slot iklan ({placement}) — hanya tampil di mode pengembangan. Atur ID slot Google AdSense di menu Admin.
      </aside>
    );
  }

  return (
    <aside className="no-print my-6 w-full overflow-hidden" aria-label="Iklan">
      <div className="text-[11px] font-bold text-[#52525B] mb-1.5 text-center">Iklan</div>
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
    </aside>
  );
}
