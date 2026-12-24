import fs from 'fs';

const SITE_URL = (process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://sapatech.cloud')
  .replace(/^http:\/\//i, 'https://')
  .replace(/^https:\/\/www\.sapatech\.cloud/i, 'https://sapatech.cloud')
  .replace(/\/+$/, '');

const CORE_ROUTES = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/category/graphic-design', changefreq: 'weekly', priority: '0.8' },
  { loc: '/category/photoshop-tutorials', changefreq: 'weekly', priority: '0.8' },
  { loc: '/category/logo-branding', changefreq: 'weekly', priority: '0.8' },
  { loc: '/category/social-media-design', changefreq: 'weekly', priority: '0.8' },
  { loc: '/category/typography-color', changefreq: 'weekly', priority: '0.8' },
  { loc: '/category/packaging-design', changefreq: 'weekly', priority: '0.8' },
  { loc: '/category/ai-creative-tools', changefreq: 'weekly', priority: '0.8' },
  { loc: '/category/freelance-design', changefreq: 'weekly', priority: '0.8' },
  { loc: '/inspiration', changefreq: 'weekly', priority: '0.8' },
  { loc: '/resources', changefreq: 'weekly', priority: '0.9' },
  { loc: '/store', changefreq: 'daily', priority: '0.9' },
  { loc: '/about', changefreq: 'monthly', priority: '0.5' },
  { loc: '/contact', changefreq: 'monthly', priority: '0.5' },
  { loc: '/privacy-policy', changefreq: 'monthly', priority: '0.4' },
  { loc: '/terms', changefreq: 'monthly', priority: '0.4' },
  { loc: '/disclaimer', changefreq: 'monthly', priority: '0.4' },
  { loc: '/copyright', changefreq: 'monthly', priority: '0.4' },
  { loc: '/license', changefreq: 'monthly', priority: '0.4' },
  { loc: '/sitemap', changefreq: 'weekly', priority: '0.5' },
];

function loadFirebaseConfig() {
  try {
    const raw = fs.readFileSync(
      new URL('../firebase-applet-config.json', import.meta.url),
      'utf8',
    );
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeUrl(raw, fallbackPath) {
  const fallback = fallbackPath === '/' ? `${SITE_URL}/` : `${SITE_URL}${fallbackPath.replace(/\/+$/, '')}`;
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = new URL(raw.trim(), SITE_URL);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return fallback;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const siteHost = new URL(SITE_URL).hostname.toLowerCase().replace(/^www\./, '');
    if (host !== siteHost) return fallback;
    const cleanPath = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/+$/, '');
    return `${SITE_URL}${cleanPath}`;
  } catch {
    return fallback;
  }
}

async function runCollectionQuery(config, collectionId, fieldPath, value, limitCount = 200) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId,
  )}/databases/${encodeURIComponent(config.firestoreDatabaseId)}/documents:runQuery`;

  const body = {
    structuredQuery: {
      from: [{ collectionId }],
      ...(fieldPath && value
        ? {
            where: {
              fieldFilter: {
                field: { fieldPath },
                op: 'EQUAL',
                value: { stringValue: value },
              },
            },
          }
        : {}),
      limit: limitCount,
    },
  };

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!resp.ok) return [];
  const rows = await resp.json();
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => row?.document?.fields).filter(Boolean);
}

function toIsoDate(field, fallback) {
  const val = field?.timestampValue || field?.stringValue;
  if (!val) return fallback;
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toISOString().split('T')[0];
}

export default async function handler(_req, res) {
  const today = new Date().toISOString().split('T')[0];
  const urlMap = new Map();

  for (const r of CORE_ROUTES) {
    urlMap.set(normalizeUrl(r.loc, r.loc), {
      lastmod: today,
      changefreq: r.changefreq,
      priority: r.priority,
    });
  }

  const config = loadFirebaseConfig();
  if (config?.projectId && config?.firestoreDatabaseId) {
    try {
      const [categories, articles, products] = await Promise.all([
        runCollectionQuery(config, 'categories', null, null, 50),
        runCollectionQuery(config, 'articles', 'status', 'published', 300),
        runCollectionQuery(config, 'products', 'status', 'active', 200),
      ]);

      for (const fields of categories) {
        const slug = fields?.slug?.stringValue?.trim();
        if (!slug) continue;
        const loc = normalizeUrl(`/category/${slug}`, `/category/${slug}`);
        if (!urlMap.has(loc)) {
          urlMap.set(loc, { lastmod: toIsoDate(fields.updatedAt, today), changefreq: 'weekly', priority: '0.8' });
        }
      }

      for (const fields of articles) {
        const slug = fields?.slug?.stringValue?.trim();
        if (!slug) continue;
        const loc = normalizeUrl(fields?.canonicalUrl?.stringValue, `/tutorials/${slug}`);
        urlMap.set(loc, {
          lastmod: toIsoDate(fields.updatedAt || fields.publishedAt, today),
          changefreq: 'weekly',
          priority: '0.8',
        });
      }

      for (const fields of products) {
        const slug = fields?.slug?.stringValue?.trim();
        if (!slug) continue;
        const loc = normalizeUrl(`/store/${slug}`, `/store/${slug}`);
        urlMap.set(loc, {
          lastmod: toIsoDate(fields.updatedAt, today),
          changefreq: 'weekly',
          priority: '0.7',
        });
      }
    } catch {
      // Tetap kembalikan daftar rute inti yang valid bila Firestore sementara tidak terjangkau
    }
  }

  const entries = Array.from(urlMap.entries()).map(
    ([loc, meta]) => `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${meta.lastmod}</lastmod>
    <changefreq>${meta.changefreq}</changefreq>
    <priority>${meta.priority}</priority>
  </url>`,
  );

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.end(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>`,
  );
}
