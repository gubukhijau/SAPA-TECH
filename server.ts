import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  createMidtransSnapTransaction,
  fetchMidtransStatus,
  fetchMidtransStatusesBatch,
  getMidtransConfig,
  getPublicMidtransConfig,
  isMidtransOrderPaid,
  setSyncedMidtransConfig,
  verifyAdminBearerToken,
  verifyMidtransAccountLinkingSignature,
  verifyMidtransSignature,
} from './api/_midtrans.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SITE_URL = (process.env.APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://sapatech.cloud').replace(/\/+$/, '');
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple in-memory rate limiter per IP + route bucket
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const record = rateBuckets.get(key);

    if (!record || now > record.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan. Mohon tunggu sebentar lalu coba lagi.',
        retryAfterSeconds: Math.ceil((record.resetAt - now) / 1000),
      });
    }

    record.count += 1;
    return next();
  };
}

// Mirror in-memory ads.txt (kosong jika belum diatur atau dihapus oleh admin)
let configuredAdsTxt = '';

async function loadLiveAdsTxt(): Promise<string> {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const fbConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (fbConfig?.projectId && fbConfig?.firestoreDatabaseId) {
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          fbConfig.projectId,
        )}/databases/${encodeURIComponent(
          fbConfig.firestoreDatabaseId,
        )}/documents/adsSettings/config`;
        const resp = await fetch(url, { headers: { Accept: 'application/json' } });
        if (resp.ok) {
          const data = (await resp.json()) as {
            fields?: Record<string, { stringValue?: string }>;
          };
          return data?.fields?.adsTxtContent?.stringValue?.trim() || '';
        }
        if (resp.status === 404) {
          return '';
        }
      }
    }
  } catch {
    // Fallback ke mirror in-memory jika sementara gagal menghubungi Firestore
  }
  return configuredAdsTxt;
}

// Dynamic sitemap loader with 5-minute TTL cache (synced with live Firestore content)
let sitemapCache: { xml: string; expiresAt: number } | null = null;

function readFirebaseAppletConfig(): { projectId?: string; firestoreDatabaseId?: string } | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    return JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch {
    return null;
  }
}

function normalizeServerCanonical(raw: string | undefined, fallbackPath: string): string {
  const cleanFallback = fallbackPath === '/' ? '/' : fallbackPath.replace(/\/+$/, '');
  const fallback = `${SITE_URL}${cleanFallback}`;
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = new URL(raw.trim(), SITE_URL);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return fallback;
    const siteHost = new URL(SITE_URL).hostname.toLowerCase().replace(/^www\./, '');
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host !== siteHost) return fallback;
    const cleanPath = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/+$/, '');
    return `${SITE_URL}${cleanPath}`;
  } catch {
    return fallback;
  }
}

type FirestoreFields = Record<string, { stringValue?: string; timestampValue?: string }>;

async function runFirestoreQuery(
  collectionId: string,
  fieldPath: string | null,
  value: string | null,
  limitCount = 200,
): Promise<FirestoreFields[]> {
  const fbConfig = readFirebaseAppletConfig();
  if (!fbConfig?.projectId || !fbConfig?.firestoreDatabaseId) return [];
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    fbConfig.projectId,
  )}/databases/${encodeURIComponent(fbConfig.firestoreDatabaseId)}/documents:runQuery`;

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
  const rows = (await resp.json()) as Array<{ document?: { fields?: FirestoreFields } }>;
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => row?.document?.fields).filter((f): f is FirestoreFields => Boolean(f));
}

function toIsoDate(field: { stringValue?: string; timestampValue?: string } | undefined, fallback: string): string {
  const val = field?.timestampValue || field?.stringValue;
  if (!val) return fallback;
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString().split('T')[0];
}

