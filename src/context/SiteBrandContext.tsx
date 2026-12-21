import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { isSafeUrl } from '../lib/utils';
import type { SiteSettings } from '../types/models';

export interface SiteBrand {
  siteName: string;
  tagline: string;
  domain: string;
  logoUrl: string;
  faviconUrl: string;
  footerDescription: string;
  whatsappNumber: string;
  location: string;
  contactEmail: string;
  instagramUrl: string;
  youtubeUrl: string;
  gaMeasurementId: string;
  searchConsoleVerification: string;
}

export const DEFAULT_SITE_BRAND: SiteBrand = {
  siteName: 'SAPA TECH',
  tagline: 'Jelajahi Kreativitas. Kuasai Skill Digital.',
  domain: 'https://sapatech.cloud',
  logoUrl: '',
  faviconUrl: '',
  footerDescription:
    'Jelajahi Kreativitas. Kuasai Skill Digital. Edukasi desain grafis praktis, panduan Photoshop, inspirasi, dan template digital.',
  whatsappNumber: '',
  location: '',
  contactEmail: '',
  instagramUrl: '',
  youtubeUrl: '',
  gaMeasurementId: '',
  searchConsoleVerification: '',
};

interface SiteBrandContextValue {
  brand: SiteBrand;
  loaded: boolean;
  updateBrand: (next: Partial<SiteSettings>) => void;
}

const SiteBrandContext = createContext<SiteBrandContextValue | null>(null);

function normalizeBrand(raw?: Partial<SiteSettings> | null): SiteBrand {
  return {
    siteName: (raw?.siteName || DEFAULT_SITE_BRAND.siteName).trim(),
    tagline: (raw?.tagline || DEFAULT_SITE_BRAND.tagline).trim(),
    domain: (raw?.domain || DEFAULT_SITE_BRAND.domain).trim(),
    logoUrl: (raw?.logoUrl || '').trim(),
    faviconUrl: (raw?.faviconUrl || '').trim(),
    footerDescription: (raw?.footerDescription || '').trim(),
    whatsappNumber: (raw?.whatsappNumber || '').trim(),
    location: (raw?.location || '').trim(),
    contactEmail: (raw?.contactEmail || '').trim(),
    instagramUrl: (raw?.instagramUrl || '').trim(),
    youtubeUrl: (raw?.youtubeUrl || '').trim(),
    gaMeasurementId: (raw?.gaMeasurementId || '').trim(),
    searchConsoleVerification: (raw?.searchConsoleVerification || '').trim(),
  };
}

function applyFavicon(faviconUrl: string, defaultIconHref: string | null) {
  const targetHref =
    faviconUrl && isSafeUrl(faviconUrl) ? faviconUrl : defaultIconHref;
  if (!targetHref) return;

  const setLink = (rel: string) => {
    let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = targetHref;
  };

  setLink('icon');
  setLink('apple-touch-icon');
}

function applyHeadIntegrations(brand: SiteBrand) {
  const gscToken = brand.searchConsoleVerification?.trim();
  if (gscToken) {
    let meta = document.querySelector('meta[name="google-site-verification"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'google-site-verification');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', gscToken);
  }

  const gaId = brand.gaMeasurementId?.trim();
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
}

export function SiteBrandProvider({ children }: { children: ReactNode }) {
  const [brand, setBrand] = useState<SiteBrand>(DEFAULT_SITE_BRAND);
  const [loaded, setLoaded] = useState(false);
  const defaultIconRef = useRef<string | null>(null);

  useEffect(() => {
    const existingIcon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    defaultIconRef.current = existingIcon?.getAttribute('href') || null;
  }, []);

  useEffect(() => {
    let active = true;

    getDoc(doc(db, 'siteSettings', 'general'))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          const next = normalizeBrand(snap.data() as SiteSettings);
          setBrand(next);
          applyFavicon(next.faviconUrl, defaultIconRef.current);
          applyHeadIntegrations(next);
        }
      })
      .catch(() => {
        // Fallback cleanly to default SAPA TECH branding until initialized
      })
      .finally(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateBrand = useCallback((next: Partial<SiteSettings>) => {
    setBrand((prev) => {
      const merged: SiteBrand = {
        siteName:
          next.siteName !== undefined
            ? next.siteName.trim() || DEFAULT_SITE_BRAND.siteName
            : prev.siteName,
        tagline:
          next.tagline !== undefined
            ? next.tagline.trim() || DEFAULT_SITE_BRAND.tagline
            : prev.tagline,
        domain:
          next.domain !== undefined
            ? next.domain.trim() || DEFAULT_SITE_BRAND.domain
            : prev.domain,
        logoUrl: next.logoUrl !== undefined ? next.logoUrl.trim() : prev.logoUrl,
        faviconUrl: next.faviconUrl !== undefined ? next.faviconUrl.trim() : prev.faviconUrl,
        footerDescription:
          next.footerDescription !== undefined
            ? next.footerDescription.trim()
            : prev.footerDescription,
        whatsappNumber:
          next.whatsappNumber !== undefined ? next.whatsappNumber.trim() : prev.whatsappNumber,
        location: next.location !== undefined ? next.location.trim() : prev.location,
        contactEmail:
          next.contactEmail !== undefined ? next.contactEmail.trim() : prev.contactEmail,
        instagramUrl:
          next.instagramUrl !== undefined ? next.instagramUrl.trim() : prev.instagramUrl,
        youtubeUrl: next.youtubeUrl !== undefined ? next.youtubeUrl.trim() : prev.youtubeUrl,
        gaMeasurementId:
          next.gaMeasurementId !== undefined ? next.gaMeasurementId.trim() : prev.gaMeasurementId,
        searchConsoleVerification:
          next.searchConsoleVerification !== undefined
            ? next.searchConsoleVerification.trim()
            : prev.searchConsoleVerification,
      };
      applyFavicon(merged.faviconUrl, defaultIconRef.current);
      applyHeadIntegrations(merged);
      return merged;
    });
  }, []);

  return (
    <SiteBrandContext.Provider value={{ brand, loaded, updateBrand }}>
      {children}
    </SiteBrandContext.Provider>
  );
}

export function useSiteBrand(): SiteBrandContextValue {
  const ctx = useContext(SiteBrandContext);
  if (!ctx) {
    return {
      brand: DEFAULT_SITE_BRAND,
      loaded: false,
      updateBrand: () => {},
    };
  }
  return ctx;
}
