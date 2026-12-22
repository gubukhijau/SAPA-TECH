import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const BOOTSTRAP_ADMIN_EMAIL = 'tutorial.cs4@gmail.com';
const ORDER_ID_PATTERN = /^[a-zA-Z0-9_-]{4,50}$/;
const PRODUCT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

// In-memory runtime config synced from Admin > Pengaturan (fallback when env vars are unset)
let syncedConfig = null;

export function loadFirebaseConfig() {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    new URL('../firebase-applet-config.json', import.meta.url),
  ];
  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Try next path candidate
    }
  }
  return null;
}

function cleanEnvValue(value) {
  let trimmed = String(value || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseBoolEnv(value) {
  if (typeof value !== 'string') return undefined;
  const normalized = cleanEnvValue(value).toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  return undefined;
}

function detectMidtransKeyIssue(cfg) {
  const sk = cleanEnvValue(cfg.serverKey);
  const ck = cleanEnvValue(cfg.clientKey);
  const isProd = Boolean(cfg.isProduction);

  if (!sk) return 'missing_server_key';
  if (!ck) return 'missing_client_key';

  if (sk.startsWith('SB-Mid-client-') || sk.startsWith('Mid-client-')) {
    return 'server_key_is_client_key';
  }
  if (ck.startsWith('SB-Mid-server-') || ck.startsWith('Mid-server-')) {
    return 'client_key_is_server_key';
  }
  if (isProd && sk.startsWith('SB-Mid-server-')) {
    return 'mode_mismatch_sandbox_key_in_prod';
  }
  if (!isProd && sk.startsWith('Mid-server-')) {
    return 'mode_mismatch_prod_key_in_sandbox';
  }
  if (!sk.startsWith('SB-Mid-server-') && !sk.startsWith('Mid-server-')) {
    return 'invalid_server_key_format';
  }
  return null;
}

function formatMidtransKeyIssueMessage(issue) {
  switch (issue) {
    case 'missing_server_key':
      return 'MIDTRANS_SERVER_KEY belum diisi.';
    case 'missing_client_key':
      return 'MIDTRANS_CLIENT_KEY belum diisi.';
    case 'server_key_is_client_key':
      return 'Nilai MIDTRANS_SERVER_KEY berisi Client Key (diawali Mid-client- / SB-Mid-client-). Ganti dengan Server Key (diawali Mid-server- / SB-Mid-server-).';
    case 'client_key_is_server_key':
      return 'Nilai MIDTRANS_CLIENT_KEY berisi Server Key. Ganti dengan Client Key (diawali Mid-client- / SB-Mid-client-).';
    case 'mode_mismatch_sandbox_key_in_prod':
      return 'Server Key Sandbox (SB-Mid-server-...) tidak cocok dengan mode Production. Ubah ke Sandbox atau gunakan Server Key Production (Mid-server-...).';
    case 'mode_mismatch_prod_key_in_sandbox':
      return 'Server Key Production (Mid-server-...) tidak cocok dengan mode Sandbox. Ubah ke Production atau gunakan Server Key Sandbox (SB-Mid-server-...).';
    case 'invalid_server_key_format':
      return 'Format MIDTRANS_SERVER_KEY tidak valid (seharusnya diawali SB-Mid-server- untuk Sandbox atau Mid-server- untuk Production).';
    default:
      return null;
  }
}

export function sanitizeHttpUrl(raw, maxLen = 300) {
  const trimmed = cleanEnvValue(raw).slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/+$/, '');
    }
    return '';
  } catch {
    return '';
  }
}

function resolveDefaultUrls(appUrl) {
  const base = sanitizeHttpUrl(appUrl || process.env.APP_URL || 'https://sapatech.cloud', 160) || 'https://sapatech.cloud';
  return {
    appUrl: base,
    finishUrl: `${base}/payment/finish`,
    notificationUrl: `${base}/api/midtrans/webhook`,
    recurringUrl: `${base}/api/midtrans/recurring`,
    accountLinkingUrl: `${base}/api/midtrans/account-linking`,
  };
}

