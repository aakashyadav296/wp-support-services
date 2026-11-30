# WP Support Cold Outreach — Batch 2 (2026-11-29 ~16:45 IST)

STATUS: DRAFT — NOT SENT (review gate: TESTER + SPECIALIST approval required before any send)

## What this batch is
Six segment cold-email drafts promoting the WordPress Support agent team services
(fixes $29/30min, $49/hr; migrations <2h). Each keeps Aakash's V4 email style:
soft, credibility-by-example, real programme names, 15-min no-deck audit offer,
3 revenue movers, automation stack per lever, no employer branding.

Distinct from Batch 1 (same folder, earlier run): gambling ads, woocommerce
phishing, cybersecurity firms, TX gov, UK construction. No angle overlap.

## Files (all in emails_2026-11-29/)
| file | segment |
|---|---|
| batch2_woocommerce_checkout.md | DTC WooCommerce store owners |
| batch2_education_course_sites.md | Education/training WP+course pages (strongest fit) |
| batch2_agency_maintenance.md | Agencies, white-label WP maintenance |
| batch2_publisher_cwv.md | Ad-monetized publishers, Core Web Vitals |
| batch2_local_hacked_recovery.md | Local businesses with hacked/blacklisted WP |
| batch2_shopify_to_wp.md | Shopify → WooCommerce migration offer |

## Send rules (binding when approved)
- Recipients: ONLY from state/real_contacts_index.json verified addresses
  (MX-valid + evidence URL). NEVER pattern-generated addresses.
- WP claims about a prospect require WordPress fingerprints visible in their
  published evidence URL (wp-content/wp-json). Scan found ZERO such prospects
  in the index today → batch ships as segment templates with TO: TBD.
- Send path: Gmail CDP 9223 (User Data_cdp9223) only, through
  agents/scripts/cdp_gmail_send2.py with gmail_cap_guard (350/rolling-24h).
- Log all sends in state/wp_support_log.jsonl. Unsubscribe opt-outs honored
  (state/opt-outs precede any send list).

## Pipeline hygiene done this run
- wp_support_cron.py re-synced repo ↔ ~/.hermes/scripts
  (sha256 dcc824462964 both sides; home copy was stale since ~Nov 18).
- Ticket queue (state/wp_tickets.jsonl): 5 tickets → routed + delivered earlier
  today by standing cron (latest full set output/wp_support/*/*_20261129_103024.md).
- Lead index scan committed: agents/scripts/wp_support_lead_scan.py
  → state/wp_support_lead_scan.json (53 domains, 19 contactable, 0 WP-evidence).
