import { createMidtransSnapTransaction } from '../_midtrans.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const siteUrl = process.env.APP_URL || 'https://sapatech.cloud';
  const result = await createMidtransSnapTransaction(body, siteUrl);

  res.statusCode = result.ok ? 200 : result.status;
  res.end(JSON.stringify(result.ok ? result.data : { error: result.error }));
}
