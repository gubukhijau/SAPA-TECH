import {
  getMidtransConfig,
  verifyMidtransAccountLinkingSignature,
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
        endpoint: 'account_linking_notification',
        method: 'POST',
        url: cfg.accountLinkingUrl,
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
  const accountId = String(body.account_id || '').trim().slice(0, 128);
  const accountStatus = String(body.account_status || '').trim().slice(0, 60);
  const paymentType = String(body.payment_type || '').trim().slice(0, 60);
  const signatureKey = String(body.signature_key || '').trim();

  if (!accountId || !accountStatus) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Payload account linking tidak valid.' }));
    return;
  }

  const valid = verifyMidtransAccountLinkingSignature({
    accountId,
    accountStatus,
    signatureKey,
    serverKey: cfg.serverKey,
  });

  if (!valid) {
    res.statusCode = 403;
    res.end(JSON.stringify({ error: 'Invalid Midtrans account linking signature.' }));
    return;
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      received: true,
      endpoint: 'account_linking_notification',
      accountId,
      accountStatus,
      paymentType,
    }),
  );
}
