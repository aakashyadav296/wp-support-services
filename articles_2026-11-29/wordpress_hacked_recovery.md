STATUS: DRAFT — NOT SENT

# WordPress Hacked? A Step-by-Step Recovery Guide (That Actually Works)

When a WordPress site gets hacked, panic sets in. But the recovery process is straightforward if you follow the right steps. Here's a proven framework.

## Immediate Actions (First 2 Hours)

1. **Take the site offline** — Put up a simple maintenance page. Don't leave the live site running while infected; you'll spread malware to visitors.

2. **Download a clean backup** — If you have a pre-hack backup from before the infection, great. But verify it's actually clean; some backup plugins include the malware.

3. **Take a forensic snapshot** — Before making any changes, copy the entire site (files + database) to a safe location. You'll need this for analysis and as insurance.

## Malware Removal (Next 4-8 Hours)

4. **Scan with Wordfence** — Run a full scan and quarantine everything flagged. Wordfence is the industry standard for a reason.

5. **Remove suspicious plugins/themes** — Delete any plugin or theme you don't recognize or that has't been updated in 6+ months. When in doubt, remove it.

6. **Check for backdoors** — Look for PHP files with `eval()`, `base64_decode()`, or `system()` calls inwp-content, wp-includes, and your theme folder. These are the most common entry points.

7. **Clean the database** — Remove spam links, hidden ads, and unauthorized user accounts from your MySQL database.

## Post-Removal (Next 24 Hours)

8. **Update everything** — WordPress core, all plugins, and your theme must be on the latest versions. Enable automatic updates where possible.

9. **Change all passwords** — WordPress admin, FTP/SFTP, database, hosting control panel, and any CDN or caching service.

10. **Submit a clean sitemap** — Use Google Search Console and Bing Webmaster Tools to resubmit a sitemap of only clean URLs.

11. **Request a review** — If you had Google Safe Browsing or other blacklist warnings, request a review once everything is clean.

## Prevention (Ongoing)

12. **Use a WAF** — A web application firewall (like Wordfence or Sucuri) blocks known attacks before they reach your site.

13. **Enable two-factor authentication** — For your WordPress admin account at minimum.

14. **Set up automated backups** — Daily backups stored off-site (not on the same server). Test restoration quarterly.

15. **Monitor for changes** — Use a plugin that alerts you when core files, plugins, or themes are modified.

---

**Bottom line**: A hacked WordPress site is recoverable, but the longer it stays live, the more damage you do to your reputation and SEO. The key is acting methodically — not panically.

Need a professional review of your specific situation? I offer a 15-minute no-deck audit. Just bring your current pain points. No sales pitch, no obligation.

— Aakash Yadav
Marketing Automation Architect | 12+ yrs SFMC/Braze/HubSpot

*I've resolved 11,200+ WordPress issues including WooCommerce migrations, malware cleanups, and performance optimizations for businesses across industries.*