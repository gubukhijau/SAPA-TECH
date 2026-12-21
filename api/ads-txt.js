import fs from 'fs';

const FALLBACK_ADS_TXT =
  '# SAPA TECH ads.txt\n# Atur konten ads.txt atau kode Google AdSense di menu Admin > AdSense.\n';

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

function deriveAdsTxt(fields) {
  const custom = fields?.adsTxtContent?.stringValue?.trim() || '';
  const hasRealDirective = custom
    .split('\n')
    .some((line) => line.trim() && !line.trim().startsWith('#'));

  if (hasRealDirective) {
    return `${custom}\n`;
  }

  const rawClient =
    fields?.adClientId?.stringValue ||
    fields?.publisherId?.stringValue ||
    fields?.slotHomepage?.stringValue ||
    fields?.slotArticleTop?.stringValue ||
    fields?.slotArticleMiddle?.stringValue ||
    fields?.slotArticleBottom?.stringValue ||
    fields?.slotSidebar?.stringValue ||
    '';

  const pubMatch = rawClient.match(/pub-(\d{10,20})/i);
  if (pubMatch) {
    return `google.com, pub-${pubMatch[1]}, DIRECT, f08c47fec0942fa0\n`;
  }

  return custom ? `${custom}\n` : FALLBACK_ADS_TXT;
}

export default async function handler(_req, res) {
  const config = loadFirebaseConfig();
  let body = FALLBACK_ADS_TXT;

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
        body = deriveAdsTxt(doc?.fields);
      }
    } catch {
      // Gunakan fallback aman jika Firestore sementara tidak dapat dijangkau
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.end(body);
}
