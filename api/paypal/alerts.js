/* Alert channel for paid tickets: Telegram + optional admin webhook.
   Silent no-op when env is not configured, so local/dev runs stay quiet.
   Never throws to the caller — a failed alert must not fail a paid checkout. */
'use strict';

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHAT = process.env.TELEGRAM_CHAT_ID || '';
const ALERT_WEBHOOK = process.env.TPM_ADMIN_ALERT_WEBHOOK || '';

function tinypost(url, payload, timeoutMs, headers) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs || 8000);
  return fetch(url, Object.assign({
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}),
    body: JSON.stringify(payload),
    signal: ctl.signal
  })).finally(() => clearTimeout(timer));
}

function createAlerts(overrides) {
  const o = overrides || {};
  const token = o.telegramToken || TELEGRAM_TOKEN;
  const chat = o.telegramChat || TELEGRAM_CHAT;
  const webhook = o.webhook || ALERT_WEBHOOK;
  const telegramText = o.telegramText;

  return {
    configured: { telegram: Boolean(token && chat), webhook: Boolean(webhook) },
    async fire(event) {
      const jobs = [];
      if (token && chat && event.ticket) {
        const text = telegramText(event.ticket);
        jobs.push(
          fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chat, text, parse_mode: 'Markdown', disable_web_page_preview: true })
          }).then((r) => r.json().then((j) => {
            if (!j.ok) throw new Error('telegram: ' + (j.description || 'unknown'));
          })).catch((e) => { console.error('[alerts] telegram failed:', e.message); })
        );
      }
      if (webhook && event.ticket) {
        jobs.push(tinypost(webhook, {
          source: 'tpm-paypal', kind: 'paid_ticket',
          ticket_id: event.ticket.id, client_email: event.ticket.client_email,
          service_tier: event.ticket.service_tier, amount: event.ticket.amount,
          currency: event.ticket.currency, sla_due_at: event.ticket.sla_due_at,
          issued_at: new Date().toISOString()
        }).catch((e) => { console.error('[alerts] webhook failed:', e.message); }));
      }
      await Promise.all(jobs);
      return { telegram: Boolean(token && chat), webhook: Boolean(webhook) };
    }
  };
}

module.exports = { createAlerts };