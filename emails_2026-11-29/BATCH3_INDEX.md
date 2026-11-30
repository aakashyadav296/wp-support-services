# WP Support Cold Outreach — Batch 3 (2026-11-29 ~17:15 IST)

STATUS: DRAFT — NOT SENT (review gate: TESTER + SPECIALIST approval required before any send)

## What this batch is
Three segment cold-email drafts promoting the WordPress Support agent team services
(fixes $29/30min, $49/hr; migrations <2h). V4 style: soft, credibility-by-example,
15-min no-deck audit offer, 3 revenue movers, automation stack per lever, no employer branding.

## Files (all in emails_2026-11-29/)
| file | segment | ticket linkage |
|---|---|---|
| batch3_plugin_update_wsod.md | SMB owners/small agencies afraid to click Update | Ticket 1 (WSOD after plugin update) — the angle missing from batches 1–2 |
| batch3_hospitality_travel_cwv.md | Hotels/hostels/tour operators, booking-page Core Web Vitals | Ticket 4 (slow CWV) — new vertical |
| batch3_wix_squarespace_migration.md | Wix/Squarespace publishers planning an exit | Ticket 5 (migration) — new source platform |

Distinct from Batch 1 (gambling ads, woo phishing, cybersecurity, TX gov, UK construction)
and Batch 2 (DTC checkout, education, agency maintenance, publishers CWV, local recovery,
Shopify→WP). No angle overlap across the three batches.

## Send rules (binding when approved)
- Recipients: ONLY from state/real_contacts_index.json verified addresses
  (MX-valid + evidence URL). NEVER pattern-generated addresses.
- WP claims about a prospect require WordPress fingerprints visible in their
  published evidence URL (wp-content/wp-json). Latest scan: 0 WP-evidence
  candidates → ships as segment templates with TO: TBD.
- Send path: Gmail CDP 9223 (User Data_cdp9223) only, through
  agents/scripts/cdp_gmail_send2.py with gmail_cap_guard (350/rolling-24h).
- Log all sends in state/wp_support_log.jsonl. Opt-outs honored
  (state/opt-outs precede any send list).

## Pipeline hygiene done this run (cron defect fixed)
- Root cause: wp_support_cron.py never consumed state/wp_tickets.jsonl — the
  standing 2h cron regenerated identical deliverables every run (2,300+
  duplicates logged since Sep; 5 redundant sets on 2026-11-29 alone).
- Fix: issue-hash dedup ledger (state/wp_tickets_processed.jsonl) added to
  BOTH copies (agents/marketing/wp_support/ + ~/.hermes/scripts/, sha256
  11be788a… synced, py_compile clean). Ledger seeded with the 5 baseline
  tickets → 2026-11-29 10:30 UTC set remains the canonical deliverables.
- Live rerun proof: "5 ticket(s) already processed, 0 new deliverables".
- Removed the 10 duplicate 11:1x deliverable files created during
  verification; canonical 103024 set intact.
- Gate proven by negative control (26/26 PASS): injected control ticket →
  produced 1 deliverable + ledger entry (red); rerun → 6 skipped / 0 new
  (green); baseline restored to 5/5.
- Second defect caught by the control: queue last line had NO trailing
  newline → appended tickets glued onto it and silently merged two tickets
  into one blob hash. Fixed via `_parse_ticket_lines` (json raw_decode split,
  plain-text fallback intact) in BOTH copies (sha 7742bab6 synced, py_compile
  clean). Queue + ledger restored newline-terminated, 5 entries each.
- Orphan purge: blob deliverable wp_migration_20261129_111641.md removed
  (repair step had rewritten the ledger before deleting its target file).
- Concurrent-run note: BATCH4 (6 drafts + index, 16:46 IST) was written by
  the outreach cron during this verification; all banners verified above,
  no overlap with this run's artifacts.

## Review-gate outcome (batch3)
reviewer.py (TESTER+SPECIALIST) run on all 3 drafts, stamped at bottom,
logged in state/review_queue.jsonl:
- All 3: REJECTED — "TESTER: recipient has no @ -> TO: TBD" (by design:
  today's lead scan found 0 WordPress-fingerprint candidates, so recipients
  cannot and must not be pattern-generated).
- Path forward: resolve TO: from state/real_contacts_index.json, then
  re-run `python agents/scripts/reviewer.py review <file>`.
- Sends remain blocked regardless: STATUS header stays NOT SENT.
