export interface ParsedAdUnit {
  adClient: string;
  adSlot: string;
  adFormat: string;
  adLayout?: string;
  adLayoutKey?: string;
  fullWidthResponsive: 'true' | 'false';
  isValid: boolean;
}

const VALID_CLIENT_RE = /^ca-pub-\d{10,20}$/;
const VALID_SLOT_RE = /^\d{6,20}$/;
const ALLOWED_FORMATS = new Set([
  'auto',
  'fluid',
  'rectangle',
  'horizontal',
  'vertical',
  'autorelaxed',
  'link',
]);

function readHtmlAttr(tag: string, name: string): string {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = tag.match(re);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim();
}

/**
 * Mengekstrak ID klien Google AdSense (ca-pub-...) dari teks polos atau tag <script> AdSense.
 */
export function extractAdClientId(raw?: string | null): string {
  const input = (raw || '').trim();
  if (!input) return '';

  if (VALID_CLIENT_RE.test(input)) return input;

  const caMatch = input.match(/ca-pub-\d{10,20}/i);
  if (caMatch) return caMatch[0].toLowerCase();

  const pubMatch = input.match(/^pub-(\d{10,20})$/i);
  if (pubMatch) return `ca-pub-${pubMatch[1]}`;

  return '';
}

/**
 * Mem-parsing kode HTML unit iklan Google AdSense secara aman tanpa dangerouslySetInnerHTML
 * dan tanpa mengeksekusi script mentah yang tidak tervalidasi.
 */
export function parseAdSenseHtml(
  rawCode?: string | null,
  fallbackClientId?: string | null,
): ParsedAdUnit {
  const raw = (rawCode || '').trim();
  const fallbackClient = extractAdClientId(fallbackClientId);

  if (!raw) {
    return {
      adClient: fallbackClient,
      adSlot: '',
      adFormat: 'auto',
      fullWidthResponsive: 'true',
      isValid: false,
    };
  }

  // Tetap mendukung Slot ID numerik lama agar konfigurasi sebelumnya tidak rusak
  if (VALID_SLOT_RE.test(raw)) {
    return {
      adClient: fallbackClient,
      adSlot: raw,
      adFormat: 'auto',
      fullWidthResponsive: 'true',
      isValid: VALID_CLIENT_RE.test(fallbackClient),
    };
  }

  const insMatch = raw.match(/<ins\b[^>]*>/i);
  const insTag = insMatch ? insMatch[0] : '';

  const extractedClient =
    extractAdClientId(insTag ? readHtmlAttr(insTag, 'data-ad-client') : '') ||
    extractAdClientId(raw) ||
    fallbackClient;

  const rawSlot = insTag ? readHtmlAttr(insTag, 'data-ad-slot') : '';
  const adSlot = VALID_SLOT_RE.test(rawSlot) ? rawSlot : '';

  const rawFormat = insTag ? readHtmlAttr(insTag, 'data-ad-format').toLowerCase() : 'auto';
  const adFormat = ALLOWED_FORMATS.has(rawFormat) ? rawFormat : 'auto';

  const rawLayout = insTag ? readHtmlAttr(insTag, 'data-ad-layout').toLowerCase() : '';
  const adLayout = /^[a-z0-9-]{1,40}$/.test(rawLayout) ? rawLayout : undefined;

  const rawLayoutKey = insTag ? readHtmlAttr(insTag, 'data-ad-layout-key') : '';
  const adLayoutKey = /^[a-zA-Z0-9_+-]{1,80}$/.test(rawLayoutKey) ? rawLayoutKey : undefined;

  const rawResponsive = insTag
    ? readHtmlAttr(insTag, 'data-full-width-responsive').toLowerCase()
    : 'true';
  const fullWidthResponsive: 'true' | 'false' = rawResponsive === 'false' ? 'false' : 'true';

  return {
    adClient: extractedClient,
    adSlot,
    adFormat,
    adLayout,
    adLayoutKey,
    fullWidthResponsive,
    isValid: VALID_CLIENT_RE.test(extractedClient) && VALID_SLOT_RE.test(adSlot),
  };
}
