import fs from 'fs';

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

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderNotFoundHtml(pathname) {
  const safePath = escapeHtml(pathname || '/ads.txt');
  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>404 – Page Can’t Be Found | SAPA TECH</title>
    <meta name="robots" content="noindex, nofollow" />
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        background: #F5F0E6;
        color: #14141A;
        font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
      }
      .panel {
        width: 100%;
        max-width: 720px;
        background: #4356D6;
        color: #FFFFFF;
        border: 2.5px solid #14141A;
        border-radius: 20px;
        box-shadow: 6px 6px 0 #14141A;
        padding: 40px 28px;
        text-align: center;
      }
      .badge {
        display: inline-block;
        background: #A6EE9D;
        color: #14141A;
        border: 2px solid #14141A;
        border-radius: 10px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 800;
        text-transform: uppercase;
        box-shadow: 3px 3px 0 #14141A;
        transform: rotate(-2deg);
        margin-bottom: 12px;
      }
      .code {
        font-size: clamp(72px, 16vw, 132px);
        font-weight: 800;
        line-height: 1;
        letter-spacing: -0.04em;
        color: #F7CE38;
        text-shadow: 5px 5px 0 #14141A;
        margin: 4px 0 12px;
      }
      h1 {
        font-size: clamp(24px, 5vw, 36px);
        font-weight: 800;
        margin: 0;
        letter-spacing: -0.02em;
      }
      p {
        margin: 12px auto 0;
        max-width: 480px;
        font-size: 15px;
        line-height: 1.6;
        color: rgba(255, 255, 255, 0.92);
      }
      .url-pill {
        display: inline-block;
        max-width: 100%;
        margin-top: 20px;
        padding: 8px 14px;
        background: #FFFDF8;
        color: #14141A;
        border: 2px solid #14141A;
        border-radius: 10px;
        box-shadow: 3px 3px 0 #14141A;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 12px;
        font-weight: 700;
        word-break: break-all;
      }
      .actions {
        margin-top: 28px;
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        justify-content: center;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 12px 22px;
        border: 2px solid #14141A;
        border-radius: 12px;
        box-shadow: 3px 3px 0 #14141A;
        font-size: 14px;
        font-weight: 800;
        text-decoration: none;
        cursor: pointer;
      }
      .btn-home { background: #F7CE38; color: #14141A; }
      .btn-back { background: #FFFDF8; color: #14141A; }
      .footer {
        margin-top: 28px;
        padding-top: 16px;
        border-top: 2px dashed rgba(255, 255, 255, 0.35);
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 12px;
        color: rgba(255, 255, 255, 0.85);
      }
    </style>
  </head>
  <body>
    <main class="panel">
      <div class="badge">HTTP Error 404</div>
      <div class="code">404</div>
      <h1>Page can’t be found</h1>
      <p>
        Maaf, halaman yang Anda cari tidak tersedia, sudah dihapus, atau belum dikonfigurasi.
      </p>
      <div class="url-pill">${safePath}</div>
      <div class="actions">
        <a href="/" class="btn btn-home">&#8592; Back to Home</a>
        <a href="/" class="btn btn-back" onclick="if (history.length > 1) { history.back(); return false; }">Halaman Sebelumnya</a>
      </div>
      <div class="footer">SAPA TECH &middot; sapatech.cloud</div>
    </main>
  </body>
</html>`;
}

export default async function handler(req, res) {
  const config = loadFirebaseConfig();
  let adsTxt = '';

  if (config?.projectId && config?.firestoreDatabaseId) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        config.projectId,
      )}/databases/${encodeURIComponent(
        config.firestoreDatabaseId,
      )}/documents/adsSettings/config`;
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        const doc = await response.json();
        adsTxt = doc?.fields?.adsTxtContent?.stringValue?.trim() || '';
      }
    } catch {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end('');
      return;
    }
  }

  if (!adsTxt) {
    const accept = String(req?.headers?.accept || '');
    res.statusCode = 404;
    res.setHeader('Cache-Control', 'no-store');
    if (accept.includes('text/html')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(renderNotFoundHtml('/ads.txt'));
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('');
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=60');
  res.end(`${adsTxt}\n`);
}
