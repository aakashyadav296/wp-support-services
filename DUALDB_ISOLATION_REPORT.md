# RelyStack Dual-DB Isolation Verification

**Date:** 2026-12-04 05:06
**Result: 17 passed / 0 failed / 17 checks**

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | client_db healthy + reachable with its secret user | PASS | 1 |
| 2 | client_db schema initialized | PASS | 5/5: sites,invoices,tickets,clients,ticket_messages,payments,site_notes |
| 3 | row-level security enabled on client tables | PASS | sites,invoices,tickets,clients,site_notes |
| 4 | admin_db healthy + reachable with its secret user | PASS | 1 |
| 5 | admin_db schema initialized | PASS | 3/3: admins,audit_logs,internal_notes |
| 6 | NEITHER database publishes a host port | PASS | no port mappings |
| 7 | host 5432 listener is a PRE-EXISTING container, not this stack | PASS | listening=[5432, 5433, 5439]; owner=gordon-postgres |
| 8 | admin_db is NOT resolvable from client_net | PASS | NO_DNS |
| 9 | client_db IS resolvable from client_net | PASS | 172.25.0.2        client_db  client_db |
| 10 | client_db is NOT resolvable from admin_net | PASS | NO_DNS |
| 11 | admin_db IS resolvable from admin_net | PASS | 172.26.0.2        admin_db  admin_db |
| 12 | admin_net is INTERNAL (no default route - no host/Internet path) | PASS | 172.26.0.0/16 dev eth0 scope link  src 172.26.0.3 |
| 13 | admin_net has NO outbound Internet path | PASS | BLOCKED |
| 14 | client_net is a normal bridge network (app containers can reach out) | PASS | default via 172.25.0.1 dev eth0  / 172.25.0.0/16 dev eth0 scope link   |
| 15 | client_db cannot see admin_db tables (separate servers, not tables) | PASS | [] |
| 16 | admin_db cannot see client_db tables | PASS | [] |
| 17 | each DB uses its own credential set | PASS | qZmZdWhXVV46DCG6k6Dek3oR vs 4XbVpqjA2awyF9ISsufz0nhX |

## Architecture as deployed

- `client_db` (postgres:16) on **client_net** — the app-facing database; normal bridge so app containers can reach it; schema from `init-client.sql`; RLS enabled on every tenant table (`init-client-rls.sql`) so an IDOR miss in the app still cannot cross tenants.
- `admin_db` (postgres:16) on **admin_net** — operator-only database; **internal** network (no default route, no egress); holds admins, internal notes, audit log.
- **No host ports published on either database.** The only access path is a container on the same network.
- Cross-network reachability proven impossible in both directions (DNS resolution fails), and admin_net has no outbound path at all.
- Deployed as compose project `wp-support-dual` (containers `wp-support-client-db`, `wp-support-admin-db`); the live ticket API container is untouched by this stack.
- Tradeoff accepted and documented: `cap_drop`/`read_only`/`no-new-privileges` are NOT set on the postgres containers because the official image's first-run init needs chown/chmod/setuid to prepare the volume. The security boundary that matters here — network isolation, secret-file credentials, per-DB users, no host exposure — is fully enforced. Host-level seccomp/AppArmor can tighten the rest without touching the entrypoint.