export function getMidtransConfig() {
  const envServerKey = cleanEnvValue(process.env.MIDTRANS_SERVER_KEY);
  const envClientKey = cleanEnvValue(process.env.MIDTRANS_CLIENT_KEY);
  const envMerchantId = cleanEnvValue(process.env.MIDTRANS_MERCHANT_ID);
  const envIsProd = parseBoolEnv(process.env.MIDTRANS_IS_PRODUCTION);
  const envEnabled = parseBoolEnv(process.env.MIDTRANS_ENABLED);
  const envAppUrl = sanitizeHttpUrl(process.env.APP_URL || '', 160);
  const envFinishUrl = sanitizeHttpUrl(process.env.MIDTRANS_FINISH_URL || '', 300);
  const envNotificationUrl = sanitizeHttpUrl(process.env.MIDTRANS_NOTIFICATION_URL || '', 300);
  const envRecurringUrl = sanitizeHttpUrl(process.env.MIDTRANS_RECURRING_URL || '', 300);
  const envAccountLinkingUrl = sanitizeHttpUrl(process.env.MIDTRANS_ACCOUNT_LINKING_URL || '', 300);

  if (envServerKey || envClientKey) {
    const defaults = resolveDefaultUrls(envAppUrl || syncedConfig?.appUrl);
    const isProduction = envIsProd ?? false;
    const enabled = envEnabled ?? Boolean(envServerKey && envClientKey);
    return {
      appUrl: defaults.appUrl,
      enabled,
      isProduction,
      merchantId: envMerchantId,
      clientKey: envClientKey,
      serverKey: envServerKey,
      finishUrl: envFinishUrl || sanitizeHttpUrl(syncedConfig?.finishUrl) || defaults.finishUrl,
      notificationUrl: envNotificationUrl || sanitizeHttpUrl(syncedConfig?.notificationUrl) || defaults.notificationUrl,
      recurringUrl: envRecurringUrl || sanitizeHttpUrl(syncedConfig?.recurringUrl) || defaults.recurringUrl,
      accountLinkingUrl: envAccountLinkingUrl || sanitizeHttpUrl(syncedConfig?.accountLinkingUrl) || defaults.accountLinkingUrl,
      source: 'env',
    };
  }

  if (syncedConfig) {
    const defaults = resolveDefaultUrls(syncedConfig.appUrl || envAppUrl);
    return {
      appUrl: defaults.appUrl,
      enabled: Boolean(syncedConfig.enabled),
      isProduction: Boolean(syncedConfig.isProduction),
      merchantId: cleanEnvValue(syncedConfig.merchantId),
      clientKey: cleanEnvValue(syncedConfig.clientKey),
      serverKey: cleanEnvValue(syncedConfig.serverKey),
      finishUrl: sanitizeHttpUrl(syncedConfig.finishUrl) || envFinishUrl || defaults.finishUrl,
      notificationUrl: sanitizeHttpUrl(syncedConfig.notificationUrl) || envNotificationUrl || defaults.notificationUrl,
      recurringUrl: sanitizeHttpUrl(syncedConfig.recurringUrl) || envRecurringUrl || defaults.recurringUrl,
      accountLinkingUrl: sanitizeHttpUrl(syncedConfig.accountLinkingUrl) || envAccountLinkingUrl || defaults.accountLinkingUrl,
      source: 'settings',
    };
  }

  const defaults = resolveDefaultUrls(envAppUrl);
  return {
    appUrl: defaults.appUrl,
    enabled: false,
    isProduction: false,
    merchantId: '',
    clientKey: '',
    serverKey: '',
    finishUrl: envFinishUrl || defaults.finishUrl,
    notificationUrl: envNotificationUrl || defaults.notificationUrl,
    recurringUrl: envRecurringUrl || defaults.recurringUrl,
    accountLinkingUrl: envAccountLinkingUrl || defaults.accountLinkingUrl,
    source: 'none',
  };
}

