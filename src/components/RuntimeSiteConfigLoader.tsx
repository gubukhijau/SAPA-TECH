import { useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { SiteSettings } from '../types/models';

export function RuntimeSiteConfigLoader() {
  useEffect(() => {
    let active = true;

    getDoc(doc(db, 'siteSettings', 'general'))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as SiteSettings;

        // Google Search Console meta verification (only when owner enters a real token in Admin Settings)
        const gscToken = data.searchConsoleVerification?.trim();
        if (gscToken) {
          let meta = document.querySelector('meta[name="google-site-verification"]');
          if (!meta) {
            meta = document.createElement('meta');
            meta.setAttribute('name', 'google-site-verification');
            document.head.appendChild(meta);
          }
          meta.setAttribute('content', gscToken);
        }

        // Google Analytics 4 (only when owner enters a real G-XXXXXXXXXX ID in Admin Settings)
        const gaId = data.gaMeasurementId?.trim();
        if (gaId && /^G-[A-Z0-9]+$/i.test(gaId) && !document.getElementById('sapa-ga4-script')) {
          const script = document.createElement('script');
          script.id = 'sapa-ga4-script';
          script.async = true;
          script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
          document.head.appendChild(script);

          const win = window as unknown as {
            dataLayer?: unknown[];
            gtag?: (...args: unknown[]) => void;
          };
          win.dataLayer = win.dataLayer || [];
          win.gtag = function gtag(...args: unknown[]) {
            win.dataLayer?.push(args);
          };
          win.gtag('js', new Date());
          win.gtag('config', gaId);
        }
      })
      .catch(() => {
        // Skip silently until siteSettings/general is initialized
      });

    return () => {
      active = false;
    };
  }, []);

  return null;
}
