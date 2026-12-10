# WP Support Cold Outreach — Batch 5 (2026-11-30 ~05:15 IST run)

STATUS: DRAFT — NOT SENT (review gate: TESTER + SPECIALIST approval required before any send)
GATE OUTCOME: all 5 drafts APPROVED by TESTER+SPECIALIST (2026-11-29 23:45 UTC stamps on files; rows in state/review_queue.jsonl). Approval does NOT send — sends run only through the approved-dispatch path (Gmail CDP 9223 + cap guard), gated on TOP of these verdicts.

## What this batch is
Five segment cold-email drafts promoting the WordPress Support agent team services
(fixes $29/30min, maintenance $49/hr). V4 style: soft, credibility-by-example,
15-min no-deck audit offer, 3 revenue movers, automation stack per lever,
no employer branding (no 'Marketing Automation Architect' anywhere).

Distinct from Batches 1–4: admissions application-funnel reliability (peak-season),
district webmaster maintenance cadence, advancement/alumni lifecycle nudges,
accessibility-office backstop, and contact-center compliance CRM guardrails
(a brand-new vertical). No angle overlap with batch1 (gambling/phishing/cyber/TX-gov/UK-construction),
batch2 (DTC checkout/education/agency/publishers CWV/local recovery/Shopify→WP),
batch3 (plugin-WSOD/hospitality CWV/Wix-Squarespace), batch4 (HPOS/membership/nonprofit/real-estate/restaurants/SaaS).

## Files (all in emails_2026-11-30/) — recipients RESOLVED (published addresses only)
| file | segment | recipient (state/real_contacts_index.json evidence) |
|---|---|---|
| batch5_admissions_funnel_reliability.md | admissions-season funnel reliability | admissions@jwcc.edu (jwcc.edu/directory/) |
| batch5_webmaster_district_upkeep.md | district webmaster upkeep cadence | dst-webmaster@alamo.edu (alamo.edu offices-departments) |
| batch5_alumni_lifecycle_nudges.md | advancement/alumni lifecycle + CRM journeys | advancement@kwc.edu (kwc.edu/leadership/advancement/) |
| batch5_site_accessibility_comms.md | accessibility-page remediation backstop | web-accessibility@tsu.edu (tsu.edu ombudsman page) |
| batch5_contactcenter_compliance_crm.md | contact-center compliance guardrails (new vertical) | ninfo@dnc.com (LinkedIn company feed evidence) |

## Recipient provenance (binding rules honored)
- Every TO: comes from state/real_contacts_index.json PUBLISHED addresses (no pattern
  generation). Each draft cites its evidence URL.
- Exclusions applied at selection time: already-sent (state/gmail_send_log.jsonl all
  3,867 addresses), bounced (state/bounced_emails.jsonl 87), suppressed
  (state/suppressed_contacts.json 470), self domains, education-group subsidiaries (excluded
  target), never Marketing Automation Architect.
- WP-claim rule honored: 0 WP-fingerprint candidates exist in the index
  (scan: agents/marketing/wp_support/scan_wp_recipients.py — "WP-fingerprinted
  eligible candidates: 0"), so NO draft claims anything about a prospect's site tech.
  The batch3 WSOD/hospitality/wix-squarespace templates stay TO: TBD-REJECTED until
  WP-fingerprinted candidates exist; they were NOT resolved artificially.

## Send rules (binding when approved)
- Send path: Gmail CDP 9223 (User Data_cdp9223) only, through
  agents/scripts/cdp_gmail_send2.py with gmail_cap_guard (350/rolling-24h).
- Opt-outs honored: state/opt-outs and suppressed_contacts.json precede any send list.
- One send per address (address-level dedupe in the senders).
- Log all sends in state/wp_support_log.jsonl.

## Pipeline defect fixed this run (stale third copy)
- The wp-ticket-drain profile's 2h job (id c1987ed8f615, `0 */2 * * *`, 462 completed)
  resolved `wp_support_cron.py` from ITS OWN scripts dir
  (AppData/Local/hermes/profiles/wp-ticket-drain/scripts/) — a STALE Nov-10 17,982-byte
  pre-dedup copy that neither known sync path covered. It reprocessed the unchanged
  queue every run (40+ duplicate deliverables logged on 2026-11-29 evening / 11-30
  early morning alone, after the ledger went live at 16:48 IST).
- Fix: all three copies synced to sha256 7742bab69990abb9 (agents/marketing/wp_support/,
  ~/.hermes/scripts/, profiles/wp-ticket-drain/scripts/). segments.py +
  wp_support_orchestrator.py also synced to the profile.
- Idempotency proof (double-run): RUN1 and RUN2 both printed
  "5 ticket(s) already processed, 0 new deliverables"; ledger stayed at 5 lines;
  zero new deliverable files.
- Duplicate retire: 1,911 stale duplicated .md deliverables removed from
  output/wp_support/{troubleshooting,woocommerce,security,performance,migration}/
  (470/473/470/469/29); each dir now holds exactly its canonical ledger-referenced
  deliverable (the 20261129_103024 set). Tool: agents/marketing/wp_support/
  retire_duplicate_deliverables.py (pattern-scoped, delete-before-verify, ledger intact).

## Verdicts
- batch5_admissions_funnel_reliability.md — APPROVED
- batch5_webmaster_district_upkeep.md — APPROVED
- batch5_alumni_lifecycle_nudges.md — APPROVED
- batch5_site_accessibility_comms.md — APPROVED
- batch5_contactcenter_compliance_crm.md — APPROVED
