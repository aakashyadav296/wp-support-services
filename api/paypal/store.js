/* Storage adapters for client_db / admin_db ticket data.
   - createJsonlStore(dir): zero-dependency default so the endpoint runs and
     can be smoke-tested anywhere (Node only, no Postgres needed).
   - createPostgresStore(pool): production adapter; the SQL below is the
     parameterized contract (matches Spec 4: parameterized queries only).

   Both expose the same interface:
     upsertClient({email, wp_site_url, last_service_tier}) -> {id}
     findTicketByTransaction(tx) -> ticket|null
     findTicketByEvent(eventId) -> ticket|null
     createTicket(ticket) -> ticket
     logAlert(alert) -> alert
     saveOrderAttribution(orderId, rec) -> rec
     getOrderAttribution(orderId) -> rec|null

   Order attribution: PayPal's purchase_units[0].custom_id is hard-capped at 255
   chars (rest.js enforces it), so the paid click ID (gclid is ~90 chars alone)
   cannot travel inside it. It is persisted here at order creation instead, keyed
   by orderId, and re-read on capture AND on the webhook — the webhook has no
   client state, so this store is the only place the click ID can survive the
   round trip. */
'use strict';

const fs = require('fs');
const path = require('path');

/* ---------------------------------------------------------------- JSONL */
function createJsonlStore(dir) {
  const root = dir || path.join(__dirname, '..', 'data');
  fs.mkdirSync(root, { recursive: true });
  const files = { clients: root + '/clients.jsonl', tickets: root + '/tickets.jsonl', alerts: root + '/alerts.jsonl', orders: root + '/order-attribution.jsonl' };

  function readAll(file) {
    try { return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); }
    catch (_e) { return []; }
  }
  function append(file, rec) { fs.appendFileSync(file, JSON.stringify(rec) + '\n'); }

  return {
    kind: 'jsonl',
    async upsertClient({ email, wp_site_url, last_service_tier }) {
      const all = readAll(files.clients);
      const found = all.find((c) => c.email === email);
      if (found) {
        found.wp_site_url = wp_site_url || found.wp_site_url;
        found.last_service_tier = last_service_tier || found.last_service_tier;
        found.updated_at = new Date().toISOString();
        append(files.clients, Object.assign({}, found, { _update: true }));
        return found;
      }
      const rec = {
        id: 'CLI-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36),
        email, wp_site_url: wp_site_url || '', last_service_tier: last_service_tier || '',
        created_at: new Date().toISOString(), updated_at: new Date().toISOString()
      };
      append(files.clients, rec);
      return rec;
    },
    async findTicketByTransaction(tx) {
      return readAll(files.tickets).filter((t) => !t._update).reduce((acc, t) => t.transaction_id === tx ? t : acc, null);
    },
    async findTicketByEvent(eventId) {
      return readAll(files.tickets).filter((t) => !t._update).reduce((acc, t) => t.event_id === eventId ? t : acc, null);
    },
    async createTicket(ticket) {
      append(files.tickets, ticket);
      return ticket;
    },
    async logAlert(alert) {
      const rec = Object.assign({ id: 'ALERT-' + Date.now().toString(36) }, alert);
      append(files.alerts, rec);
      return rec;
    }
    ,
    async saveOrderAttribution(orderId, rec) {
      const out = Object.assign({ order_id: String(orderId || ''), created_at: new Date().toISOString() }, rec || {});
      append(files.orders, out);
      return out;
    },
    async getOrderAttribution(orderId) {
      return readAll(files.orders).filter((o) => !o._update).reduce((acc, o) => o.order_id === String(orderId) ? o : acc, null);
    }
  };
}

/* ------------------------------------------------------------ PostgreSQL */
/* Schema expectations (parameterized, RLS-ready):
   client_db.clients(id text pk, email citext unique, wp_site_url text,
     last_service_tier text, created_at, updated_at)
   admin_db.tickets(id text pk, client_id text, client_email citext,
     wp_site_url text, service_tier text, issue_summary text, amount numeric,
     currency text, transaction_id text unique, subscription_id text,
     event_id text, status text, sla_minutes int, sla_due_at timestamptz,
     created_at timestamptz default now())
   admin_db.alerts(id bigserial pk, type text, ticket_id text, client_id text,
     client_email citext, amount numeric, currency text, transaction_id text,
     subscription_id text, event_id text, sla_due_at timestamptz, created_at)
   admin_db.order_attribution(order_id text pk, click_id text, gclid text,
     gbraid text, wbraid text, landing_url text, utm_source text,
     utm_medium text, utm_campaign text, utm_term text, utm_content text,
     tier_key text, created_at timestamptz default now())
   tickets/attribution columns needed for offline-conversion import:
     admin_db.tickets.click_id text, admin_db.tickets.landing_url text */
function createPostgresStore(pool) {
  return {
    kind: 'postgres',
    async upsertClient(c) {
      const q = `INSERT INTO client_db.clients (id, email, wp_site_url, last_service_tier)
                 VALUES (gen_random_uuid()::text, $1, $2, $3)
                 ON CONFLICT (email) DO UPDATE
                   SET wp_site_url = COALESCE(EXCLUDED.wp_site_url, clients.wp_site_url),
                       last_service_tier = COALESCE(EXCLUDED.last_service_tier, clients.last_service_tier),
                       updated_at = now()
                 RETURNING id, email, wp_site_url, last_service_tier`;
      const r = await pool.query(q, [c.email, c.wp_site_url || null, c.last_service_tier || null]);
      return r.rows[0];
    },
    async findTicketByTransaction(tx) {
      const r = await pool.query('SELECT * FROM admin_db.tickets WHERE transaction_id = $1 LIMIT 1', [tx]);
      return r.rows[0] || null;
    },
    async findTicketByEvent(eventId) {
      const r = await pool.query('SELECT * FROM admin_db.tickets WHERE event_id = $1 LIMIT 1', [eventId]);
      return r.rows[0] || null;
    },
    async createTicket(t) {
      const q = `INSERT INTO admin_db.tickets
        (id, client_id, client_email, wp_site_url, service_tier, issue_summary,
         amount, currency, transaction_id, subscription_id, event_id, status,
         sla_minutes, sla_due_at, created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        RETURNING *`;
      const r = await pool.query(q, [
        t.id, t.client_id, t.client_email, t.wp_site_url || null, t.service_tier,
        t.issue_summary || null, t.amount ? Number(t.amount) : null, t.currency,
        t.transaction_id || null, t.subscription_id || null, t.event_id || null,
        t.status, t.sla_minutes, t.sla_due_at, t.created_at
      ]);
      return r.rows[0];
    },
    async logAlert(a) {
      const q = `INSERT INTO admin_db.alerts
        (type, ticket_id, client_id, client_email, amount, currency,
         transaction_id, subscription_id, event_id, sla_due_at, created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`;
      const r = await pool.query(q, [
        a.type, a.ticket_id, a.client_id, a.client_email,
        a.amount ? Number(a.amount) : null, a.currency, a.transaction_id || null,
        a.subscription_id || null, a.event_id || null, a.sla_due_at, a.created_at
      ]);
      return r.rows[0];
    }
  };
}

module.exports = { createJsonlStore, createPostgresStore };