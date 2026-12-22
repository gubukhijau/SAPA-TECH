import { fetchMidtransStatus } from '../_midtrans.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const orderId = String(req.query?.orderId || '').trim();
  const result = await fetchMidtransStatus(orderId);

  res.statusCode = result.ok ? 200 : result.status;
  res.end(JSON.stringify(result.ok ? result.data : { error: result.error }));
}
