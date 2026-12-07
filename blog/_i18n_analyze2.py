import re, os, glob
from collections import Counter

D = r"C:\Users\AAKASH\AakashIncomeEngine\output\services_site_deploy\blog"
posts = sorted(p for p in glob.glob(os.path.join(D, "*.html")) if not p.endswith("index.html"))

def norm(s):
    s = re.sub(r"\s+", " ", s).strip()
    return s

conv = Counter()
cta = Counter()
for p in posts:
    html = open(p, encoding="utf-8").read()
    for m in re.findall(r'<div class="conversion-bridge".*?</div>', html, re.S):
        conv[norm(m)] += 1
    for m in re.findall(r'<div class="cta-box".*?</div>', html, re.S):
        cta[norm(m)] += 1

print("== conversion-bridge full variants: %d ==" % len(conv))
for k, v in conv.most_common(5):
    print(f"  x{v} len={len(k)}")
    print("   ", k[:600])
    print()
print("== cta-box full variants: %d ==" % len(cta))
for k, v in cta.most_common(6):
    print(f"  x{v} len={len(k)}")
    print("   ", k[:400])
    print()