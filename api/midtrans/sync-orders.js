import { fetchMidtransStatusesBatch, verifyAdminBearerToken } from '../_midtrans.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  const authCheck = await verifyAdminBearerToken(req.headers?.authorization);
  if (!authCheck.ok) {
    res.statusCode = authCheck.status || 401;
    res.end(JSON.stringify({ error: authCheck.error }));
    return;
  }

  const orderNumbers = Array.isArray(req.body?.orderNumbers) ? req.body.orderNumbers : [];
  const result = await fetchMidtransStatusesBatch(orderNumbers);

  res.statusCode = result.ok ? 200 : result.status || 500;
  res.end(JSON.stringify(result.ok ? { ok: true, results: result.results } : { error: result.error }));
}
