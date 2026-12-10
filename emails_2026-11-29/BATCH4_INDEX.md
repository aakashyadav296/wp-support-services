# WP Support Cold Outreach — Batch 4 (2026-11-29 ~22:15 IST)

STATUS: DRAFT — NOT SENT (review gate: TESTER + SPECIALIST approval required before any send)

## What this batch is
Six segment cold-email drafts promoting the WordPress Support agent team services
(fixes $29/30min, $49/hr; migrations <2h; maintenance $195/6mo). V4 style:
soft, credibility-by-example, real programme names within Emeritus and the multi-university education group only,
3 revenue movers, automation stack per lever (n8n webhooks, Braze/HubSpot/SFMC),
15-min no-deck audit offer, no employer branding.

## Files (all in emails_2026-11-29/)
| file | segment |
|---|---|
| batch4_membership_subscription_recovery.md | Membership/subscription sites — failed renewals + dunning automation |
| batch4_nonprofit_donation_forms.md | Nonprofits — broken donation gateways + donor CRM sync |
| batch4_saas_leadgen_forms.md | SaaS marketing sites — silently failing demo/contact forms |
| batch4_real_estate_listings.md | Brokerages — broken IDX/property import feeds + lead routing |
| batch4_hpos_upgrade.md | Established stores — HPOS (High-Performance Order Storage) migration |
| batch4_restaurants_ordering.md | Restaurants/cafés — online ordering + notification reliability |

## Non-overlap check
- vs Batch 1 (gambling ads, Woo phishing victims, cybersecurity firms, TX gov, UK construction): disjoint.
- vs Batch 2 (DTC checkout, education/course sites, agency maintenance, publisher CWV, local hacked recovery, Shopify→WP): disjoint — membership ≠ checkout speed; donations ≠ generic Woo.
- vs Batch 3 (hospitality/travel booking, Wix/Squarespace migration, plugin-update fear): disjoint — HPOS is order-storage upgrade, not platform migration; restaurant ordering ≠ hotel booking CWV.

## Send rules (binding when approved)
- Recipients: ONLY from state/real_contacts_index.json verified addresses
  (MX-valid + evidence URL). NEVER pattern-generated addresses
  (bounce root cause per account-ceiling doctrine).
- WP claims about a prospect require WordPress fingerprints visible in their
  published evidence URL (wp-content/wp-json). Unverified → ships as segment
  templates with TO: TBD (as this batch does).
- Send path: Gmail CDP 9223 (User Data_cdp9223) only, via
  agents/scripts/cdp_gmail_send2.py with gmail_cap_guard (350/rolling-24h).
- Log all sends in state/wp_support_log.jsonl. Unsubscribe opt-outs honored
  (state/opt-outs precede any send list).

## Pipeline hygiene done this run
- Ticket queue state/wp_tickets.jsonl: 5 tickets → dedup ledger confirms all
  processed (state/wp_tickets_processed.jsonl; rerun verified 0-new/5-skipped).
- Routing regression test (agents/marketing/wp_support/test_routing.py): 5/5
  route PASS for current tickets incl. wp_migration; stale 11:1x stamp checks
  are superseded by wp_cron_hygiene entry at 11:15:24Z (duplicates removed).
- Script sync verified: agents/marketing/wp_support/wp_support_cron.py ↔
  ~/.hermes/scripts/wp_support_cron.py sha256 11be788a…62f01dbcf identical.
- This batch written by the 16:44 IST run; logged as wp_orchestrator_email
  entries in state/wp_support_log.jsonl with status DRAFT — NOT SENT.