export function getPublicMidtransConfig() {
  const cfg = getMidtransConfig();
  const keyIssue = cfg.enabled ? detectMidtransKeyIssue(cfg) : null;
  return {
    appUrl: cfg.appUrl,
    enabled: Boolean(cfg.enabled && cfg.clientKey && cfg.serverKey),
    configuredEnabled: Boolean(cfg.enabled),
    isProduction: Boolean(cfg.isProduction),
    merchantId: cfg.merchantId,
    clientKey: cfg.clientKey,
    serverKeyConfigured: Boolean(cfg.serverKey),
    serverKeyMode: cfg.serverKey.startsWith('SB-Mid-server-')
      ? 'sandbox'
      : cfg.serverKey.startsWith('Mid-server-')
        ? 'production'
        : cfg.serverKey
          ? 'unknown'
          : 'none',
    keyIssue,
    keyIssueMessage: formatMidtransKeyIssueMessage(keyIssue),
    finishUrl: cfg.finishUrl,
    notificationUrl: cfg.notificationUrl,
    recurringUrl: cfg.recurringUrl,
    accountLinkingUrl: cfg.accountLinkingUrl,
    snapScriptUrl: cfg.isProduction
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js',
    source: cfg.source,
  };
}

export function setSyncedMidtransConfig(next) {
  const appUrl = sanitizeHttpUrl(next?.appUrl || '', 160);
  const defaults = resolveDefaultUrls(appUrl);
  syncedConfig = {
    appUrl: defaults.appUrl,
    enabled: Boolean(next?.enabled),
    isProduction: Boolean(next?.isProduction),
    merchantId: cleanEnvValue(next?.merchantId).slice(0, 100),
    clientKey: cleanEnvValue(next?.clientKey).slice(0, 160),
    serverKey: cleanEnvValue(next?.serverKey).slice(0, 160),
    finishUrl: sanitizeHttpUrl(next?.finishUrl || '', 300) || defaults.finishUrl,
    notificationUrl: sanitizeHttpUrl(next?.notificationUrl || '', 300) || defaults.notificationUrl,
    recurringUrl: sanitizeHttpUrl(next?.recurringUrl || '', 300) || defaults.recurringUrl,
    accountLinkingUrl: sanitizeHttpUrl(next?.accountLinkingUrl || '', 300) || defaults.accountLinkingUrl,
  };
  return getPublicMidtransConfig();
}

export function getMidtransEndpoints(isProduction) {
  return isProduction
    ? {
        snapUrl: 'https://app.midtrans.com/snap/v1/transactions',
        apiBaseUrl: 'https://api.midtrans.com',
      }
    : {
        snapUrl: 'https://app.sandbox.midtrans.com/snap/v1/transactions',
        apiBaseUrl: 'https://api.sandbox.midtrans.com',
      };
}

export function makeMidtransAuthHeader(serverKey) {
  const encoded = Buffer.from(`${cleanEnvValue(serverKey)}:`).toString('base64');
  return `Basic ${encoded}`;
}

export function isMidtransOrderPaid(transactionStatus, fraudStatus) {
  if (transactionStatus === 'settlement') return true;
  if (transactionStatus === 'capture') {
    return !fraudStatus || fraudStatus === 'accept';
  }
  return false;
}

function safeCompareHex(incoming, expected) {
  const normalizedIncoming = String(incoming || '').trim().toLowerCase();
  const normalizedExpected = String(expected || '').trim().toLowerCase();
  if (!normalizedIncoming || normalizedIncoming.length !== normalizedExpected.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(
      Buffer.from(normalizedIncoming, 'utf8'),
      Buffer.from(normalizedExpected, 'utf8'),
    );
  } catch {
    return false;
  }
}