const coreRoutes = [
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

const STATIC_PUBLIC_PATHS = new Set(coreRoutes.map((r) => r.loc));

function classifyRouteSeo(pathname: string): {
  status: number;
  robots: string;
  canonical?: string;
} {
  const clean = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  if (
    clean === '/admin' ||
    clean.startsWith('/admin/') ||
    clean === '/account' ||
    clean.startsWith('/account/') ||
    clean === '/login' ||
    clean.startsWith('/checkout/') ||
    clean === '/checkout' ||
    clean.startsWith('/payment/')
  ) {
    return { status: 200, robots: 'noindex, nofollow' };
  }
  if (clean === '/search') {
    return { status: 200, robots: 'noindex, follow' };
  }
  if (
    STATIC_PUBLIC_PATHS.has(clean) ||
    /^\/category\/[^/]+$/.test(clean) ||
    /^\/tutorials\/[^/]+$/.test(clean) ||
    /^\/store\/[^/]+$/.test(clean)
  ) {
    return {
      status: 200,
      robots: 'index, follow',
      canonical: `${SITE_URL}${clean}`,
    };
  }
  return { status: 404, robots: 'noindex, nofollow' };
}

function injectRouteSeoTags(html: string, pathname: string): string {
  const seo = classifyRouteSeo(pathname);
  let out = html
    .replace(/\s*<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, '')
    .replace(/\s*<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, '')
    .replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, '');

  const tags = [`    <meta name="robots" content="${seo.robots}" />`];
  if (seo.canonical) {
    const safeCanonical = escapeXml(seo.canonical);
    tags.push(`    <meta property="og:url" content="${safeCanonical}" />`);
    tags.push(`    <link rel="canonical" href="${safeCanonical}" />`);
  }
  return out.replace('</head>', `${tags.join('\n')}\n  </head>`);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(3000),
});

const downloadRequestSchema = z.object({
  productId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  productName: z.string().trim().min(1).max(160),
  isFree: z.boolean(),
  orderId: z.string().trim().max(128).optional(),
  hasVerifiedPurchase: z.boolean().optional(),
});

const midtransSyncSchema = z.object({
  appUrl: z.string().trim().max(160).optional(),
  enabled: z.boolean(),
  isProduction: z.boolean(),
  merchantId: z.string().trim().max(100).optional(),
  clientKey: z.string().trim().max(160).optional(),
  serverKey: z.string().trim().max(160).optional(),
  finishUrl: z.string().trim().max(300).optional(),
  notificationUrl: z.string().trim().max(300).optional(),
  recurringUrl: z.string().trim().max(300).optional(),
  accountLinkingUrl: z.string().trim().max(300).optional(),
});

const midtransSyncOrdersSchema = z.object({
  orderNumbers: z.array(z.string().trim().min(4).max(50)).max(50),
});

const midtransTransactionSchema = z.object({
  orderId: z.string().trim().min(1).max(128).optional(),
  orderNumber: z.string().trim().min(4).max(50).regex(/^[a-zA-Z0-9_-]+$/),
  productId: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  customerName: z.string().trim().min(1).max(120),
  customerEmail: z.string().trim().email().max(200),
  customerPhone: z.string().trim().max(40).optional(),
});

const midtransWebhookSchema = z.object({
  order_id: z.string().trim().min(1).max(60),
  status_code: z.union([z.string(), z.number()]).transform(String),
  gross_amount: z.union([z.string(), z.number()]).transform(String),
  signature_key: z.string().trim().min(32).max(256),
  transaction_status: z.string().trim().max(60).optional(),
  fraud_status: z.string().trim().max(60).optional(),
});

const midtransRecurringSchema = z.object({
  id: z.string().trim().max(120).optional(),
  subscription_id: z.string().trim().max(120).optional(),
  order_id: z.string().trim().max(60).optional(),
  status_code: z.union([z.string(), z.number()]).transform(String).optional(),
  gross_amount: z.union([z.string(), z.number()]).transform(String).optional(),
  amount: z.union([z.string(), z.number()]).transform(String).optional(),
  signature_key: z.string().trim().max(256).optional(),
  transaction_status: z.string().trim().max(60).optional(),
  status: z.string().trim().max(60).optional(),
  fraud_status: z.string().trim().max(60).optional(),
});

