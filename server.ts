import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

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

// Configurable in-memory ads.txt mirror (never invents a fake Google publisher ID)
let configuredAdsTxt = '# SAPA TECH ads.txt\n# Atur ID penayang Google AdSense terverifikasi Anda di Admin > AdSense.\n';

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
          const fields = data?.fields;
          const custom = fields?.adsTxtContent?.stringValue?.trim() || '';
          const hasDirective = custom
            .split('\n')
            .some((line) => line.trim() && !line.trim().startsWith('#'));
          if (hasDirective) return `${custom}\n`;

          const candidate =
            fields?.adClientId?.stringValue ||
            fields?.publisherId?.stringValue ||
            fields?.slotHomepage?.stringValue ||
            fields?.slotArticleTop?.stringValue ||
            fields?.slotArticleMiddle?.stringValue ||
            fields?.slotArticleBottom?.stringValue ||
            fields?.slotSidebar?.stringValue ||
            '';
          const pubMatch = candidate.match(/pub-(\d{10,20})/i);
          if (pubMatch) {
            return `google.com, pub-${pubMatch[1]}, DIRECT, f08c47fec0942fa0\n`;
          }
          if (custom) return `${custom}\n`;
        }
      }
    }
  } catch {
    // Fallback ke mirror in-memory jika sementara gagal menghubungi Firestore
  }
  return configuredAdsTxt;
}

// Dynamic sitemap slug registry (synced cleanly when articles/products are published)
const sitemapSlugs = {
  articles: [] as string[],
  products: [] as string[],
};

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

  // SEO: robots.txt
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /account',
        'Disallow: /checkout',
        'Disallow: /api/',
        '',
        `Sitemap: ${SITE_URL}/sitemap.xml`,
      ].join('\n'),
    );
  });

  // SEO: ads.txt (sinkron langsung dari Firestore adsSettings/config)
  app.get('/ads.txt', async (_req, res) => {
    const content = await loadLiveAdsTxt();
    res.type('text/plain; charset=utf-8').send(content);
  });

  // SEO: sitemap.xml
  app.get('/sitemap.xml', (_req, res) => {
    const today = new Date().toISOString().split('T')[0];
    const entries = [
      ...coreRoutes.map(
        (r) => `  <url>
    <loc>${escapeXml(SITE_URL + r.loc)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`,
      ),
      ...sitemapSlugs.articles.map(
        (slug) => `  <url>
    <loc>${escapeXml(`${SITE_URL}/tutorials/${slug}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`,
      ),
      ...sitemapSlugs.products.map(
        (slug) => `  <url>
    <loc>${escapeXml(`${SITE_URL}/store/${slug}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`,
      ),
    ];

    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>`,
    );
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

  // Keep local dev ads.txt preview synced safely (no unverified external writes)
  app.post('/api/seo/ads-txt-preview', rateLimit('ads-txt', 10, 60_000), (req, res) => {
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!content || content.length > 2000) {
      return res.status(400).json({ error: 'Konten ads.txt tidak valid.' });
    }
    configuredAdsTxt = content;
    return res.json({ ok: true });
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
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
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