export function verifyMidtransSignature({ orderId, statusCode, grossAmount, signatureKey, serverKey }) {
  if (!orderId || !statusCode || !grossAmount || !signatureKey || !serverKey) {
    return false;
  }
  const expectedHex = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${cleanEnvValue(serverKey)}`)
    .digest('hex');

  return safeCompareHex(signatureKey, expectedHex);
}

export function verifyMidtransAccountLinkingSignature({ accountId, accountStatus, signatureKey, serverKey }) {
  if (!accountId || !accountStatus || !signatureKey || !serverKey) {
    return false;
  }
  const expectedHex = crypto
    .createHash('sha512')
    .update(`${accountId}${accountStatus}${cleanEnvValue(serverKey)}`)
    .digest('hex');

  return safeCompareHex(signatureKey, expectedHex);
}

export async function verifyAdminBearerToken(authHeader) {
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Token autentikasi admin diperlukan.' };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, status: 401, error: 'Token autentikasi tidak valid.' };
  }

  const fbConfig = loadFirebaseConfig();
  if (!fbConfig?.apiKey || !fbConfig?.projectId || !fbConfig?.firestoreDatabaseId) {
    return { ok: false, status: 500, error: 'Konfigurasi Firebase server tidak tersedia.' };
  }

  try {
    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!lookupResp.ok) {
      return { ok: false, status: 401, error: 'Sesi admin tidak valid atau sudah berakhir.' };
    }
    const lookupData = await lookupResp.json();
    const account = lookupData?.users?.[0];
    if (!account?.localId || !account?.emailVerified) {
      return { ok: false, status: 403, error: 'Email akun admin harus terverifikasi.' };
    }

    if (String(account.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      return { ok: true, uid: account.localId, email: account.email };
    }

    const adminMarkerUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbConfig.projectId,
    )}/databases/${encodeURIComponent(
      fbConfig.firestoreDatabaseId,
    )}/documents/admins/${encodeURIComponent(account.localId)}`;
    const markerResp = await fetch(adminMarkerUrl, {
      headers: { Authorization: `Bearer ${idToken}`, Accept: 'application/json' },
    });
    if (markerResp.ok) {
      return { ok: true, uid: account.localId, email: account.email };
    }

    return { ok: false, status: 403, error: 'Akses khusus Super Admin.' };
  } catch {
    return { ok: false, status: 502, error: 'Gagal memverifikasi sesi admin.' };
  }
}

function readFirestoreNumber(field) {
  if (!field || typeof field !== 'object') return 0;
  if (typeof field.integerValue === 'string') return Number(field.integerValue);
  if (typeof field.doubleValue === 'number') return field.doubleValue;
  return 0;
}

