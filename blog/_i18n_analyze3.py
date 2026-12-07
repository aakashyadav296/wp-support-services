import re, os, glob
from collections import Counter
from html.parser import HTMLParser

D = r"C:\Users\AAKASH\AakashIncomeEngine\output\services_site_deploy\blog"
posts = sorted(p for p in glob.glob(os.path.join(D, "*.html")) if not p.endswith("index.html"))

texts = Counter()           # visible text strings -> post count
tags = Counter()
btn_texts = Counter()

for p in posts:
    html = open(p, encoding="utf-8").read()
    # tags
    for m in re.findall(r'<span class="blog-tag">([^<]*)</span>', html):
        tags[m.strip()] += 1
    # button/CTA link texts
    for m in re.findall(r'<a[^>]*class="[^"]*(?:btn|teams-btn)[^"]*"[^>]*>(.*?)</a>', html, re.S):
        btn_texts[re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", m)).strip()] += 1
    # all visible text nodes via simple tag strip per element-ish chunks
    body = html.split("<body>", 1)[1]
    # remove script/style blocks
    body = re.sub(r"<script.*?</script>", "", body, flags=re.S)
    body = re.sub(r"<style.*?</style>", "", body, flags=re.S)
    for m in re.findall(r">([^<>]{3,200})<", body):
        t = re.sub(r"\s+", " ", m).strip()
        if t and not re.match(r"^[\s\d\W]*$", t):
            texts[t] += 1

print("== blog-tag values (%d unique) ==" % len(tags))
for k, v in tags.most_common(30): print(f"  {v:3d}  {k}")
print()
print("== btn/teams-btn texts ==")
for k, v in btn_texts.most_common(30): print(f"  {v:3d}  {k}")
print()
print("== visible strings in >=5 posts (excluding obvious body terms), top 60 ==")
shown = 0
for k, v in texts.most_common(400):
    if v < 5: break
    # skip long body-like sentences
    if len(k) > 60: continue
    print(f"  {v:3d}  {k}")
    shown += 1
    if shown > 60: break