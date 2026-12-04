/* Ticket automation shared by the webhook and the capture endpoint.
   Contract (from the master checklist):
     - upsert client in client_db
     - insert ticket OPEN_PAID + 30-min SLA + transaction_id + amount
     - log alert to admin_db + Telegram/webhook alert
   Idempotent: a repeated transaction_id or event_id returns the existing
   ticket with { duplicate: true } so PayPal retries never double-bill work. */
'use strict';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; /* no I/O/0/1 — ticket IDs get read out loud */

function ticketId(now) {
  const d = now || new Date();
  const p = (n) => (n < 10 ? '0' : '') + n;
  const stamp = '' + d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate());
  let rand = '';
  for (let i = 0; i < 4; i++) rand += ALPHABET.charAt(Math.floor(Math.random() * ALPHABET.length));
  return 'TPM-' + stamp + '-' + rand;
}

var CLICK_FIELDS = ['click_id', 'gclid', 'gbraid', 'wbraid', 'landing_url',
                    'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
var CLICK_CAPS = { click_id: 200, gclid: 200, gbraid: 200, wbraid: 200,
                   landing_url: 500, utm_source: 200, utm_medium: 200,
                   utm_campaign: 200, utm_term: 200, utm_content: 200 };

/* Normalise an attribution record (from the order-attribution store or the
   order body) into a flat, capped object safe to persist on a ticket. */
function normaliseAttribution(a) {
  const out = {};
  if (!a || typeof a !== 'object') return out;
  CLICK_FIELDS.forEach(function (k) {
    const v = a[k];
    if (v != null && String(v).length) out[k] = String(v).slice(0, CLICK_CAPS[k] || 200);
  });
  if (a.tier_key) out.tier_key = String(a.tier_key).slice(0, 60);
  return out;
}

function parseCustomId(customId) {
  /* custom_id carries the pre-payment intake JSON from paypal-checkout.js. */
  const meta = { client_email: '', wp_site_url: '', service_tier: '', tier_key: '', issue_summary: '' };
  if (!customId) return meta;
  try {
    const j = JSON.parse(customId);
    meta.client_email = String(j.client_email || '').slice(0, 254);
    meta.wp_site_url = String(j.wp_site_url || '').slice(0, 254);
    meta.service_tier = String(j.service_tier || '').slice(0, 120);
    meta.tier_key = String(j.tier_key || '').slice(0, 60);
    meta.issue_summary = String(j.issue_summary || '').slice(0, 1200);
  } catch (_e) { /* legacy plain-string custom_id */ }
  return meta;
}

function telegramText(t) {
  return [
    '\uD83D\uDCB0 *Paid checkout* ' + t.id,
    'Tier: ' + (t.service_tier || 'n/a'),
    'Amount: ' + (t.currency || 'USD') + ' ' + t.amount,
    'Client: ' + (t.client_email || 'n/a'),
    'Site: ' + (t.wp_site_url || 'n/a'),
    'SLA: first response by ' + t.sla_due_at,
    'Issue: ' + String(t.issue_summary || 'n/a').slice(0, 240)
  ].join('\n');
}

/* store: see store.js for the JSONL adapter and the Postgres adapter contract. */
async function recordPaidCapture(input) {
  const store = input.store;
  const alerts = input.alerts;
  const now = new Date();
  const transactionId = input.transactionId || '';
  const subscriptionId = input.subscriptionId || '';
  const eventId = input.eventId || '';
  const slaMinutes = input.slaMinutes || 30;

  /* ---- idempotency: transaction first, event second ---- */
  if (transactionId) {
    const existing = await store.findTicketByTransaction(transactionId);
    if (existing) return { ticket: existing, duplicate: true };
  }
  if (eventId) {
    const seen = await store.findTicketByEvent(eventId);
    if (seen) return { ticket: seen, duplicate: true };
  }

  const meta = parseCustomId(input.customId);
  const attribution = normaliseAttribution(input.attribution);
  if (input.clientEmail && !meta.client_email) meta.client_email = String(input.clientEmail).slice(0, 254);
  if (input.payerEmail && !meta.client_email) meta.client_email = String(input.payerEmail).slice(0, 254);
  if (!meta.client_email) {
    const e = new Error('paid capture without client_email — cannot open a ticket');
    e.code = 'NO_EMAIL';
    throw e;
  }

  /* ---- upsert client in client_db ---- */
  const client = await store.upsertClient({
    email: meta.client_email,
    wp_site_url: meta.wp_site_url,
    last_service_tier: meta.service_tier || meta.tier_key
  });

  /* ---- OPEN_PAID ticket + 30-min SLA ---- */
  const slaDue = new Date(now.getTime() + slaMinutes * 60000);
  const ticket = await store.createTicket({
    id: ticketId(now),
    client_id: client.id,
    client_email: meta.client_email,
    wp_site_url: meta.wp_site_url,
    service_tier: meta.service_tier || meta.tier_key || 'paid-checkout',
    issue_summary: meta.issue_summary,
    amount: String(input.amount || ''),
    currency: String(input.currency || 'USD'),
    transaction_id: transactionId,
    subscription_id: subscriptionId,
    event_id: eventId,
    click_id: attribution.click_id || '',
    gclid: attribution.gclid || '',
    gbraid: attribution.gbraid || '',
    wbraid: attribution.wbraid || '',
    landing_url: attribution.landing_url || '',
    utm_source: attribution.utm_source || '',
    utm_medium: attribution.utm_medium || '',
    utm_campaign: attribution.utm_campaign || '',
    utm_term: attribution.utm_term || '',
    utm_content: attribution.utm_content || '',
    status: 'OPEN_PAID',
    sla_minutes: slaMinutes,
    sla_due_at: slaDue.toISOString(),
    created_at: now.toISOString()
  });

  /* ---- admin_db alert + Telegram/webhook notification ---- */
  const alert = await store.logAlert({
    type: 'payment_captured',
    ticket_id: ticket.id,
    client_id: client.id,
    client_email: meta.client_email,
    amount: ticket.amount,
    currency: ticket.currency,
    transaction_id: transactionId,
    subscription_id: subscriptionId,
    event_id: eventId,
    click_id: ticket.click_id || '',
    landing_url: ticket.landing_url || '',
    utm_campaign: ticket.utm_campaign || '',
    utm_term: ticket.utm_term || '',
    sla_due_at: ticket.sla_due_at,
    created_at: now.toISOString()
  });

  if (alerts && typeof alerts.fire === 'function') {
    /* alerts.fire is allowed to be synchronous OR return a promise. Calling
       .catch() unconditionally threw "Cannot read properties of undefined"
       and killed the whole capture for any sync caller — the exact opposite of
       "alerts never break checkout". */
    try {
      var fireResult = alerts.fire({ kind: 'ticket', ticket: ticket });
      if (fireResult && typeof fireResult.catch === 'function') {
        fireResult.catch(() => { /* alerts never break checkout */ });
      }
    } catch (_e) { /* a throwing alert must never lose a paid ticket */ }
  }

  return { ticket: ticket, alert: alert, duplicate: false };
}

module.exports = { recordPaidCapture, parseCustomId, ticketId, telegramText, normaliseAttribution, CLICK_FIELDS };