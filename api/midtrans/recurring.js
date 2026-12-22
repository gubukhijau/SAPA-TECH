import {
  getMidtransConfig,
  isMidtransOrderPaid,
  verifyMidtransSignature,
} from '../_midtrans.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');

  const cfg = getMidtransConfig();

  if (req.method === 'GET') {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        endpoint: 'recurring_notification',
        method: 'POST',
        url: cfg.recurringUrl,
        configured: Boolean(cfg.serverKey),
        mode: cfg.isProduction ? 'production' : 'sandbox',
      }),
    );
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  if (!cfg.serverKey) {
    res.statusCode = 503;
    res.end(JSON.stringify({ error: 'Midtrans Server Key belum dikonfigurasi.' }));
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const subscriptionId = String(body.id || body.subscription_id || '').trim();
  const orderId = String(body.order_id || '').trim();
  const statusCode = String(body.status_code || '').trim();
  const grossAmount = String(body.gross_amount || body.amount || '').trim();
  const signatureKey = String(body.signature_key || '').trim();

  if (signatureKey || orderId) {
    const valid = verifyMidtransSignature({
      orderId: orderId || subscriptionId,
      statusCode,
      grossAmount,
      signatureKey,
      serverKey: cfg.serverKey,
    });
    if (!valid) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: 'Invalid Midtrans recurring signature.' }));
      return;
    }
  } else if (!subscriptionId) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Payload notifikasi recurring tidak valid.' }));
    return;
  }

  const status = String(body.transaction_status || body.status || 'received').slice(0, 60);
  const fraudStatus = String(body.fraud_status || '').slice(0, 60);

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      received: true,
      endpoint: 'recurring_notification',
      subscriptionId: subscriptionId.slice(0, 120),
      orderId: orderId.slice(0, 60),
      status,
      isPaid: orderId ? isMidtransOrderPaid(status, fraudStatus) : false,
    }),
  );
}
