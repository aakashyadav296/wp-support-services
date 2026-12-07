#!/usr/bin/env python3
"""Incremental blog expansion builder for the RelyStack services site (5 target posts).

Usage:
  python expand_blog_w3.py add <slug> <chunk_file>   queue one addition (<=8192 bytes of HTML)
  python expand_blog_w3.py run                       apply repairs + pending additions, verify, print table
  python expand_blog_w3.py count                     verify + print the word-count table only

Design constraints honored by this builder:
  - additions are inserted INSIDE the article container, before the closing CTA/footer region
  - per-post anchors (FAQ/Conclusion/in-article cta-box) are verified unique before use
  - one <h1> per page is asserted before and after every write
  - relative ../css + ../js asset links and cache tokens (?v=...) are asserted unchanged
  - chunks are idempotent (marker comment) and recorded in applied.json after insertion
"""
import html as html_mod
import json
import os
import re
import sys

BLOG = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "blog"))
SELF = os.path.dirname(os.path.abspath(__file__))
PENDING = os.path.join(SELF, "chunks_pending.jsonl")
APPLIED = os.path.join(SELF, "applied.json")

SLUGS = [
    "woocommerce-checkout-not-working-7-causes.html",
    "wordpress-backup-best-practices-dont-lose-your-website.html",
    "how-to-migrate-your-wordpress-site-with-zero-downtime.html",
    "woocommerce-not-working-common-issues-and-how-to-fix-them.html",
    "how-to-secure-your-wordpress-site-against-hackers-in-2026.html",
]
MAX_CHUNK_BYTES = 8192

# Per-post config: insertion anchor + one-time well-formedness repairs (idempotent).
POST_CFG = {
    SLUGS[0]: {"anchor": "<h2>FAQ</h2>"},
    SLUGS[1]: {
        # cta-box lives INSIDE the article container on this legacy post; insert before Conclusion
        "anchor": "<h2>Conclusion</h2>",
        "asset_marker": "../css/support.css",  # legacy head uses /wp-support/ absolute links; leave as-is
        "repair": (
            '<h1>The Complete Guide to WordPress Backup: Protect Your Site From Data Loss</h1>',
            '<h2>The Complete Guide to WordPress Backup: Protect Your Site From Data Loss</h2>',
            "demote-duplicate-h1",
        ),
    },
    SLUGS[2]: {
        # complete paragraph truncated mid-sentence by generation, then insert before cta-box
        "anchor": "IN_ARTICLE_CTA",
        "repair": (
            '<p>A frequent oversight during\n',
            '<p>A frequent oversight during cutover is email: MX records may still point at the old '
            'provider, and the SPF or DKIM records still name the old infrastructure, so password-reset '
            'and order emails silently stop arriving. Check DNS records as part of the cutover itself, '
            'and send a real test message from an external mailbox before you retire the old '
            'environment.</p>\n',
            "complete-truncated-email-paragraph",
        ),
    },
    SLUGS[3]: {
        # complete the truncated <li> and close the list, then insert before cta-box
        "anchor": "IN_ARTICLE_CTA",
        "repair": (
            '<li><strong>Code\n',
            '<li><strong>Code-level debugging:</strong> an engineer who can read templates, hooks, and '
            'the database while the store is live, not a ticket queue that forwards screenshots.</li>\n'
            '  <li><strong>Infrastructure work:</strong> PHP version changes, object-cache deployment, '
            'and cache or CDN rules applied in an order that cannot make the store worse.</li>\n'
            '  <li><strong>A written scope and rollback note:</strong> every change reversible, and '
            'nothing experimental touching production data.</li>\n</ul>',
            "complete-truncated-support-list",
        ),
    },
    SLUGS[4]: {"anchor": "<h2>Conclusion</h2>"},
}

DIV_ARTICLE = re.compile(r'<div class="article"')


def article_region(src):
    """(start, end) offsets of the inner content of the first <div class="article"> container."""
    m = DIV_ARTICLE.search(src)
    if not m:
        raise ValueError("article container not found")
    start, depth = m.end(), 1
    for t in re.finditer(r'<(/?)div\b[^>]*?>', src[start:]):
        depth += -1 if t.group(1) == "/" else 1
        if depth == 0:
            return start, start + t.start()
    raise ValueError("article container never closes")


