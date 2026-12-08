/* Coinbase Commerce API v1 client — minimal surface for RelyStack checkout.
   Docs: https://commerce.coinbase.com/docs/api/ */
'use strict';

const CRYPTO_REGEX = /^[A-Z]{2,10}$/; /* e.g. USD, USDC, ETH, BTC */

function createRest(opts) {
  const o = opts || {};
  const apiKey = o.apiKey || process.env.COINBASE_COMMERCE_API_KEY || '';
  const apiVersion = o.apiVersion || '2018-03-22';
  const baseUrl = o.baseUrl || 'https://api.commerce.coinbase.com';

  if (!apiKey) {
    /* Fail on first real request, not at construction — allows unconfigured deploys to start. */
    return {
      createCharge: async () => { throw new Error('COINBASE_COMMERCE_API_KEY not configured'); },
      getCharge: async () => { throw new Error('COINBASE_COMMERCE_API_KEY not configured'); },
      verifyWebhookSignature: () => false,
    };
  }

  async function request(path, options = {}) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = options.timeout || 10000;
    const timer = controller ? setTimeout(() => controller.abort(), timeout) : null;
    try {
      const res = await fetch(baseUrl + path, {
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-CC-Api-Key': apiKey,
          'X-CC-Version': apiVersion,
          ...(options.headers || {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller ? controller.signal : undefined
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (_e) { data = text; }
      if (!res.ok) {
        const err = new Error(data?.error?.message || 'Coinbase Commerce API error: ' + res.status);
        err.status = res.status;
        err.body = data;
        throw err;
      }
      return data?.data ?? data;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* Create a charge (one-time payment). Returns { id, code, hosted_url, ... } */
  async function createCharge({ amount, currency, name, description, pricing_type = 'fixed_price', metadata = {}, redirect_url, cancel_url }) {
    if (!amount || !currency || !name) throw new Error('amount, currency, name required');
    if (!CRYPTO_REGEX.test(currency.toUpperCase())) throw new Error('invalid currency code');
    const body = {
      name: String(name).slice(0, 100),
      description: String(description || '').slice(0, 2000),
      pricing_type,
      local_price: { amount: String(amount), currency: currency.toUpperCase() },
      metadata: Object.assign({}, metadata, { source: 'tpm-web', created_at: new Date().toISOString() }),
      redirect_url: redirect_url || '',
      cancel_url: cancel_url || ''
    };
    return request('/charges', { method: 'POST', body });
  }

  /* Retrieve a charge by ID or code. */
  async function getCharge(idOrCode) {
    if (!idOrCode) throw new Error('charge id/code required');
    return request('/charges/' + encodeURIComponent(idOrCode));
  }

  /* Verify webhook signature using the webhook secret.
     Returns 'SUCCESS' | 'INVALID_SIGNATURE' | 'MISSING_SECRET'. */
  function verifyWebhookSignature({ webhookSecret, headers, rawBody }) {
    if (!webhookSecret) return 'MISSING_SECRET';
    const signature = headers['x-cc-webhook-signature'] || headers['X-CC-Webhook-Signature'] || '';
    if (!signature) return 'INVALID_SIGNATURE';
    try {
      const crypto = require('crypto');
      const hmac = crypto.createHmac('sha256', webhookSecret);
      hmac.update(rawBody, 'utf8');
      const expected = hmac.digest('hex');
      /* Timing-safe compare */
      if (signature.length !== expected.length) return 'INVALID_SIGNATURE';
      let result = 0;
      for (let i = 0; i < signature.length; i++) result |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
      return result === 0 ? 'SUCCESS' : 'INVALID_SIGNATURE';
    } catch (_e) {
      return 'INVALID_SIGNATURE';
    }
  }

  return { createCharge, getCharge, verifyWebhookSignature };
}

module.exports = { createRest };