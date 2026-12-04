#!/usr/bin/env python3
"""gen_tool_pages.py - regenerate the SEO tool pages for the free AI tools directory.

Writes ai-directory/tool/<slug>.html for every entry in ai-directory/data/tools.json
(SoftwareApplication + FAQPage JSON-LD, canonical URL, alternatives, service bridge)
and idempotently registers each URL in sitemap.xml.

Usage:
    python scripts/gen_tool_pages.py [site_root]

Defaults to C:/Users/AAKASH/AakashIncomeEngine/output/services_site_deploy.
Override by passing the deploy-dir path (which contains ai-directory/).
Run this after ANY edit to tools.json, then review + deploy through the parent gate.
"""
import json
import re
import sys
from html import escape
from pathlib import Path

DEFAULT_ROOT = r"C:/Users/AAKASH/AakashIncomeEngine/output/services_site_deploy"

CAT_SERVICE = {
    "WordPress & CMS": "../services/catalog/wordpress-performance-optimization.html",
    "AI Agents & MCP": "../services/catalog/wordpress-mcp-claude-integration.html",
    "Local LLMs": "../services/agentic-ai-automation.html",
    "Coding & DevTools": "../services/development.html",
    "Developer & JSON/Regex/API": "../services/development.html",
    "Security & DNS Audit": "../services/security.html",
    "Marketing, UTM & Ad Copy": "../services/marketing-automation.html",
    "Chrome Built-in AI & SEO": "../services/catalog/ai-search-optimization-geo.html",
    "CRM & Automation": "../services/marketing-automation.html",
    "SEO & Marketing": "../services/seo-evaluation.html",
    "Image, WebP & Core Web Vitals": "../services/performance.html",
}

GH = "https://aakashyadav296.github.io/wp-support-services/"


