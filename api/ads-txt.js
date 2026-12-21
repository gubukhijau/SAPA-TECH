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

export default async function handler(_req, res) {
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
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end('');
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=60');
  res.end(`${adsTxt}\n`);
}
