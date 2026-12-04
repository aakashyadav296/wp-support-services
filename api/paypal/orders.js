/* PayPal checkout endpoints (Orders v2 + Subscriptions) — POST /api/paypal/*
   POST /orders                  create an order carrying the pre-payment
                                 intake metadata in purchase_units[0].custom_id
   POST /orders/:orderId/capture capture and open the paid ticket immediately
                                 (idempotent with the webhook on transaction_id)
   POST /subscriptions           create the $99/yr Care subscription
   Framework-agnostic: the router is an express-compatible middleware. */
'use strict';

const { Router } = require('./router');
const { createRest } = require('./rest');
const { recordPaidCapture } = require('./tickets');
const { telegramText } = require('./tickets');

function validateEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '')); }

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) { req.destroy(); reject(new Error('body too large')); } });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(new Error('invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

function createOrdersRouter(opts) {
  const o = opts || {};
  const rest = o.rest || createRest({
    clientId: o.clientId, clientSecret: o.clientSecret,
    environment: o.environment, apiBase: o.apiBase
  });
  const store = o.store;
  const alerts = o.alerts || { fire: async () => ({}) };
  const router = Router();

  /* ------------------------------------------------------------ POST /orders */
  router.post('/orders', async (req, res) => {
    try {
      const body = await readBody(req);
      const tier = String(body.tier || 'emergency_49');
      const amount = String(body.amount || '');
      if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
        return send(res, 400, { error: 'invalid amount', detail: 'amount must be a positive number with up to 2 decimals' });
      }
      const money = Number(amount);
      if (!(money > 0) || money > 100000) {
        return send(res, 400, { error: 'invalid amount', detail: 'amount out of allowed range (0, 100000)' });
      }
      const meta = body.meta || {};
      const customId = body.custom_id || JSON.stringify({
        v: 1, source: 'tpm-web', tier_key: tier,
        client_email: meta.client_email || '', wp_site_url: meta.wp_site_url || '',
        service_tier: meta.service_tier || tier, issue_summary: meta.issue_summary || '',
        created_at: new Date().toISOString()
      });
      if (meta.client_email && !validateEmail(meta.client_email)) {
        return send(res, 400, { error: 'invalid email' });
      }
      /* Click attribution is persisted server-side keyed by orderId because
         custom_id's 255-char PayPal limit cannot hold a ~90-char gclid plus the
         intake JSON. The webhook path (no client state) reads it back here. */
      const attribution = (body.meta && body.meta.attribution) || {};
      const attributionRec = {
        click_id: String(attribution.click_id || '').slice(0, 200),
        gclid: String(attribution.gclid || '').slice(0, 200),
        gbraid: String(attribution.gbraid || '').slice(0, 200),
        wbraid: String(attribution.wbraid || '').slice(0, 200),
        landing_url: String(attribution.landing_url || '').slice(0, 500),
        utm_source: String(attribution.utm_source || '').slice(0, 200),
        utm_medium: String(attribution.utm_medium || '').slice(0, 200),
        utm_campaign: String(attribution.utm_campaign || '').slice(0, 200),
        utm_term: String(attribution.utm_term || '').slice(0, 200),
        utm_content: String(attribution.utm_content || '').slice(0, 200),
        tier_key: tier
      };
      if (String(customId).length > 255) {
        return send(res, 400, { error: 'custom_id too long', detail: 'must be <= 255 characters' });
      }

      const order = await rest.createOrder({
        amount: amount,
        currency: body.currency || 'USD',
        customId: customId,
        description: body.description || ('RelyStack — ' + tier),
        returnUrl: body.return_url,
        cancelUrl: body.cancel_url
      });
      if (store && typeof store.saveOrderAttribution === 'function') {
        try { await store.saveOrderAttribution(order.id, attributionRec); }
        catch (_e) { /* attribution is never a checkout blocker */ }
      }
      return send(res, 201, { orderId: order.id, status: order.status, tier: tier, amount: amount, currency: body.currency || 'USD' });
    } catch (e) {
      return send(res, e.status || 500, { error: e.message || 'order create failed' });
    }
  });

  /* ------------------------------------------- POST /orders/:orderId/capture */
  router.post('/orders/:orderId/capture', async (req, res) => {
    try {
      const orderId = req.params.orderId;
      const captured = await rest.captureOrder(orderId);
      const info = rest.extractCapture(captured, orderId);
      let attribution = null;
      if (store && typeof store.getOrderAttribution === 'function') {
        try { attribution = await store.getOrderAttribution(orderId); }
        catch (_e) { /* attribution lookup never blocks the ticket */ }
      }
      if (String(info.status).toUpperCase() !== 'COMPLETED') {
        return send(res, 202, { orderId: orderId, status: info.status || captured.status, note: 'capture pending — the webhook finalizes the ticket' });
      }
      const result = await recordPaidCapture({
        store: store,
        alerts: alerts,
        transactionId: info.transactionId,
        amount: info.amount,
        currency: info.currency,
        customId: info.customId,
        payerEmail: info.payerEmail,
        attribution: attribution,
        slaMinutes: o.slaMinutes || 30
      });
      return send(res, 200, {
        orderId: orderId,
        status: 'COMPLETED',
        transaction_id: info.transactionId,
        ticket_id: result.ticket.id,
        ticket_status: result.ticket.status,
        sla_due_at: result.ticket.sla_due_at,
        duplicate: Boolean(result.duplicate),
        redirect: '/portal/client?ticket_id=' + encodeURIComponent(result.ticket.id) + '&payment=success'
      });
    } catch (e) {
      if (e.code === 'NO_EMAIL') return send(res, 422, { error: 'capture completed but no client_email on the order' });
      return send(res, e.status || 500, { error: e.message || 'capture failed' });
    }
  });

  /* ------------------------------------------------------ POST /subscriptions */
  router.post('/subscriptions', async (req, res) => {
    try {
      const body = await readBody(req);
      const planId = body.plan_id || o.planIdCare || process.env.PAYPAL_PLAN_ID_CARE_99 || '';
      if (!planId) return send(res, 400, { error: 'plan_id required', detail: 'set PAYPAL_PLAN_ID_CARE_99 (the $99/yr Care billing plan)' });
      const meta = body.meta || {};
      if (meta.client_email && !validateEmail(meta.client_email)) return send(res, 400, { error: 'invalid email' });
      const customId = body.custom_id || JSON.stringify({
        v: 1, source: 'tpm-web', tier_key: body.tier || 'care_99',
        client_email: meta.client_email || '', wp_site_url: meta.wp_site_url || '',
        service_tier: meta.service_tier || 'WordPress Care — $99/year',
        issue_summary: meta.issue_summary || '', created_at: new Date().toISOString()
      });
      const sub = await rest.createSubscription({
        planId: planId,
        customId: customId,
        returnUrl: body.return_url,
        cancelUrl: body.cancel_url
      });
      return send(res, 201, { subscriptionId: sub.id, status: sub.status, plan_id: planId });
    } catch (e) {
      return send(res, e.status || 500, { error: e.message || 'subscription create failed' });
    }
  });

  return router;
}

module.exports = { createOrdersRouter };