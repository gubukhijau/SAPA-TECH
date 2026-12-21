import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { AdsSettings } from '../types/models';

type AdPlacement = 'articleTop' | 'articleMiddle' | 'articleBottom' | 'sidebar' | 'homepage';

interface AdSlotProps {
  placement: AdPlacement;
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

        const clientId = data.adClientId?.trim() || '';
        if (
          data.enabled &&
          /^ca-pub-\d{10,20}$/.test(clientId) &&
          !document.getElementById('sapa-adsense-script')
        ) {
          const script = document.createElement('script');
          script.id = 'sapa-adsense-script';
          script.async = true;
          script.crossOrigin = 'anonymous';
          script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
          document.head.appendChild(script);
        }
      })
      .catch(() => {
        // Silently skip ads when unconfigured
      });
    return () => {
      active = false;
    };
  }, []);

  if (!settings || !settings.enabled) {
    return null;
  }

  const enabledMap: Record<AdPlacement, boolean | undefined> = {
    articleTop: settings.enableArticleTop,
    articleMiddle: settings.enableArticleMiddle,
    articleBottom: settings.enableArticleBottom,
    sidebar: settings.enableSidebar,
    homepage: settings.enableHomepage,
  };

  const slotMap: Record<AdPlacement, string | undefined> = {
    articleTop: settings.slotArticleTop,
    articleMiddle: settings.slotArticleMiddle,
    articleBottom: settings.slotArticleBottom,
    sidebar: settings.slotSidebar,
    homepage: settings.slotHomepage,
  };

  if (!enabledMap[placement]) return null;

  const clientId = settings.adClientId?.trim() || '';
  const slotId = slotMap[placement]?.trim() || '';

  return (
    <AdSlotUnit
      placement={placement}
      clientId={clientId}
      slotId={slotId}
    />
  );
}

function AdSlotUnit({
  placement,
  clientId,
  slotId,
}: {
  placement: AdPlacement;
  clientId: string;
  slotId: string;
}) {
  useEffect(() => {
    if (!clientId || !slotId) return;
    try {
      const win = window as Window & { adsbygoogle?: unknown[] };
      (win.adsbygoogle = win.adsbygoogle || []).push({});
    } catch {
      // Abaikan jika diblokir oleh ad blocker atau skrip belum selesai dimuat
    }
  }, [clientId, slotId]);

  // Never simulate Google advertisements. Show container placeholder strictly in development mode.
  if (!clientId || !slotId) {
    if (!import.meta.env.DEV) return null;
    return (
      <aside
        className="no-print my-6 border border-dashed border-[#D4D4D8] bg-[#F5F6FA] px-4 py-6 text-center text-xs text-[#71717A]"
        aria-label="Slot iklan mode pengembangan"
      >
        Slot iklan ({placement}) — hanya tampil di mode pengembangan. Atur ID Google AdSense terverifikasi di menu Admin.
      </aside>
    );
  }

  return (
    <aside className="no-print my-6 w-full overflow-hidden" aria-label="Iklan">
      <div className="text-[11px] text-[#71717A] mb-1.5 text-center">Iklan</div>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={clientId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
