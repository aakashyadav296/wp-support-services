import re, os, glob, json
from collections import Counter

D = r"C:\Users\AAKASH\AakashIncomeEngine\output\services_site_deploy\blog"
posts = sorted(glob.glob(os.path.join(D, "*.html")))
posts = [p for p in posts if not p.endswith("index.html")]

def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s)

h1s = Counter()
metas = Counter()
cta_h3 = Counter()
cta_btns = Counter()
gdpr = Counter()
back = Counter()
related_blocks = Counter()
byline = Counter()

for p in posts:
    html = open(p, encoding="utf-8").read()
    for m in re.findall(r"<h1[^>]*>(.*?)</h1>", html, re.S):
        h1s[strip_tags(m).strip()[:80]] += 1
    for m in re.findall(r'<div class="meta"[^>]*>(.*?)</div>', html, re.S):
        metas[strip_tags(m).strip()[:120]] += 1
    for m in re.findall(r'<p class="byline"[^>]*>(.*?)</p>', html, re.S):
        byline[strip_tags(m).strip()[:120]] += 1
    for m in re.findall(r'<a href="\.\./blog/"[^>]*>(.*?)</a>', html, re.S):
        back[strip_tags(m).strip()] += 1
    # cta-box blocks: capture inner html
    for m in re.findall(r'<div class="cta-box"[^>]*>(.*?)</div>', html, re.S):
        # heading
        for h in re.findall(r"<h3[^>]*>(.*?)</h3>", m, re.S):
            cta_h3[strip_tags(h).strip()[:100]] += 1
        for b in re.findall(r'class="btn[^"]*"[^>]*>(.*?)</a>', m, re.S):
            cta_btns[strip_tags(b).strip()[:80]] += 1
        if "GDPR" in strip_tags(m):
            for g in re.findall(r"<p[^>]*>(.*?GDPR.*?)</p>", strip_tags(m), re.S):
                gdpr[g.strip()[:200]] += 1

print("== H1 sample (top 8 of %d unique) ==" % len(h1s))
for k, v in h1s.most_common(8): print(f"  {v:3d}  {k}")
print("== BACK LINK ==", dict(back))
print("== META variants (%d unique) ==" % len(metas))
for k, v in metas.most_common(10): print(f"  {v:3d}  {k}")
print("== BYLINE variants (%d unique) ==" % len(byline))
for k, v in byline.most_common(10): print(f"  {v:3d}  {k}")
print("== CTA h3 (%d unique) ==" % len(cta_h3))
for k, v in cta_h3.most_common(25): print(f"  {v:3d}  {k}")
print("== CTA buttons (%d unique) ==" % len(cta_btns))
for k, v in cta_btns.most_common(25): print(f"  {v:3d}  {k}")
print("== GDPR footnotes (%d unique) ==" % len(gdpr))
for k, v in gdpr.most_common(10): print(f"  {v:3d}  {k}")