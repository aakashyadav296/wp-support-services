# WordPress Troubleshooter SubAgent

STATUS: DRAFT — review-gated, NOT sent/published

- **Service:** WordPress Troubleshooting / Issue Fixes
- **SubAgent:** wp_troubleshooter
- **Generated:** 2026-11-29T10:30:24.567172+00:00
- **Brief:** My WordPress site shows a white screen of death after updating a plugin

## Service description
White screen of death, HTTP 500, fatal/PHP errors, plugin conflicts, database connection errors, theme breakage.

## Diagnostic checklist
- [ ] Reproduce / capture the exact symptom + error message
- [ ] Identify affected component (core / theme / plugin / server)
- [ ] Note current WP + PHP + plugin versions
- [ ] Staging/backup taken before any change
- [ ] Check PHP error log (wp-content/debug.log or server error_log)
- [ ] Disable all plugins via FTP (rename wp-content/plugins) to isolate
- [ ] Switch to default theme (Twenty Twenty-Four) to rule out theme
- [ ] Verify WP_DEBUG constants in wp-config.php

## Action plan
1. Enable WP_DEBUG and WP_DEBUG_LOG in wp-config.php; reproduce the error
2. Rename plugins folder via FTP/SFTP to disable all plugins; if site loads, re-enable one by one to find culprit
3. If plugin conflict found: update/replace conflicting plugin or contact developer with error log
4. If theme issue: switch to default theme, then check theme's functions.php for fatal errors
5. If database error: run wp db check/repair via WP-CLI; verify DB credentials in wp-config.php
6. Document root cause, fix applied, and prevention steps in client report

## Rollback / safety
- Restore files from backup if plugin/theme edit broke the site
- Revert wp-config.php WP_DEBUG changes after debugging
- Re-enable plugins via FTP rename if manual disable was used

## Pricing reference
- Matched against 24x7wpsupport.com tiers (30-min fix $29 → Platinum $2849/5yr)
- Select tier based on estimated hours from action plan above

## Escalation note
- Hand to human (Aakash) to execute in minutes. All steps are WP-CLI / admin-UI actions — no SSH/credentials required.