import type { Timestamp } from 'firebase/firestore';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160);
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function calculateReadingTime(text: string): number {
  const plain = text.replace(/[#*_>`~[\]()-]/g, ' ');
  const words = plain.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(120, Math.ceil(words / 200)));
}

export function formatIDR(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Gratis';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value?: Timestamp | Date | string | null): string {
  if (!value) return '';
  let date: Date;
  if (typeof value === 'string') {
    date = new Date(value);
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    date = value.toDate();
  } else {
    return '';
  }
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function isSafeUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.slice(1);
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const match = parsed.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
      return match ? match[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function getEffectivePrice(regularPrice: number, salePrice?: number): number {
  if (typeof salePrice === 'number' && salePrice > 0 && salePrice < regularPrice) {
    return salePrice;
  }
  return regularPrice;
}

export const SITE_ORIGIN = 'https://sapatech.cloud';

export function normalizeCanonicalUrl(raw?: string, fallbackPath?: string): string {
  const cleanFallbackPath =
    !fallbackPath || fallbackPath === '/' ? '/' : `/${fallbackPath.replace(/^\/+|\/+$/g, '')}`;
  const fallback = `${SITE_ORIGIN}${cleanFallbackPath}`;
  if (!raw || !raw.trim()) return fallback;
  try {
    const parsed = new URL(raw.trim(), SITE_ORIGIN);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return fallback;
    const targetHost = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const siteHost = new URL(SITE_ORIGIN).hostname.toLowerCase().replace(/^www\./, '');
    const cleanPath = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/+$/, '');
    if (targetHost === siteHost) {
      return `${SITE_ORIGIN}${cleanPath}`;
    }
    parsed.protocol = 'https:';
    parsed.search = '';
    parsed.hash = '';
    parsed.pathname = cleanPath;
    return parsed.toString();
  } catch {
    return fallback;
  }
}

export function updatePageMeta(meta: {
  title: string;
  description?: string;
  canonical?: string;
  ogType?: string;
  ogImage?: string;
  robots?: string;
}) {
  document.title = meta.title;
  const setMeta = (selector: string, attr: string, value?: string) => {
    if (!value) return;
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      if (selector.includes('property=')) {
        const prop = selector.match(/property="([^"]+)"/)?.[1];
        if (prop) el.setAttribute('property', prop);
      } else {
        const name = selector.match(/name="([^"]+)"/)?.[1];
        if (name) el.setAttribute('name', name);
      }
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  };

  setMeta('meta[name="description"]', 'content', meta.description);
  setMeta('meta[property="og:title"]', 'content', meta.title);
  setMeta('meta[property="og:description"]', 'content', meta.description);
  setMeta('meta[property="og:type"]', 'content', meta.ogType || 'website');
  setMeta('meta[name="twitter:title"]', 'content', meta.title);
  setMeta('meta[name="twitter:description"]', 'content', meta.description);
  setMeta('meta[name="robots"]', 'content', meta.robots || (meta.canonical ? 'index, follow' : 'noindex, nofollow'));
  if (meta.ogImage) {
    setMeta('meta[property="og:image"]', 'content', meta.ogImage);
  }
  if (meta.canonical) {
    const normalized = normalizeCanonicalUrl(meta.canonical);
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', normalized);
    setMeta('meta[property="og:url"]', 'content', normalized);
  } else {
    document.querySelector('link[rel="canonical"]')?.remove();
    document.querySelector('meta[property="og:url"]')?.remove();
  }
}

export const ASSETS = {
  hero: '/src/assets/images/hero_editorial_studio_1797872964007.jpg',
  photoshop: '/src/assets/images/photoshop_compositing_1797872963940.jpg',
  branding: '/src/assets/images/branding_identity_kit_1797872963611.jpg',
  social: '/src/assets/images/social_media_templates_1797872963915.jpg',
  packaging: '/src/assets/images/packaging_editorial_1797872964960.jpg',
  posters: '/src/assets/images/poster_typography_1797872963494.jpg',
} as const;
