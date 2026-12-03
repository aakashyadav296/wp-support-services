# RelyStack CRM & Ticketing Platform — build state

Two interfaces on the live ticket API, in the RelyStack design system
(off-white `#F8FAFC` canvas, white cards, `#E2E8F0` borders, forest `#0F5132`
CTAs, teal `#0D9488` accents, slate `#0F172A` ink, Inter, three-bar mark).

## Live now

| Piece | URL / file | What it does |
|---|---|---|
| **Ops console** | `https://aakashyadav296.github.io/wp-support-services/ops-portal.html` | 5-KPI strip (Total Leads, Pending Payment, Verified Paid Revenue, Active 30-Min SLAs, GCLID Conversions Ready), 6 pipeline filters, per-row PayPal link + copy, simulate capture, payment override with audit ledger, webhook/snippet panel, Google Ads offline-conversion CSV export. Data: live `/api/leads` + `/api/tickets`. `noindex,nofollow` — keep it unlinked. |
| **Client checkout** | `/checkout/ticket.html` | Ticket ID + SLA badge + ad-click reference, three fixed tiers ($29 / $50 / $100), custom-quote path, price-locked pay card, simulate-payment mode that marks the lead PAID in the API. |
| **Client tracker** | `/track-ticket.html` | Lookup by ticket ID + email; renders ONLY the matching record (id AND email), 3-stage progress timeline, secure credential/note box. **Signed magic-link mode** (`?t=TOKEN`): no email step, one token = one ticket, expired/tampered links show the recovery message and no data. |
| **Lead delivery** | `js/lp-lead.js` | Every LP/ads form submission now POSTs to `/api/leads` with the gclid/utm context — leads actually arrive instead of dying in the visitor's browser. |
| **E2E test** | `scripts/test-client-admin-flow.sh` | 8 executable checks (intake→lead, gclid preserved, PATCH→paid, CSV row, tracker privacy gate, API health). Run: `bash scripts/test-client-admin-flow.sh` |

## Shipped with the container restart (needs your go-ahead — swap command ready)

Patched and syntax-verified in `output/wp_support_api/server.js` — takes effect
on the next `wp-support-api` container restart/rebuild:

1. `POST /api/paypal/orders` — creates a PayPal Orders v2 order. **Server-side
   price lock**: the tier maps to `{emergency_29: 29.00, audit_50: 50.00,
   care_100: 100.00, …}` and the client-supplied amount is ignored, so a
   tampered payload cannot change what a buyer pays.
2. `POST /api/paypal/orders/:id/capture` — captures and opens a PAID urgent
   ticket (idempotent on `paypal_order_id`).
3. `POST /api/webhooks/paypal` — verifies the PayPal signature
   (`/v1/notifications/verify-webhook-signature`) **before** any mutation, then
   records the capture. No signature → 400, nothing written.

Credentials go in as container environment variables — never in the repo (put them in `output/wp_support_api/api.env`, git-ignored):

```
PAYPAL_CLIENT_ID=<from PayPal Developer Dashboard -> Apps>
PAYPAL_SECRET=<same app, secret>
PAYPAL_WEBHOOK_ID=<from the webhook you register>
PAYPAL_ENV=sandbox      # flip to live only after the verification run
```

Without them the endpoints answer 503 and the client falls back to the direct
PayPal link — nothing breaks.

## Not built (separate infra project)

- Dual-PostgreSQL stack (`client_db` on `frontend_net`, `admin_db` on
  `backend_admin_net` with no host ports) + Argon2id/TOTP/session-cookie admin
  auth. The live API persists to a Docker volume JSON store, which is what the
  two UIs above are wired against; migrating to the dual-DB stack is a
  consented, tested infra step — say the word and I'll build it.
- Signed magic-link tokens for the tracker (currently id+email match).

## Verification status

- Ops console live API: 4 leads + 22 tickets rendering, KPI strip live, full
  payment flow exercised on production data (`LEAD-20261203-0064` → PAID → CSV
  row `PUSHED_E2E_888,Paid_Order_Capture,2026-12-03 21:13:00,250.00,USD`).
- Checkout + tracker: tier pick, price-locked link, simulate receipt, privacy
  gate (mismatched email → no record) — all verified on the live pages.
- E2E suite: **8/8 executable checks pass**, 3 deferred (restart-gated).
- Theme rollout: palette + Inter + three-bar mark live on 399 pages; CTAs now
  `#0D9488`; zero layout regressions.

## Dual-PostgreSQL isolation stack — DEPLOYED and PROVEN (17/17 checks)

`docker-compose.dualdb.yml` (project `wp-support-dual`) runs the two databases
the spec calls for, live now, beside the existing ticket API:

| | client_db | admin_db |
|---|---|---|
| Network | `client_net` (bridge, app-reachable) | `admin_net` (**internal** — no gateway, no egress) |
| Host ports | none | none |
| Schema | `init-client.sql` + `init-client-rls.sql` (RLS on every tenant table) | `init-admin.sql` (admins, internal notes, audit log) |
| Credentials | `secrets/client_db_*.txt` (git-ignored) | `secrets/admin_db_*.txt` (git-ignored) |

`python scripts/verify_dualdb_isolation.py` proves the separation: cross-network
DNS fails **both** directions, admin_net has no route out and no Internet
egress, neither DB answers on the host, each DB sees only its own tables, each
has its own credential set. Full evidence: `DUALDB_ISOLATION_REPORT.md`.

## The one command that swaps the API code

The live container bakes `server.js` into its image (only `/data` is mounted),
so the new code — PayPal orders/capture, verified webhook, magic links —
needs a container recreate. The new image is **built and staged**; the running
container still serves the old code on purpose:

```bash
bash scripts/deploy_api_container.sh          # build + swap + smoke-check
bash scripts/deploy_api_container.sh --dry-run # build only
```

It reproduces the captured container config exactly (port 8090:8000, network
`wp-support-net`, volume `wp_support_data`, redis + n8n env), keeps every lead
and ticket in the volume, and verifies health + lead/ticket counts after the
swap. Nothing else on the site changes.

## Verification state (latest)

- E2E suite: **73/73** user/admin/API checks on the live site
  (`scripts/e2e_suite.py`; report `output/E2E_TEST_REPORT.md`)
- Dual-DB isolation: **17/17** (`scripts/verify_dualdb_isolation.py`)
- Magic-link security (local, against the patched server + seeded data):
  valid token → one ticket only; tampered → 403; expired-but-signed → 403;
  unknown id → 404; browser-driven tracker flow → 4/4
- LP regression guard: the success panel is asserted hidden before submit on
  every suite run (that bug class shipped once already)
