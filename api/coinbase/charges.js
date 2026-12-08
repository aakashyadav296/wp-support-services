/* Coinbase Commerce checkout endpoints — POST /api/coinbase/*
   POST /charges                 create a charge carrying pre-payment metadata
   POST /charges/:chargeId/...   webhook endpoint handles charge:confirmed, charge:failed
   Framework-agnostic: router is express-compatible middleware. */
'use strict';

const { Router } = require('./router');
const { createRest } = require('./rest');
const { recordPaidCapture, parseCustomId, normaliseAttribution, CLICK_FIELDS } = require('../paypal/tickets');
const { createAlerts } = require('../paypal/alerts');
const { createJsonlStore } = require('../paypal/store');

const HANDLED_EVENTS = {
  'charge:confirmed': true,
  'charge:failed': true,
  'charge:delayed': true,
  'charge:resolved': true
};

function send(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    if (req.rawBody && Buffer.isBuffer(req.rawBody)) return resolve(req.rawBody.toString('utf8'));
    if (typeof req.body === 'string') return resolve(req.body);
    if (req.body && typeof req.body === 'object') return resolve(JSON.stringify(req.body));
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 2e6) { req.destroy(); reject(new Error('body too large')); } });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function createChargesRouter(opts) {
  const o = opts || {};
  const config = o.config || {};
  const webhookSecret = config.webhookSecret || process.env.COINBASE_COMMERCE_WEBHOOK_SECRET || '';
  const rest = o.rest || createRest({
    apiKey: config.apiKey || process.env.COINBASE_COMMERCE_API_KEY,
    apiVersion: config.apiVersion,
    baseUrl: config.baseUrl
  });
  const store = o.store || createJsonlStore(o.dataDir);
  const alerts = o.alerts || createAlerts();
  const slaMinutes = o.slaMinutes || 30;
  const router = Router();

  /* ------------------------------------------------------------ POST /charges */
  router.post('/charges', async (req, res) => {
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
      const currency = (body.currency || 'USD').toUpperCase();

      /* Build metadata — Coinbase allows up to 200 keys, 500 chars each. */
      const metadata = {
        v: '1',
        source: 'tpm-web',
        tier_key: tier,
        client_email: meta.client_email || '',
        wp_site_url: meta.wp_site_url || '',
        service_tier: meta.service_tier || tier,
        issue_summary: meta.issue_summary || '',
        created_at: new Date().toISOString()
      };

      const charge = await rest.createCharge({
        amount: amount,
        currency: currency,
        name: body.description || ('RelyStack — ' + tier),
        description: body.description || ('RelyStack ' + tier + ' payment'),
        pricing_type: 'fixed_price',
        metadata: metadata,
        redirect_url: body.return_url,
        cancel_url: body.cancel_url
      });

      /* Persist attribution server-side keyed by charge ID (like PayPal orders). */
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
      if (store && typeof store.saveOrderAttribution === 'function') {
        try { await store.saveOrderAttribution(charge.id, attributionRec); }
        catch (_e) { /* attribution never blocks checkout */ }
      }

      return send(res, 201, {
        chargeId: charge.id,
        chargeCode: charge.code,
        hostedUrl: charge.hosted_url,
        status: charge.timeline?.[0]?.status || 'new',
        tier: tier,
        amount: amount,
        currency: currency
      });
    } catch (e) {
      return send(res, e.status || 500, { error: e.message || 'charge create failed' });
    }
  });

  /* ------------------------------------------------------------ POST /webhook */
  router.post('/webhook', async (req, res) => {
    let event = null, raw = '';
    try {
      if (!webhookSecret) {
        console.error('[coinbase-webhook] COINBASE_COMMERCE_WEBHOOK_SECRET not configured — refusing to mutate');
        return send(res, 500, { error: 'webhook not configured' });
      }

      raw = await readRawBody(req);
      if (!raw) return send(res, 400, { error: 'empty body' });

      /* 1. SIGNATURE VERIFICATION — before parsing, before any DB work */
      let verification;
      try {
        verification = rest.verifyWebhookSignature({
          webhookSecret: webhookSecret,
          headers: req.headers || {},
          eventBody: raw
        });
      } catch (e) {
        console.error('[coinbase-webhook] verify failed:', e.message);
        return send(res, 400, { error: 'signature verification failed', detail: e.message });
      }
      if (verification !== 'SUCCESS') {
        console.error('[coinbase-webhook] verification_status=' + verification + ' — no DB mutation');
        await store.logAlert({
          type: 'webhook_signature_rejected', severity: 'high',
          detail: 'verification_status=' + verification, created_at: new Date().toISOString()
        }).catch(() => {});
        return send(res, 400, { error: 'signature verification failed' });
      }

      /* 2. parse (body is authentic now) */
      try { event = JSON.parse(raw); } catch (_e) { return send(res, 400, { error: 'invalid JSON' }); }
      const eventId = String(event.id || '');
      const eventType = String(event.type || '');
      if (!eventId) return send(res, 400, { error: 'missing event id' });

      /* 3. idempotency on event.id */
      const seen = await store.findTicketByEvent(eventId);
      if (seen) return send(res, 200, { ok: true, duplicate: true, ticket_id: seen.id });

      /* 4. route by event type */
      if (!HANDLED_EVENTS[eventType]) {
        await store.logAlert({
          type: 'webhook_unhandled_event', event_id: eventId, event_type: eventType,
          severity: 'info', created_at: new Date().toISOString()
        }).catch(() => {});
        return send(res, 200, { ok: true, ignored: eventType });
      }

      const data = event.data || {};
      const chargeId = data.id || data.code || '';
      if (!chargeId) return send(res, 400, { error: 'event data missing charge id' });

      /* Only process confirmed payments */
      if (eventType !== 'charge:confirmed' && eventType !== 'charge:resolved') {
        await store.logAlert({
          type: 'coinbase_charge_not_paid', event_id: eventId, charge_id: chargeId,
          event_type: eventType, severity: 'info', created_at: new Date().toISOString()
        }).catch(() => {});
        return send(res, 200, { ok: true, status: eventType });
      }

      /* 5. Retrieve charge details for metadata and payment info */
      let charge = null;
      try { charge = await rest.getCharge(chargeId); } catch (e) {
        console.error('[coinbase-webhook] charge lookup failed:', e.message);
        return send(res, 500, { error: 'charge lookup failed' });
      }

      const metadata = charge.metadata || {};
      const timeline = charge.timeline || [];
      const confirmedEvent = timeline.find(t => t.status === 'CONFIRMED' || t.status === 'RESOLVED') || timeline[0] || {};

      /* Extract payment amounts from timeline */
      const payments = confirmedEvent.payments || [];
      let totalAmount = '0', totalCurrency = 'USD';
      if (payments.length) {
        totalAmount = payments[0].value?.local?.amount || charge.pricing?.local?.amount || '0';
        totalCurrency = payments[0].value?.local?.currency || charge.pricing?.local?.currency || 'USD';
      } else {
        totalAmount = charge.pricing?.local?.amount || '0';
        totalCurrency = charge.pricing?.local?.currency || 'USD';
      }

      /* 6. Attribution lookup (same pattern as PayPal) */
      let attribution = null;
      if (store && typeof store.getOrderAttribution === 'function') {
        try { attribution = await store.getOrderAttribution(chargeId); }
        catch (e) { console.error('[coinbase-webhook] attribution lookup failed:', e.message); }
      }

      /* 7. Ticket pipeline: client_db upsert + OPEN_PAID ticket + alerts */
      const customId = JSON.stringify(metadata);
      const result = await recordPaidCapture({
        store: store,
        alerts: alerts,
        eventId: eventId,
        transactionId: chargeId,
        amount: totalAmount,
        currency: totalCurrency,
        customId: customId,
        payerEmail: metadata.client_email || '',
        attribution: attribution,
        slaMinutes: slaMinutes
      });

      const t = result.ticket;
      console.log('[coinbase-webhook] ' + eventType + ' -> ticket ' + t.id + ' (' + (result.duplicate ? 'duplicate' : 'new') + ')');

      return send(res, 200, {
        ok: true,
        event_type: eventType,
        ticket_id: t.id,
        ticket_status: t.status,
        sla_minutes: t.sla_minutes,
        sla_due_at: t.sla_due_at,
        duplicate: Boolean(result.duplicate),
        redirect: '/portal/client?ticket_id=' + encodeURIComponent(t.id) + '&payment=success'
      });
    } catch (e) {
      console.error('[coinbase-webhook] handler error:', e);
      await store.logAlert({
        type: 'webhook_error', severity: 'high',
        detail: String(e && e.message || e).slice(0, 500),
        event_id: event && event.id ? String(event.id) : null,
        created_at: new Date().toISOString()
      }).catch(() => {});
      if (e.code === 'NO_EMAIL') {
        return send(res, 422, { error: 'capture without client_email', detail: 'payment received; manual ticket creation required' });
      }
      return send(res, 500, { error: 'internal error' });
    }
  });

  return router;
}

/* Helper to read JSON body (for /charges POST) */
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

module.exports = { createChargesRouter };