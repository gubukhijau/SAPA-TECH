import { setSyncedMidtransConfig, verifyAdminBearerToken } from '../_midtrans.js';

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
    res.statusCode = authCheck.status ?? 401;
    res.end(JSON.stringify({ error: authCheck.error }));
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const next = setSyncedMidtransConfig({
    appUrl: body.appUrl,
    enabled: Boolean(body.enabled),
    isProduction: Boolean(body.isProduction),
    merchantId: body.merchantId,
    clientKey: body.clientKey,
    serverKey: body.serverKey,
    finishUrl: body.finishUrl,
    notificationUrl: body.notificationUrl,
    recurringUrl: body.recurringUrl,
    accountLinkingUrl: body.accountLinkingUrl,
  });

  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, config: next }));
}
