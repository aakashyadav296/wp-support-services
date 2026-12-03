/* PayPal REST client (Node 18+ global fetch, zero dependencies).
   Used by the Orders API endpoints and the webhook signature verifier.
   Config comes from env by default; every function throws on non-2xx so the
   caller can fail closed (no DB mutation) on verification errors. */
'use strict';

const DEFAULT_LIVE = 'https://api-m.paypal.com';
const DEFAULT_SANDBOX = 'https://api-m.sandbox.paypal.com';

function createRest(config) {
  const cfg = config || {};
  const env = cfg.environment === 'production' ? 'production' : 'sandbox';
  const base = String(cfg.apiBase || (env === 'production' ? DEFAULT_LIVE : DEFAULT_SANDBOX)).replace(/\/+$/, '');
  const clientId = cfg.clientId || process.env.PAYPAL_CLIENT_ID || '';
  const clientSecret = cfg.clientSecret || process.env.PAYPAL_CLIENT_SECRET || '';
  const timeoutMs = cfg.timeoutMs || 12000;

  let tokenCache = { value: null, expiresAt: 0 };

  if (!clientId || !clientSecret) {
    throw new Error('paypal rest: missing clientId/clientSecret (set PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET)');
  }

  async function request(path, options) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), options && options.timeoutMs || timeoutMs);
    try {
      const res = await fetch(base + path, Object.assign({ signal: ctl.signal }, options || {}));
      const text = await res.text();
      let json = null;
      try { json = text ? JSON.parse(text) : null; } catch (_e) { json = { raw: text }; }
      if (!res.ok) {
        const err = new Error('paypal HTTP ' + res.status + ' ' + path + ': ' + (json && (json.message || json.error_description || json.name) || text).slice(0, 300));
        err.status = res.status; err.body = json;
        throw err;
      }
      return json;
    } finally { clearTimeout(timer); }
  }

  async function getAccessToken(force) {
    const now = Date.now();
    if (!force && tokenCache.value && tokenCache.expiresAt > now + 60000) return tokenCache.value;
    const basic = Buffer.from(clientId + ':' + clientSecret).toString('base64');
    const json = await request('/v1/oauth2/token', {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + basic,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });
    tokenCache = {
      value: json.access_token,
      expiresAt: now + (Number(json.expires_in) || 300) * 1000
    };
    return tokenCache.value;
  }

  async function authHeaders(force) {
    const token = await getAccessToken(force);
    return { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' };
  }

  /* Orders v2 ------------------------------------------------------------- */
  async function createOrder(opts) {
    const o = opts || {};
    const value = String(o.amount);
    if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new Error('invalid amount: ' + o.amount);
    const unit = {
      amount: { currency_code: o.currency || 'USD', value: value },
      description: (o.description || 'The People Meet — service').slice(0, 127)
    };
    if (o.customId) unit.custom_id = String(o.customId).slice(0, 255);
    if (o.referenceId) unit.reference_id = String(o.referenceId).slice(0, 255);
    const payload = {
      intent: 'CAPTURE',
      purchase_units: [unit],
      application_context: {
        brand_name: 'The People Meet',
        landing_page: 'LOGIN',
        user_action: 'PAY_NOW',
        shipping_preference: 'NO_SHIPPING'
      }
    };
    if (o.returnUrl) payload.application_context.return_url = String(o.returnUrl);
    if (o.cancelUrl) payload.application_context.cancel_url = String(o.cancelUrl);
    const json = await request('/v2/checkout/orders', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload)
    });
    return json; /* { id, status, links, ... } */
  }

  async function getOrder(orderId) {
    return request('/v2/checkout/orders/' + encodeURIComponent(orderId), {
      method: 'GET',
      headers: await authHeaders()
    });
  }

  async function captureOrder(orderId) {
    return request('/v2/checkout/orders/' + encodeURIComponent(orderId) + '/capture', {
      method: 'POST',
      headers: await authHeaders(),
      body: '{}'
    });
  }

  /* Pull the fields we care about out of an order or capture response. */
  function extractCapture(json, orderId) {
    const out = { orderId: orderId, status: json && json.status || '', transactionId: '', amount: '', currency: 'USD', customId: '', payerEmail: '', raw: json };
    try {
      const unit = json && json.purchase_units && json.purchase_units[0];
      if (unit) {
        if (unit.custom_id) out.customId = String(unit.custom_id);
        const cap = unit.payments && unit.payments.captures && unit.payments.captures[0];
        if (cap) {
          out.transactionId = cap.id || '';
          out.status = cap.status || out.status;
          if (cap.amount) { out.amount = String(cap.amount.value || ''); out.currency = cap.amount.currency_code || 'USD'; }
        }
      }
      if (json && json.payer && json.payer.email_address) out.payerEmail = String(json.payer.email_address);
    } catch (_e) { /* extraction is defensive; webhook re-reads via API when needed */ }
    return out;
  }

  /* Subscriptions --------------------------------------------------------- */
  async function createSubscription(opts) {
    const o = opts || {};
    if (!o.planId) throw new Error('planId required (set PAYPAL_PLAN_ID_CARE_99 or pass plan_id)');
    const payload = {
      plan_id: String(o.planId),
      application_context: { brand_name: 'The People Meet', shipping_preference: 'NO_SHIPPING' }
    };
    if (o.customId) payload.custom_id = String(o.customId).slice(0, 255);
    if (o.returnUrl) payload.application_context.return_url = String(o.returnUrl);
    if (o.cancelUrl) payload.application_context.cancel_url = String(o.cancelUrl);
    return request('/v1/billing/subscriptions', {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(payload)
    });
  }

  async function getSubscription(subscriptionId) {
    return request('/v1/billing/subscriptions/' + encodeURIComponent(subscriptionId), {
      method: 'GET',
      headers: await authHeaders()
    });
  }

  /* Webhook verification — call BEFORE any DB mutation, always. ----------- */
  async function verifyWebhookSignature(opts) {
    const o = opts || {};
    const headers = o.headers || {};
    const get = function (name) {
      const lower = name.toLowerCase();
      for (const k of Object.keys(headers)) if (k.toLowerCase() === lower) return headers[k];
      return '';
    };
    const webhookId = o.webhookId || '';
    const eventBody = o.eventBody;
    if (!webhookId) throw new Error('verifyWebhookSignature: webhookId required');
    if (typeof eventBody !== 'string' || !eventBody) throw new Error('verifyWebhookSignature: raw event body string required');
    const transmission = {
      transmission_id: get('paypal-transmission-id'),
      transmission_time: get('paypal-transmission-time'),
      transmission_sig: get('paypal-transmission-sig'),
      cert_url: get('paypal-cert-url'),
      auth_algo: get('paypal-auth-algo')
    };
    for (const key of Object.keys(transmission)) {
      if (!transmission[key]) throw new Error('verifyWebhookSignature: missing paypal header ' + key);
    }
    const json = await request('/v1/notifications/verify-webhook-signature', {
      method: 'POST',
      headers: await authHeaders(true),
      body: JSON.stringify({
        webhook_id: webhookId,
        transmission_id: transmission.transmission_id,
        transmission_time: transmission.transmission_time,
        transmission_sig: transmission.transmission_sig,
        cert_url: transmission.cert_url,
        auth_algo: transmission.auth_algo,
        event_body: eventBody
      })
    });
    return String(json.verification_status || '').toUpperCase(); /* SUCCESS | FAILURE */
  }

  return {
    baseUrl: base,
    environment: env,
    getAccessToken,
    createOrder,
    getOrder,
    captureOrder,
    createSubscription,
    getSubscription,
    verifyWebhookSignature,
    extractCapture
  };
}

module.exports = { createRest, DEFAULT_LIVE, DEFAULT_SANDBOX };