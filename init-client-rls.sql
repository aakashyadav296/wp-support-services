-- init-client-rls.sql — Row-Level Security fragments for client_db.
-- Enforces per-client ownership at the database layer so an IDOR miss in the
-- application cannot leak another tenant's tickets, invoices or site records.
-- Connect as the app role (NOT the superuser) so RLS applies.

ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_notes ENABLE ROW LEVEL SECURITY;

-- Ownership predicates. The app sets:  SET app.current_client_id = '<uuid>';
CREATE POLICY client_self ON clients
  FOR ALL TO app_role
  USING (id = current_setting('app.current_client_id')::uuid);

CREATE POLICY site_owner ON sites
  FOR ALL TO app_role
  USING (client_id = current_setting('app.current_client_id')::uuid)
  WITH CHECK (client_id = current_setting('app.current_client_id')::uuid);

CREATE POLICY ticket_owner ON tickets
  FOR ALL TO app_role
  USING (client_id = current_setting('app.current_client_id')::uuid)
  WITH CHECK (client_id = current_setting('app.current_client_id')::uuid);

CREATE POLICY invoice_owner ON invoices
  FOR ALL TO app_role
  USING (client_id = current_setting('app.current_client_id')::uuid)
  WITH CHECK (client_id = current_setting('app.current_client_id')::uuid);

CREATE POLICY site_note_owner ON site_notes
  FOR ALL TO app_role
  USING (site_id IN (SELECT id FROM sites WHERE client_id = current_setting('app.current_client_id')::uuid))
  WITH CHECK (site_id IN (SELECT id FROM sites WHERE client_id = current_setting('app.current_client_id')::uuid));

-- App role: no superuser, no DDL, RLS applies.
-- CREATE ROLE app_role LOGIN PASSWORD '<from-secret>';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_role;
-- REVOKE CREATE ON SCHEMA public FROM app_role;

-- Parameterized-query rule (enforced in review):
--   every query uses $1/$2 bindings; string-concatenated SQL is a merge blocker.
-- Example shape:
--   SELECT id, status, sla_deadline FROM tickets
--     WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL;
-- (belt-and-braces: RLS above + explicit predicate in the query.)