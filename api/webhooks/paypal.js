/* PayPal webhook — POST /api/webhooks/paypal
   Handles PAYMENT.CAPTURE.COMPLETED + BILLING.SUBSCRIPTION.ACTIVATED.

   HARD RULE: the signature is verified against PayPal
   /v1/notifications/verify-webhook-signature BEFORE any DB mutation.
   No signature -> 400, nothing written. Idempotent on event.id and
   transaction_id. On success: upsert client (client_db), insert ticket
   OPEN_PAID + 30-min SLA + transaction_id + amount, alert to admin_db +
   Telegram/webhook, respond with the portal redirect.

   Mount with express:  app.use(express.raw({ type: 'application/json' }));
                         app.use('/api/webhooks/paypal', require('./api/webhooks/paypal')(opts));
   Standalone smoke run: node api/webhooks/paypal.js  (demo store, port 8791) */
'use strict';

const { Router } = require('../paypal/router');
const { createRest } = require('../paypal/rest');
const { recordPaidCapture } = require('../paypal/tickets');
const { createAlerts } = require('../paypal/alerts');
const { createJsonlStore } = require('../paypal/store');

const HANDLED = {
  'PAYMENT.CAPTURE.COMPLETED': true,
  'BILLING.SUBSCRIPTION.ACTIVATED': true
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
    if (req.body && typeof req.body === 'object') return resolve(JSON.stringify(req.body)); /* express.json() fallback */
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 2e6) { req.destroy(); reject(new Error('body too large')); } });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