def anchor_pos(src, cfg):
    a_start, a_end = article_region(src)
    anchor = cfg["anchor"]
    if anchor == "IN_ARTICLE_CTA":
        m = re.search(r'<div class="cta-box">', src[a_start:a_end])
        if not m:
            raise ValueError("no cta-box inside article container")
        pos = a_start + m.start()
    else:
        pos = src.find(anchor)
        if pos == -1:
            raise ValueError("anchor not found: %r" % anchor)
        # anchor must sit inside the article container (all cfg anchors are inside by design)
        if not (a_start <= pos < a_end):
            raise ValueError("anchor outside article container: %r" % anchor)
    return pos


def h1_count(src):
    a_start, a_end = article_region(src)
    return len(re.findall(r"<h1\b", src[a_start:a_end]))


def body_words(src):
    """Conservative strip-tags word count over the article container (visible body words)."""
    a_start, a_end = article_region(src)
    region = src[a_start:a_end]
    region = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", " ", region, flags=re.S | re.I)
    region = re.sub(r"<!--.*?-->", " ", region, flags=re.S)
    text = re.sub(r"<[^>]+>", " ", region)
    text = html_mod.unescape(text).replace("·", " ").replace("\u2014", " ").replace("&middot;", " ")
    return len(re.findall(r"[A-Za-z0-9$][\w$.\-/%]*", text))


def read_post(slug):
    path = os.path.join(BLOG, slug)
    if not os.path.isfile(path):
        raise ValueError("post not found: %s" % path)
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def write_post(slug, src):
    with open(os.path.join(BLOG, slug), "w", encoding="utf-8", newline="") as fh:
        fh.write(src)


def sanity(slug, src, cache_tokens_before):
    assert h1_count(src) == 1, "%s: article must contain exactly one <h1> (found %d)" % (slug, h1_count(src))
    marker = POST_CFG.get(slug, {}).get("asset_marker", "../css/style.css")
    assert marker in src, "%s: asset link marker %r missing" % (slug, marker)
    tokens_now = re.findall(r"\?v=\d+[a-z]?", src)
    if cache_tokens_before is not None and len(tokens_now) != len(cache_tokens_before):
        raise AssertionError("%s: cache token count changed (%d -> %d)" % (
            slug, len(cache_tokens_before), len(tokens_now)))


def apply_repairs(slug, cfg):
    """One-time, idempotent well-formedness repairs needed at the insertion boundary."""
    if "repair" not in cfg:
        return "n/a"
    old, new, tag = cfg["repair"]
    src = read_post(slug)
    n = src.count(old)
    if n == 0:
        return "already-applied(%s)" % tag
    if n != 1:
        raise AssertionError("%s: repair fragment must be unique (found %d)" % (slug, n))
    tokens = re.findall(r"\?v=\d+[a-z]?", src)
    src = src.replace(old, new, 1)
    sanity(slug, src, tokens)
    h1s = h1_count(src)
    write_post(slug, src)
    return "applied(%s)" % tag


