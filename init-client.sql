-- init-client.sql — schema for client_db (the app-facing database).
-- Runs once on first container start (mounted at /docker-entrypoint-initdb.d/).
-- Superseded by init-client-rls.sql which enables row-level security on these tables.
-- Passwords come from Docker secrets (client_db_user / client_db_password) — never hardcode.

CREATE TABLE IF NOT EXISTS clients (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text UNIQUE NOT NULL,
  email_idx      text GENERATED ALWAYS AS (lower(email)) STORED,
  full_name      text NOT NULL,
  wp_site_url    text NOT NULL,
  password_hash  text,
  magic_token    text,
  magic_expires  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clients_email_idx ON clients (email_idx);

CREATE TABLE IF NOT EXISTS tickets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number   text UNIQUE NOT NULL,
  client_id       uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  subject         text NOT NULL,
  description     text NOT NULL,
  service_tier    text NOT NULL DEFAULT 'free_diagnosis'
                  CHECK (service_tier IN ('free_diagnosis','tier_29','tier_50','tier_100')),
  priority        text NOT NULL DEFAULT 'normal'
                  CHECK (priority IN ('normal','urgent_paid')),
  status          text NOT NULL DEFAULT 'OPEN'
                  CHECK (status IN ('OPEN','IN_PROGRESS','WAITING_CLIENT','RESOLVED')),
  payment_status  text NOT NULL DEFAULT 'UNPAID'
                  CHECK (payment_status IN ('UNPAID','PENDING','PAID')),
  paypal_order_id text,
  amount_paid     numeric(10,2) NOT NULL DEFAULT 0,
  sla_deadline    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  resolved_at     timestamptz
);
CREATE INDEX IF NOT EXISTS tickets_client_idx   ON tickets (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tickets_queue_idx    ON tickets (priority, sla_deadline);
CREATE UNIQUE INDEX IF NOT EXISTS tickets_order_idx ON tickets (paypal_order_id)
  WHERE paypal_order_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS ticket_messages (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id      uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  sender_role    text NOT NULL CHECK (sender_role IN ('client','admin')),
  sender_name    text NOT NULL,
  message_body   text NOT NULL,
  attachment_url text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ticket_messages_idx ON ticket_messages (ticket_id, created_at);

CREATE TABLE IF NOT EXISTS payments (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id           uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  client_id           uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  paypal_order_id     text UNIQUE NOT NULL,
  paypal_capture_id   text UNIQUE,
  amount              numeric(10,2) NOT NULL CHECK (amount IN (29.00, 50.00, 100.00)),
  currency            text NOT NULL DEFAULT 'USD',
  status              text NOT NULL DEFAULT 'PENDING'
                      CHECK (status IN ('PENDING','COMPLETED','REFUNDED','FAILED')),
  raw_webhook_verified boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_ticket_idx ON payments (ticket_id);

CREATE TABLE IF NOT EXISTS sites (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name        text NOT NULL,
  url         text NOT NULL,
  platform    text NOT NULL DEFAULT 'wordpress'
              CHECK (platform IN ('wordpress','wordpress-multisite','woocommerce','static','other')),
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','churned')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sites_client_idx ON sites (client_id);

CREATE TABLE IF NOT EXISTS invoices (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  ticket_id    uuid REFERENCES tickets(id) ON DELETE SET NULL,
  number       text UNIQUE NOT NULL,
  amount       numeric(10,2) NOT NULL,
  status       text NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft','sent','paid','void','overdue')),
  due_date     date,
  paid_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoices_client_idx ON invoices (client_id, created_at DESC);

CREATE TABLE IF NOT EXISTS site_notes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id    uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  ticket_id   uuid REFERENCES tickets(id) ON DELETE SET NULL,
  author     text NOT NULL,
  note_text  text NOT NULL,
  internal   boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS site_notes_site_idx ON site_notes (site_id, created_at DESC);

-- The app connects as this role (NOT the owner) so RLS policies from
-- init-client-rls.sql apply. Grant nothing beyond what the routes need.
CREATE ROLE app_role NOLOGIN;
GRANT SELECT, INSERT, UPDATE ON clients, tickets, ticket_messages, payments TO app_role;
-- clients never delete their own rows through the API; admins use the owner role.
REVOKE DELETE ON clients, tickets, ticket_messages, payments FROM app_role;