function createWebhookRouter(opts) {
  const o = opts || {};
  const config = o.config || {};
  const webhookId = config.webhookId || process.env.PAYPAL_WEBHOOK_ID || '';
  /* Rest client is built lazily: an unconfigured deployment must fail with 500
     on the request (nothing mutated), not at construction time. */
  let rest = o.rest || null;
  function getRest() {
    if (rest) return rest;
    rest = createRest({
      clientId: config.clientId || process.env.PAYPAL_CLIENT_ID,
      clientSecret: config.clientSecret || process.env.PAYPAL_CLIENT_SECRET,
      environment: config.environment || process.env.PAYPAL_ENVIRONMENT,
      apiBase: config.apiBase || process.env.PAYPAL_API_BASE
    });
    return rest;
  }
  const store = o.store || createJsonlStore(o.dataDir);
  const alerts = o.alerts || createAlerts();
  const router = Router();

  router.post('/', async (req, res) => {
    let event = null, raw = '';
    try {
      /* 0. sanity: config present (fail closed) */
      if (!webhookId) {
        console.error('[paypal-webhook] PAYPAL_WEBHOOK_ID not configured — refusing to mutate');
        return send(res, 500, { error: 'webhook not configured' });
      }

      raw = await readRawBody(req);
      if (!raw) return send(res, 400, { error: 'empty body' });

      /* 1. SIGNATURE VERIFICATION — before parsing, before any DB work */
      let verification, restClient;
      try { restClient = getRest(); }
      catch (e) {
        console.error('[paypal-webhook] paypal credentials not configured:', e.message);
        return send(res, 500, { error: 'webhook not configured' });
      }
      try {
        verification = await restClient.verifyWebhookSignature({
          webhookId: webhookId,
          headers: req.headers || {},
          eventBody: raw
        });
      } catch (e) {
        console.error('[paypal-webhook] verify failed:', e.message);
        return send(res, 400, { error: 'signature verification failed', detail: e.message });
      }
      if (verification !== 'SUCCESS') {
        console.error('[paypal-webhook] verification_status=' + verification + ' — no DB mutation');
        await store.logAlert({
          type: 'webhook_signature_rejected', severity: 'high',
          detail: 'verification_status=' + verification, created_at: new Date().toISOString()
        }).catch(() => {});
        return send(res, 400, { error: 'signature verification failed' });
      }

      /* 2. parse (body is authentic now) */
      try { event = JSON.parse(raw); } catch (_e) { return send(res, 400, { error: 'invalid JSON' }); }
      const eventId = String(event.id || '');
      const eventType = String(event.event_type || '');
      if (!eventId) return send(res, 400, { error: 'missing event id' });

      /* 3. idempotency on event.id */
      const seen = await store.findTicketByEvent(eventId);
      if (seen) return send(res, 200, { ok: true, duplicate: true, ticket_id: seen.id });

      /* 4. route by event type */
      if (!HANDLED[eventType]) {
        await store.logAlert({
          type: 'webhook_unhandled_event', event_id: eventId, event_type: eventType,
          severity: 'info', created_at: new Date().toISOString()
        }).catch(() => {});
        return send(res, 200, { ok: true, ignored: eventType });
      }

      const resource = event.resource || {};
      let fields = null;

      if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
        fields = {
          orderId: String((resource.supplementary_data && resource.supplementary_data.related_ids &&
                           resource.supplementary_data.related_ids.order_id) || ''),
          transactionId: String(resource.id || ''),
          amount: String((resource.amount && resource.amount.value) || ''),
          currency: String((resource.amount && resource.amount.currency_code) || 'USD'),
          customId: String(resource.custom_id || ''),
          payerEmail: String((resource.payer && resource.payer.email_address) || '')
        };
        /* custom_id lives on the order, not the capture — fetch it when absent */
        if (!fields.customId) {
          const orderId = resource && resource.supplementary_data && resource.supplementary_data.related_ids
            ? resource.supplementary_data.related_ids.order_id : '';
          if (orderId) {
            try {
              const order = await restClient.getOrder(orderId);
              const unit = order && order.purchase_units && order.purchase_units[0];
              if (unit && unit.custom_id) fields.customId = String(unit.custom_id);
            } catch (e) { console.error('[paypal-webhook] order lookup failed:', e.message); }
          }
        }
      }

      if (eventType === 'BILLING.SUBSCRIPTION.ACTIVATED') {
        fields = {
          transactionId: '',
          subscriptionId: String(resource.id || ''),
          amount: String((resource.billing_info && resource.billing_info.last_payment && resource.billing_info.last_payment.amount && resource.billing_info.last_payment.amount.value) || ''),
          currency: String((resource.billing_info && resource.billing_info.last_payment && resource.billing_info.last_payment.amount && resource.billing_info.last_payment.amount.currency_code) || 'USD'),
          customId: String(resource.custom_id || ''),
          payerEmail: String((resource.subscriber && resource.subscriber.email_address) || '')
        };
      }

      if (!fields || (!fields.transactionId && !fields.subscriptionId)) {
        return send(res, 400, { error: 'event resource missing identifiers' });
      }

      /* 4b. Click attribution lives in the order-attribution store, keyed by the
         orderId we already resolved above — the webhook has no client state, so
         this is the only place the gclid can come from. Without it a paid order
         is attributable to nothing and cannot be uploaded as an offline
         conversion against the UPLOAD_CLICKS actions. */
      let attribution = null;
      const webhookOrderId = fields.orderId ||
        (resource && resource.supplementary_data && resource.supplementary_data.related_ids &&
         resource.supplementary_data.related_ids.order_id) || '';
      if (webhookOrderId && store && typeof store.getOrderAttribution === 'function') {
        try { attribution = await store.getOrderAttribution(webhookOrderId); }
        catch (e) { console.error('[paypal-webhook] attribution lookup failed:', e.message); }
      }

      /* 5. ticket pipeline: client_db upsert + OPEN_PAID ticket + alerts */
      const result = await recordPaidCapture({
        store: store,
        alerts: alerts,
        eventId: eventId,
        transactionId: fields.transactionId || undefined,
        subscriptionId: fields.subscriptionId,
        amount: fields.amount,
        currency: fields.currency,
        customId: fields.customId,
        payerEmail: fields.payerEmail,
        attribution: attribution,
        slaMinutes: o.slaMinutes || 30
      });

      const t = result.ticket;
      console.log('[paypal-webhook] ' + eventType + ' -> ticket ' + t.id + ' (' + (result.duplicate ? 'duplicate' : 'new') + ')');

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
      console.error('[paypal-webhook] handler error:', e);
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

/* ------------------------------------------------------------ standalone */
if (require.main === module) {
  (async () => {
    const http = require('http');
    const store = createJsonlStore(process.env.TPM_DATA_DIR);
    const router = createWebhookRouter({ store: store, config: {} });
    const server = http.createServer((req, res) => router(req, res));
    const port = Number(process.env.PORT || 8791);
    server.listen(port, () => console.log('[paypal-webhook] standalone demo on :' + port +
      ' (set PAYPAL_WEBHOOK_ID/PAYPAL_CLIENT_ID/PAYPAL_CLIENT_SECRET to verify real signatures)'));
  })();
}

module.exports = createWebhookRouter;