def tool_page(t, tools):
    slug, name = t["slug"], t["name"]
    title = f"{name} - Free Tool Review, Setup & Alternatives | The People Meet"
    meta = f"{t['tagline'][:120]} Pricing: {t['pricing_type']}. {t['free_tier_details'][:60]} Reviewed by The People Meet."
    url = f"{GH}ai-directory/tool/{slug}.html"
    svc = CAT_SERVICE.get(t["task_category"], "../services.html")
    tags = ", ".join(t.get("tags", [])[:6])
    alts = [x for x in tools if x["task_category"] == t["task_category"] and x["slug"] != slug][:3]

    alts_html = ""
    if alts:
        cards = "".join(
            f'<a class="alt-card" href="{a["slug"]}.html"><strong>{escape(a["name"])}</strong><span>{escape(a["pricing_type"])}</span></a>'
            for a in alts)
        alts_html = f'<h2>Alternatives to compare</h2><div class="alts">{cards}</div>'

    faqs = [
        (f"Is {name} really free?",
         f"{name} is listed as <strong>{t['pricing_type']}</strong>. {t['free_tier_details']} Nothing in this entry requires a paid SaaS seat to start."),
        ("What does it do?", t["tagline"]),
        (f"How do I set up {name}?",
         "Every tool in this directory has a genuinely usable free path - a self-hosted build, a free tier without a card, or an open-source licence. Our engineers can wire it into your WordPress site or CRM in 30 minutes if you would rather not run the setup yourself."),
        ("What are the alternatives?",
         (", ".join(escape(a["name"]) for a in alts) + " - all in the same category, all listed with their real pricing tier.")
         if alts else "Browse the full directory for same-category tools."),
        ("Who reviews these listings?",
         "Every entry is checked by The People Meet - a WordPress and marketing-automation practice that runs these tools in production. Commercial tools without a real free tier are declined."),
    ]
    faq_html = "".join(f"<h3>{escape(q)}</h3><p>{a}</p>" for q, a in faqs)
    faq_ld = json.dumps({
        "@context": "https://schema.org", "@type": "FAQPage",
        "mainEntity": [{"@type": "Question", "name": q,
                        "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", a)}}
                       for q, a in faqs]})
    sw_ld = json.dumps({
        "@context": "https://schema.org", "@type": "SoftwareApplication",
        "name": name, "description": t["tagline"], "url": t["url"],
        "applicationCategory": t["task_category"],
        "isAccessibleForFree": "Free" in t["pricing_type"],
        "featureList": t.get("tags", []),
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
        "review": {"@type": "Review", "author": {"@type": "Organization", "name": "The People Meet"},
                   "reviewRating": {"@type": "Rating", "ratingValue": "5"}}})

    repo_dd = ""
    if t.get("github_repo"):
        repo_dd = (f"<dt>Source code</dt><dd><a href=\"{t['github_repo']}\" target=\"_blank\" "
                   f"rel=\"noopener noreferrer\">{escape(t['github_repo'])}</a></dd>")

    # ai-directory/tool/ is TWO levels under the project root -> ../../css, ../css/directory.css
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(meta)}">
<link rel="canonical" href="{url}">
<meta name="robots" content="index,follow">
<meta property="og:type" content="article">
<meta property="og:title" content="{escape(name)} - Free Tool Review">
<meta property="og:description" content="{escape(meta)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="../../css/style.css?v=20261201f"><link rel="stylesheet" href="../../css/support.css?v=20261201f">
<link rel="stylesheet" href="../../css/nav.css?v=20261201f">
<link rel="stylesheet" href="../../css/cookie.css?v=20261201f">
<link rel="stylesheet" href="../../css/popup.css?v=20261203d">
<link rel="stylesheet" href="../css/directory.css?v=20261203d">
<script type="application/ld+json">{sw_ld}</script>
<script type="application/ld+json">{faq_ld}</script>
<style>
.tool-wrap{{max-width:820px;margin:0 auto;padding:24px 20px 60px}}
.tool-crumb{{font-size:13px;margin-bottom:14px}}
.tool-crumb a{{color:var(--accent,#0071e3);text-decoration:none}}
.tool-hero{{border:1px solid var(--border,#e5e7eb);border-radius:16px;padding:26px;background:var(--card,#fff);margin-bottom:22px}}
.tool-hero .icon{{font-size:44px;line-height:1}}
.tool-hero h1{{font-size:clamp(22px,1.6rem + 1.6vw,34px);margin:10px 0 8px;letter-spacing:-.02em}}
.tool-hero .tagline{{font-size:16px;color:var(--muted-foreground,#4b5563);line-height:1.55;margin:0 0 14px}}
.tool-badges{{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}}
.tool-kv{{display:grid;grid-template-columns:120px 1fr;gap:6px 14px;font-size:14px;margin:16px 0}}
.tool-kv dt{{color:var(--muted-foreground,#6b7280)}}
.tool-kv dd{{margin:0}}
.tool-actions{{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}}
.tool-actions .btn{{display:inline-block;padding:11px 20px;border-radius:980px;font-size:14px;font-weight:600;text-decoration:none}}
.btn-primary{{background:var(--accent,#0071e3);color:#fff}}
.btn-ghost{{border:1px solid var(--border,#d1d5db);color:var(--foreground,#111827)}}
.alts{{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin:12px 0 24px}}
.alt-card{{display:block;border:1px solid var(--border,#e5e7eb);border-radius:10px;padding:12px 14px;text-decoration:none;color:var(--foreground,#111827)}}
.alt-card span{{display:block;font-size:12px;color:var(--muted-foreground,#6b7280);margin-top:4px}}
.tool-faq h2{{font-size:22px;margin:26px 0 10px}}
.tool-faq h3{{font-size:16px;margin:18px 0 6px}}
.tool-faq p{{font-size:14.5px;line-height:1.6;margin:0 0 10px}}
.tool-bridge{{border:1px solid var(--border,#e5e7eb);border-radius:12px;padding:18px;margin:24px 0;background:var(--card,#fff)}}
.tool-bridge a{{color:var(--accent,#0071e3);font-weight:600}}
</style></head>
<body>
<nav id="tpm-nav" class="tpm-nav" aria-label="Main navigation"></nav>
<script src="../../js/nav.js?v=20261203c"></script>
<div class="tool-wrap">
<nav class="tool-crumb" aria-label="Breadcrumb"><a href="../../index.html">Home</a> / <a href="../index.html">AI Tools Directory</a> / <span>{escape(t["task_category"])}</span> / <span>{escape(name)}</span></nav>
<div class="tool-hero">
  <div class="icon" aria-hidden="true">{t.get("icon", "[tool]")}</div>
  <h1>{escape(name)}</h1>
  <p class="tagline">{escape(t["tagline"])}</p>
  <div class="tool-badges">
    <span class="dir-badge" style="background:#e8f7ee;color:#1b8a4b;">{escape(t["pricing_type"])}</span>
    <span class="dir-badge" style="background:#eef2ff;color:#4353c7;">{escape(t["task_category"])}</span>
    <span class="dir-badge" style="background:#f3f4f6;color:#4b5563;">Added {t["release_date"]}</span>
  </div>
  <dl class="tool-kv">
    <dt>Free tier</dt><dd>{escape(t["free_tier_details"])}</dd>
    <dt>Tags</dt><dd>{escape(tags)}</dd>
    <dt>Official site</dt><dd><a href="{t["url"]}" target="_blank" rel="noopener noreferrer">{escape(t["url"])}</a></dd>
    {repo_dd}
  </dl>
  <div class="tool-actions">
    <a class="btn btn-primary" href="{t["url"]}" target="_blank" rel="noopener noreferrer">Visit {escape(name)} &#8599;</a>
    <a class="btn btn-ghost" href="../index.html">Back to directory</a>
  </div>
</div>

{alts_html}

<section class="tool-faq">
<h2>{escape(name)}: what to know</h2>
{faq_html}
</section>

<div class="tool-bridge">
<p style="margin:0 0 8px;"><strong>Want this wired into your WordPress site or CRM?</strong> Our engineers install, configure and monitor these tools for you - 30-minute response, 24/7, with a written scope before any billable work starts.</p>
<p style="margin:0"><a href="{svc}">Related service &#8594;</a> &middot; <a href="https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com" target="_blank" rel="noopener">Teams chat</a> &middot; <a href="../../contact.html">Free diagnosis</a></p>
</div>
</div>
<footer class="footer"><div class="container"><div class="footer-bottom">&copy; 2026 The People Meet &middot; <a href="https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com" target="_blank" rel="noopener">Connect on Teams</a></div></div></footer>
<div class="legal-bar" style="text-align:center;padding:12px;font-size:13px;background:#f5f5f7;"><a href="../../privacy-policy.html">Privacy Policy</a> &middot; <a href="../../terms.html">Terms</a> &middot; <a href="../../gdpr.html">GDPR</a> &middot; <a href="../../author.html">About</a></div>
<script src="../../js/safe-dom.js?v=20261203d"></script>
<script src="../../js/cookie.js?v=20261201f"></script>
</body></html>
'''


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_ROOT)
    data = root / "ai-directory" / "data" / "tools.json"
    tools = json.loads(data.read_text(encoding="utf-8"))
    outdir = root / "ai-directory" / "tool"
    outdir.mkdir(parents=True, exist_ok=True)
    for t in tools:
        (outdir / f"{t['slug']}.html").write_text(tool_page(t, tools), encoding="utf-8")
    print(f"wrote {len(tools)} pages -> {outdir}")

    sm = root / "sitemap.xml"
    t_xml = sm.read_text(encoding="utf-8")
    added = 0
    for x in tools:
        u = f"{GH}ai-directory/tool/{x['slug']}.html"
        if u not in t_xml:
            t_xml = t_xml.replace(
                "</urlset>",
                f'<url><loc>{u}</loc><lastmod>2026-12-03</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url></urlset>')
            added += 1
    sm.write_text(t_xml, encoding="utf-8")
    total = len(re.findall(r"<loc>", t_xml))
    print(f"sitemap: +{added} tool urls, total {total}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