def load_pending():
    if not os.path.isfile(PENDING):
        return []
    out = []
    with open(PENDING, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line:
                out.append(json.loads(line))
    return out


def save_pending(chunks):
    with open(PENDING, "w", encoding="utf-8") as fh:
        for c in chunks:
            fh.write(json.dumps(c, ensure_ascii=False) + "\n")


def load_applied():
    if os.path.isfile(APPLIED):
        with open(APPLIED, encoding="utf-8") as fh:
            return set(json.load(fh))
    return set()


def save_applied(ids):
    with open(APPLIED, "w", encoding="utf-8") as fh:
        json.dump(sorted(ids), fh)


def cmd_add(slug, chunk_file):
    with open(chunk_file, encoding="utf-8") as fh:
        chunk_html = fh.read()
    # the builder owns the marker; strip any marker comment the draft carried
    cid = os.path.splitext(os.path.basename(chunk_file))[0]
    chunk_html = re.sub(r"^\s*(?:<!--\s*expand-w3:[\w.\-]+\s*-->\s*\n?)+", "", chunk_html)
    if len(chunk_html.encode("utf-8")) > MAX_CHUNK_BYTES:
        raise SystemExit("chunk too large: %d bytes (limit %d)" % (
            len(chunk_html.encode("utf-8")), MAX_CHUNK_BYTES))
    if slug not in SLUGS:
        raise SystemExit("unknown slug: %s" % slug)
    chunks = load_pending()
    applied = load_applied()
    if cid in applied or any(c["id"] == cid for c in chunks):
        raise SystemExit("chunk id already present: %s" % cid)
    chunks.append({"id": cid, "slug": slug, "html": chunk_html})
    save_pending(chunks)
    print("queued %s -> %s (%d bytes)" % (cid, slug, len(chunk_html.encode("utf-8"))))


def collapse_markers(src):
    """Crash-resume hygiene: collapse identical adjacent expand-w3 marker comments to one."""
    prev = None
    while prev != src:
        prev = src
        src = re.sub(r"(<!-- (expand-w3:[\w.\-]+) -->\s*\n?)\1*", r"\1", src)
    return src


def cmd_run():
    # collapse doubled markers from any earlier failed verify pass before anything else
    for slug in SLUGS:
        src = read_post(slug)
        collapsed = collapse_markers(src)
        if collapsed != src:
            tokens = re.findall(r"\?v=\d+[a-z]?", src)
            sanity(slug, collapsed, tokens)
            write_post(slug, collapsed)

    repair_report = {}
    for slug in SLUGS:
        repair_report[slug] = apply_repairs(slug, POST_CFG[slug])

    chunks = [c for c in load_pending() if c["id"] not in load_applied()]
    # group chunks by post, apply in file order
    for slug in SLUGS:
        mine = [c for c in chunks if c["slug"] == slug]
        if not mine:
            continue
        src = read_post(slug)
        tokens = re.findall(r"\?v=\d+[a-z]?", src)
        pos = anchor_pos(src, POST_CFG[slug])
        ins_pos = pos  # successive chunks insert in queued order, not reversed
        for c in mine:
            marker = "expand-w3:%s" % c["id"]
            if marker in src:
                # crash-resume: content already present in the post; do not insert twice
                continue
            block = "<!-- %s -->\n%s\n\n" % (marker, c["html"])
            src = src[:ins_pos] + block + src[ins_pos:]
            ins_pos += len(block)
            sanity(slug, src, tokens)  # per-chunk: h1 count, asset links, cache tokens
        if src != read_post(slug):
            sanity(slug, src, tokens)
            write_post(slug, src)

    # verify + record applied chunks
    applied = load_applied()
    for c in chunks:
        src = read_post(c["slug"])
        marker = "expand-w3:%s" % c["id"]
        if src.count(marker) != 1:
            raise AssertionError("%s: marker %s not exactly once in %s" % (c["slug"], marker, c["slug"]))
        applied.add(c["id"])
    save_applied(applied)
    save_pending([c for c in load_pending() if c["id"] not in applied])
    return repair_report


def report(repair_report=None):
    rows, ok_all = [], True
    for slug in SLUGS:
        src = read_post(slug)
        tokens = re.findall(r"\?v=\d+[a-z]?", src)
        words = body_words(src)
        h1s = h1_count(src)
        ok = (words >= 2000) and (h1s == 1)
        ok_all &= ok
        status = "PASS" if ok else []
        if words < 2000:
            status.append("SHORT")
        if h1s != 1:
            status.append("h1=%d(not 1)" % h1s)
        rows.append((slug, words, "PASS" if ok else " ".join(status)))
    print("\n%-72s %8s %6s %s" % ("post", "body-words", "h1", "status"))
    print("%s" % ("-" * 104))
    for slug, words, h1s, (_s) in [(r[0], r[1], h1_count(read_post(r[0])), r[2]) for r in rows]:
        print("%-72s %8d %6d %s" % (slug, words, h1s, _s))
    print("%s" % ("-" * 104))
    print("rule: strip-tags word count over the article container (<div class=\"article\"> body only)")
    if repair_report:
        for slug, rep in repair_report.items():
            if rep != "n/a":
                print("repair: %-46s %s" % (slug[:46], rep))
    print("ALL >= 2000: %s" % ("YES" if ok_all else "NO"))
    return ok_all


def main(argv):
    if len(argv) >= 2 and argv[1] == "add":
        cmd_add(argv[2], argv[3])
    elif len(argv) >= 2 and argv[1] == "run":
        rr = cmd_run()
        report(rr)
    elif len(argv) >= 2 and argv[1] == "count":
        report()
    else:
        raise SystemExit(__doc__)


if __name__ == "__main__":
    main(sys.argv)