export async function fetchAuthoritativeProduct(productId) {
  if (!PRODUCT_ID_PATTERN.test(String(productId || ''))) {
    return { ok: false, status: 400, error: 'ID produk tidak valid.' };
  }

  const fbConfig = loadFirebaseConfig();
  if (!fbConfig?.projectId || !fbConfig?.firestoreDatabaseId) {
    return { ok: false, status: 500, error: 'Konfigurasi database server tidak tersedia.' };
  }

  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    fbConfig.projectId,
  )}/databases/${encodeURIComponent(
    fbConfig.firestoreDatabaseId,
  )}/documents/products/${encodeURIComponent(productId)}`;

  const resp = await fetch(url, { headers: { Accept: 'application/json' } });
  if (resp.status === 404 || resp.status === 403) {
    return { ok: false, status: 404, error: 'Produk tidak ditemukan atau belum berstatus aktif.' };
  }
  if (!resp.ok) {
    return { ok: false, status: 502, error: 'Gagal memverifikasi data produk.' };
  }

  const doc = await resp.json();
  const fields = doc?.fields || {};
  const status = fields.status?.stringValue || '';
  const isFree = Boolean(fields.isFree?.booleanValue);
  const name = (fields.name?.stringValue || 'Produk Digital').slice(0, 50);
  const regularPrice = readFirestoreNumber(fields.regularPrice);
  const salePrice = readFirestoreNumber(fields.salePrice);

  if (status !== 'active') {
    return { ok: false, status: 400, error: 'Produk tidak sedang aktif untuk dijual.' };
  }
  if (isFree) {
    return { ok: false, status: 400, error: 'Produk gratis tidak memerlukan pembayaran Midtrans.' };
  }

  const amount = Math.round(salePrice > 0 ? salePrice : regularPrice);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, status: 400, error: 'Nominal harga produk tidak valid.' };
  }

  return { ok: true, product: { id: productId, name, amount } };
}

function normalizeSnapError(status, rawText, parsed, cfg) {
  const keyIssueMsg = formatMidtransKeyIssueMessage(detectMidtransKeyIssue(cfg));
  if (status === 401) {
    if (keyIssueMsg) return `Autentikasi Midtrans ditolak (401): ${keyIssueMsg}`;
    return `Autentikasi Midtrans ditolak (401): Server Key ${
      cfg.isProduction ? 'Production' : 'Sandbox'
    } tidak valid atau tidak sesuai dengan akun Midtrans Anda.`;
  }

  if (Array.isArray(parsed?.error_messages) && parsed.error_messages.length > 0) {
    return parsed.error_messages.join(' ');
  }
  if (typeof parsed?.message === 'string' && parsed.message.trim()) {
    return parsed.message.trim();
  }
  if (typeof parsed?.error === 'string' && parsed.error.trim()) {
    return `Midtrans error (${status}): ${parsed.error.trim()}`;
  }
  if (typeof parsed?.status_message === 'string' && parsed.status_message.trim()) {
    return parsed.status_message.trim();
  }
  const snippet = String(rawText || '').trim().slice(0, 180);
  return snippet
    ? `Gagal membuat transaksi Midtrans Snap (${status}): ${snippet}`
    : `Gagal membuat transaksi Midtrans Snap (HTTP ${status}).`;
}

export async function createMidtransSnapTransaction(input, siteUrl) {
  const cfg = getMidtransConfig();
  if (!cfg.enabled || !cfg.serverKey || !cfg.clientKey) {
    return {
      ok: false,
      status: 503,
      error: 'Payment gateway Midtrans belum aktif atau Client/Server Key belum dikonfigurasi di Admin > Pengaturan.',
    };
  }

  const keyIssueMsg = formatMidtransKeyIssueMessage(detectMidtransKeyIssue(cfg));
  if (keyIssueMsg) {
    return {
      ok: false,
      status: 400,
      error: keyIssueMsg,
    };
  }

  const orderNumber = String(input?.orderNumber || '').trim();
  if (!ORDER_ID_PATTERN.test(orderNumber)) {
    return { ok: false, status: 400, error: 'Nomor pesanan tidak valid.' };
  }

  const productCheck = await fetchAuthoritativeProduct(input?.productId);
  if (!productCheck.ok) {
    return productCheck;
  }

  const { product } = productCheck;
  const customerName = String(input?.customerName || 'Pelanggan').trim().slice(0, 80);
  const customerEmail = String(input?.customerEmail || '').trim().slice(0, 120);
  const customerPhone = String(input?.customerPhone || '').trim().slice(0, 30);
  const cleanSiteUrl = sanitizeHttpUrl(cfg.appUrl || siteUrl || 'https://sapatech.cloud', 160) || 'https://sapatech.cloud';
  const finishRedirectUrl = sanitizeHttpUrl(cfg.finishUrl, 300) || `${cleanSiteUrl}/payment/finish`;

  const payload = {
    transaction_details: {
      order_id: orderNumber,
      gross_amount: product.amount,
    },
    item_details: [
      {
        id: product.id.slice(0, 50),
        price: product.amount,
        quantity: 1,
        name: product.name,
      },
    ],
    customer_details: {
      first_name: customerName,
      email: customerEmail,
      ...(customerPhone ? { phone: customerPhone } : {}),
    },
    callbacks: {
      finish: finishRedirectUrl,
    },
  };

  const { snapUrl } = getMidtransEndpoints(cfg.isProduction);
  let response;
  try {
    response = await fetch(snapUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: makeMidtransAuthHeader(cfg.serverKey),
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: `Tidak dapat menghubungi server Midtrans (${err instanceof Error ? err.message : 'network error'}).`,
    };
  }

  const rawText = await response.text().catch(() => '');
  let result = {};
  try {
    result = rawText ? JSON.parse(rawText) : {};
  } catch {
    result = {};
  }

  if (!response.ok || !result?.token) {
    return {
      ok: false,
      status: response.status >= 400 && response.status < 500 ? 400 : 502,
      error: normalizeSnapError(response.status, rawText, result, cfg),
    };
  }

  return {
    ok: true,
    data: {
      token: result.token,
      redirectUrl: result.redirect_url || '',
      orderNumber,
      amount: product.amount,
      isProduction: cfg.isProduction,
      finishUrl: finishRedirectUrl,
    },
  };
}

export async function fetchMidtransStatus(orderId) {
  const cfg = getMidtransConfig();
  if (!cfg.serverKey) {
    return {
      ok: false,
      status: 503,
      error: 'Server Key Midtrans belum dikonfigurasi.',
    };
  }

  const cleanOrderId = String(orderId || '').trim();
  if (!ORDER_ID_PATTERN.test(cleanOrderId)) {
    return { ok: false, status: 400, error: 'Format orderId tidak valid.' };
  }

  const { apiBaseUrl } = getMidtransEndpoints(cfg.isProduction);
  let resp;
  try {
    resp = await fetch(`${apiBaseUrl}/v2/${encodeURIComponent(cleanOrderId)}/status`, {
      headers: {
        Accept: 'application/json',
        Authorization: makeMidtransAuthHeader(cfg.serverKey),
      },
    });
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: `Tidak dapat menghubungi server Midtrans (${err instanceof Error ? err.message : 'network error'}).`,
    };
  }

  const result = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401) {
      return {
        ok: false,
        status: 400,
        error: `Autentikasi Midtrans ditolak (401): Server Key ${
          cfg.isProduction ? 'Production' : 'Sandbox'
        } tidak valid atau sudah tidak aktif.`,
      };
    }
    return {
      ok: false,
      status: resp.status === 404 ? 404 : 502,
      error: result?.status_message || result?.error || 'Status transaksi Midtrans belum ditemukan.',
    };
  }

  const transactionStatus = String(result?.transaction_status || 'pending');
  const fraudStatus = String(result?.fraud_status || '');
  return {
    ok: true,
    data: {
      orderId: result?.order_id || cleanOrderId,
      transactionStatus,
      fraudStatus,
      paymentType: String(result?.payment_type || ''),
      grossAmount: Number(result?.gross_amount || 0),
      transactionTime: String(result?.transaction_time || ''),
      isPaid: isMidtransOrderPaid(transactionStatus, fraudStatus),
    },
  };
}

export async function fetchMidtransStatusesBatch(orderIds) {
  const cfg = getMidtransConfig();
  if (!cfg.serverKey) {
    return {
      ok: false,
      status: 503,
      error: 'Server Key Midtrans belum dikonfigurasi.',
    };
  }

  const rawList = Array.isArray(orderIds) ? orderIds : [];
  const uniqueIds = Array.from(
    new Set(
      rawList
        .map((id) => String(id || '').trim())
        .filter((id) => ORDER_ID_PATTERN.test(id)),
    ),
  ).slice(0, 50);

  const results = {};
  const concurrency = 5;

  for (let i = 0; i < uniqueIds.length; i += concurrency) {
    const chunk = uniqueIds.slice(i, i + concurrency);
    const settled = await Promise.all(
      chunk.map(async (orderId) => {
        const res = await fetchMidtransStatus(orderId);
        return { orderId, res };
      }),
    );

    for (const { orderId, res } of settled) {
      if (res.ok && res.data) {
        results[orderId] = {
          found: true,
          ...res.data,
        };
      } else if (res.status === 404) {
        results[orderId] = {
          found: false,
          isPaid: false,
          transactionStatus: 'not_found',
        };
      } else {
        results[orderId] = {
          found: false,
          isPaid: false,
          error: res.error || 'Gagal memeriksa status Midtrans.',
        };
      }
    }
  }

  return { ok: true, results };
}