const midtransAccountLinkingSchema = z.object({
  account_id: z.string().trim().min(1).max(128),
  account_status: z.string().trim().min(1).max(60),
  payment_type: z.string().trim().max(60).optional(),
  signature_key: z.string().trim().min(32).max(256),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // SEO: robots.txt (izinkan crawl agar Googlebot dapat membaca tag noindex pada halaman utilitas)
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        '',
        `Sitemap: ${SITE_URL}/sitemap.xml`,
      ].join('\n'),
    );
  });

  // SEO: ads.txt (sinkron langsung dari Firestore adsSettings/config; 404 jika kosong/dihapus)
  app.get('/ads.txt', async (req, res) => {
    const content = await loadLiveAdsTxt();
    res.setHeader('Cache-Control', content ? 'public, max-age=60' : 'no-store');
    if (!content) {
      const accept = String(req.headers.accept || '');
      const distNotFound = path.resolve(__dirname, 'dist', '404.html');
      const publicNotFound = path.resolve(__dirname, 'public', '404.html');
      const notFoundHtml = fs.existsSync(distNotFound) ? distNotFound : publicNotFound;
      if (accept.includes('text/html') && fs.existsSync(notFoundHtml)) {
        return res.status(404).type('text/html; charset=utf-8').sendFile(notFoundHtml);
      }
      return res.status(404).type('text/plain; charset=utf-8').send('');
    }
    return res.type('text/plain; charset=utf-8').send(`${content}\n`);
  });

  // SEO: sitemap.xml (hanya URL kanonis, indeksabel, tanpa redirect)
  app.get('/sitemap.xml', async (_req, res) => {
    const now = Date.now();
    if (sitemapCache && now < sitemapCache.expiresAt) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.type('application/xml').send(sitemapCache.xml);
    }

    const today = new Date().toISOString().split('T')[0];
    const urlMap = new Map<string, { lastmod: string; changefreq: string; priority: string }>();

    for (const r of coreRoutes) {
      urlMap.set(normalizeServerCanonical(r.loc, r.loc), {
        lastmod: today,
        changefreq: r.changefreq,
        priority: r.priority,
      });
    }

    try {
      const [categories, articles, products] = await Promise.all([
        runFirestoreQuery('categories', null, null, 50),
        runFirestoreQuery('articles', 'status', 'published', 300),
        runFirestoreQuery('products', 'status', 'active', 200),
      ]);

      for (const fields of categories) {
        const slug = fields?.slug?.stringValue?.trim();
        if (!slug) continue;
        const loc = normalizeServerCanonical(`/category/${slug}`, `/category/${slug}`);
        if (!urlMap.has(loc)) {
          urlMap.set(loc, { lastmod: toIsoDate(fields.updatedAt, today), changefreq: 'weekly', priority: '0.8' });
        }
      }

      for (const fields of articles) {
        const slug = fields?.slug?.stringValue?.trim();
        if (!slug) continue;
        const loc = normalizeServerCanonical(fields?.canonicalUrl?.stringValue, `/tutorials/${slug}`);
        urlMap.set(loc, {
          lastmod: toIsoDate(fields.updatedAt || fields.publishedAt, today),
          changefreq: 'weekly',
          priority: '0.8',
        });
      }

      for (const fields of products) {
        const slug = fields?.slug?.stringValue?.trim();
        if (!slug) continue;
        const loc = normalizeServerCanonical(`/store/${slug}`, `/store/${slug}`);
        urlMap.set(loc, {
          lastmod: toIsoDate(fields.updatedAt, today),
          changefreq: 'weekly',
          priority: '0.7',
        });
      }
    } catch {
      // Tetap kembalikan daftar rute inti bila Firestore sementara gagal diakses
    }

    const entries = Array.from(urlMap.entries()).map(
      ([loc, meta]) => `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${meta.lastmod}</lastmod>
    <changefreq>${meta.changefreq}</changefreq>
    <priority>${meta.priority}</priority>
  </url>`,
    );

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>`;
    sitemapCache = { xml, expiresAt: now + 5 * 60_000 };
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.type('application/xml').send(xml);
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'SAPA TECH',
      domain: SITE_URL,
      timestamp: new Date().toISOString(),
    });
  });

  // Contact form validation & rate-limited endpoint
  app.post('/api/contact', rateLimit('contact', 5, 60_000), (req, res) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Mohon lengkapi seluruh kolom dengan data yang valid.' });
    }
    return res.status(200).json({
      ok: true,
      message: 'Pesan Anda telah diterima. Hubungkan penyedia email (Resend/SMTP) di lingkungan produksi untuk meneruskan pesan ke kotak masuk Anda.',
    });
  });

  // Authorized download gateway (rate-limited; honest status regarding private storage)
  app.post('/api/downloads/authorize', rateLimit('downloads', 15, 60_000), (req, res) => {
    const parsed = downloadRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Data permintaan unduhan tidak valid.' });
    }

    const { isFree, orderId, productName } = parsed.data;
    if (!isFree && !orderId) {
      return res.status(403).json({
        error: 'Catatan pembelian terverifikasi diperlukan sebelum mengunduh file premium.',
      });
    }

    // In a user-owned Firebase/Vercel production deployment, verify Firebase ID token &
    // Firestore order ownership via Firebase Admin SDK before issuing a signed Storage URL.
    return res.status(200).json({
      authorized: isFree,
      requiresServerAdminSdk: !isFree,
      message: isFree
        ? `Unduhan gratis dicatat untuk "${productName}". Tambahkan URL file ZIP/PSD aktif Anda di Admin > Toko Digital untuk mengalirkan file unduhan.`
        : 'Penandatanganan unduhan premium di sisi server memerlukan kredensial Firebase Admin SDK pada proyek Firebase milik Anda atau deployment Vercel. Lihat DEPLOYMENT.md.',
    });
  });

  // Keep local dev ads.txt preview synced safely (kosong berarti hapus /ads.txt)
  app.post('/api/seo/ads-txt-preview', rateLimit('ads-txt', 10, 60_000), (req, res) => {
    if (typeof req.body?.content !== 'string') {
      return res.status(400).json({ error: 'Konten ads.txt tidak valid.' });
    }
    const content = req.body.content.trim();
    if (content.length > 2000) {
      return res.status(400).json({ error: 'Konten ads.txt maksimal 2.000 karakter.' });
    }
    configuredAdsTxt = content;
    return res.json({ ok: true, cleared: !content });
  });

  // Midtrans Snap API proxy routes (Server Key NEVER exposed to browser)
  app.get('/api/midtrans/config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(getPublicMidtransConfig());
  });

  app.post('/api/midtrans/sync-config', rateLimit('midtrans-sync', 20, 60_000), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authCheck = await verifyAdminBearerToken(req.headers.authorization);
    if (!authCheck.ok) {
      return res.status(authCheck.status ?? 401).json({ error: authCheck.error });
    }
    const parsed = midtransSyncSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Data konfigurasi Midtrans tidak valid.' });
    }
    const nextConfig = setSyncedMidtransConfig(parsed.data);
    return res.json({ ok: true, config: nextConfig });
  });

  app.post('/api/midtrans/transaction', rateLimit('midtrans-tx', 15, 60_000), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = midtransTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Data transaksi Midtrans tidak lengkap atau tidak valid.' });
    }
    const result = await createMidtransSnapTransaction(parsed.data, SITE_URL);
    if (!result.ok || !('data' in result) || !result.data) {
      return res.status(result.status ?? 500).json({ error: result.error || 'Gagal membuat transaksi Midtrans.' });
    }
    return res.json(result.data);
  });

  app.get('/api/midtrans/status', rateLimit('midtrans-status', 30, 60_000), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const orderId = String(req.query.orderId || '').trim();
    const result = await fetchMidtransStatus(orderId);
    if (!result.ok) {
      return res.status(result.status ?? 500).json({ error: result.error });
    }
    return res.json(result.data);
  });

  app.post('/api/midtrans/sync-orders', rateLimit('midtrans-sync-orders', 30, 60_000), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authCheck = await verifyAdminBearerToken(req.headers.authorization);
    if (!authCheck.ok) {
      return res.status(authCheck.status ?? 401).json({ error: authCheck.error });
    }
    const parsed = midtransSyncOrdersSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Daftar nomor pesanan tidak valid.' });
    }
    const result = await fetchMidtransStatusesBatch(parsed.data.orderNumbers);
    if (!result.ok) {
      return res.status(result.status ?? 500).json({ error: result.error });
    }
    return res.json({ ok: true, results: result.results });
  });

  app.get('/api/midtrans/webhook', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getMidtransConfig();
    return res.json({
      ok: true,
      endpoint: 'payment_notification',
      method: 'POST',
      url: cfg.notificationUrl,
      configured: Boolean(cfg.serverKey),
      mode: cfg.isProduction ? 'production' : 'sandbox',
    });
  });

  app.post('/api/midtrans/webhook', rateLimit('midtrans-webhook', 60, 60_000), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getMidtransConfig();
    if (!cfg.serverKey) {
      return res.status(503).json({ error: 'Midtrans Server Key belum dikonfigurasi.' });
    }
    const parsed = midtransWebhookSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Payload notifikasi Midtrans tidak valid.' });
    }
    const { order_id, status_code, gross_amount, signature_key, transaction_status, fraud_status } =
      parsed.data;
    const valid = verifyMidtransSignature({
      orderId: order_id,
      statusCode: status_code,
      grossAmount: gross_amount,
      signatureKey: signature_key,
      serverKey: cfg.serverKey,
    });
    if (!valid) {
      return res.status(403).json({ error: 'Invalid Midtrans signature.' });
    }
    const txStatus = transaction_status || 'pending';
    return res.json({
      ok: true,
      received: true,
      endpoint: 'payment_notification',
      orderId: order_id,
      transactionStatus: txStatus,
      isPaid: isMidtransOrderPaid(txStatus, fraud_status || ''),
    });
  });

  app.get('/api/midtrans/recurring', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getMidtransConfig();
    return res.json({
      ok: true,
      endpoint: 'recurring_notification',
      method: 'POST',
      url: cfg.recurringUrl,
      configured: Boolean(cfg.serverKey),
      mode: cfg.isProduction ? 'production' : 'sandbox',
    });
  });

  app.post('/api/midtrans/recurring', rateLimit('midtrans-recurring', 60, 60_000), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getMidtransConfig();
    if (!cfg.serverKey) {
      return res.status(503).json({ error: 'Midtrans Server Key belum dikonfigurasi.' });
    }
    const parsed = midtransRecurringSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Payload notifikasi recurring tidak valid.' });
    }
    const subscriptionId = parsed.data.id || parsed.data.subscription_id || '';
    const orderId = parsed.data.order_id || '';
    const statusCode = parsed.data.status_code || '';
    const grossAmount = parsed.data.gross_amount || parsed.data.amount || '';
    const signatureKey = parsed.data.signature_key || '';

    if (signatureKey || orderId) {
      const valid = verifyMidtransSignature({
        orderId: orderId || subscriptionId,
        statusCode,
        grossAmount,
        signatureKey,
        serverKey: cfg.serverKey,
      });
      if (!valid) {
        return res.status(403).json({ error: 'Invalid Midtrans recurring signature.' });
      }
    } else if (!subscriptionId) {
      return res.status(400).json({ error: 'Payload notifikasi recurring tidak valid.' });
    }

    const status = parsed.data.transaction_status || parsed.data.status || 'received';
    return res.json({
      ok: true,
      received: true,
      endpoint: 'recurring_notification',
      subscriptionId,
      orderId,
      status,
      isPaid: orderId ? isMidtransOrderPaid(status, parsed.data.fraud_status || '') : false,
    });
  });

  app.get('/api/midtrans/account-linking', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getMidtransConfig();
    return res.json({
      ok: true,
      endpoint: 'account_linking_notification',
      method: 'POST',
      url: cfg.accountLinkingUrl,
      configured: Boolean(cfg.serverKey),
      mode: cfg.isProduction ? 'production' : 'sandbox',
    });
  });

  app.post('/api/midtrans/account-linking', rateLimit('midtrans-linking', 60, 60_000), (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getMidtransConfig();
    if (!cfg.serverKey) {
      return res.status(503).json({ error: 'Midtrans Server Key belum dikonfigurasi.' });
    }
    const parsed = midtransAccountLinkingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Payload account linking tidak valid.' });
    }
    const { account_id, account_status, payment_type, signature_key } = parsed.data;
    const valid = verifyMidtransAccountLinkingSignature({
      accountId: account_id,
      accountStatus: account_status,
      signatureKey: signature_key,
      serverKey: cfg.serverKey,
    });
    if (!valid) {
      return res.status(403).json({ error: 'Invalid Midtrans account linking signature.' });
    }
    return res.json({
      ok: true,
      received: true,
      endpoint: 'account_linking_notification',
      accountId: account_id,
      accountStatus: account_status,
      paymentType: payment_type || '',
    });
  });

  // Normalisasi trailing slash untuk rute HTML non-root agar tidak terjadi duplikasi URL
  app.use((req, res, next) => {
    if (
      req.method === 'GET' &&
      req.path.length > 1 &&
      req.path.endsWith('/') &&
      !req.path.startsWith('/api/') &&
      !req.path.startsWith('/assets/')
    ) {
      const cleanPath = req.path.replace(/\/+$/, '');
      const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      return res.redirect(301, `${cleanPath}${qs}`);
    }
    return next();
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      const indexFile = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        const template = fs.readFileSync(indexFile, 'utf8');
        const seo = classifyRouteSeo(req.path);
        const html = injectRouteSeoTags(template, req.path);
        return res.status(seo.status).type('text/html; charset=utf-8').send(html);
      }
      return res.status(404).send('Build output not found. Run npm run build first.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAPA TECH server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAPA TECH server:', err);
  process.exit(1);
});
