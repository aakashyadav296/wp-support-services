-- init-admin.sql — schema for admin_db (the operator-facing database).
-- Runs once on first container start (mounted at /docker-entrypoint-initdb.d/).
-- admin_db sits on the INTERNAL admin_net only: no public exposure, and the
-- client API never connects here. Internal notes and audit logs are operator
-- operator-only by construction — they live in a different database, not a different table.

CREATE TABLE IF NOT EXISTS admins (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username     text UNIQUE NOT NULL,
  password_hash text NOT NULL,          -- Argon2id, e.g. $argon2id$v=19$m=65536,t=3,p=4$...
  is_active    boolean NOT NULL DEFAULT true,
  last_login   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS internal_notes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_ref uuid NOT NULL,             -- client_db ticket id; FK is cross-database by design
  admin_id   uuid NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  note_text  text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS internal_notes_ticket_idx ON internal_notes (ticket_ref, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type text NOT NULL CHECK (actor_type IN ('admin','system','client')),
  admin_id   uuid REFERENCES admins(id) ON DELETE SET NULL,
  action     text NOT NULL,            -- e.g. 'ticket.status_change', 'auth.login_failed'
  target_id  uuid,
  ip_address inet,
  user_agent text,
  metadata   jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_logs_recent_idx ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs (action, created_at DESC);

-- The admin panel connects as this role, NOT the owner: least privilege.
CREATE ROLE admin_app NOLOGIN;
GRANT SELECT, INSERT, UPDATE ON admins, internal_notes, audit_logs TO admin_app;
-- Deleting audit records is an owner-only operation; the app never deletes.
REVOKE DELETE ON audit_logs, internal_notes FROM admin_app;