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
        endpoint: 'payment_notification',
        method: 'POST',
        url: cfg.notificationUrl,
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
  const orderId = String(body.order_id || '');
  const statusCode = String(body.status_code || '');
  const grossAmount = String(body.gross_amount || '');
  const signatureKey = String(body.signature_key || '');

  const valid = verifyMidtransSignature({
    orderId,
    statusCode,
    grossAmount,
    signatureKey,
    serverKey: cfg.serverKey,
  });

  if (!valid) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: 'Invalid Midtrans signature.' }));
    return;
  }

  const transactionStatus = String(body.transaction_status || 'pending');
  const fraudStatus = String(body.fraud_status || '');
  const isPaid = isMidtransOrderPaid(transactionStatus, fraudStatus);

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      received: true,
      endpoint: 'payment_notification',
      orderId,
      transactionStatus,
      isPaid,
    }),
  );
}
