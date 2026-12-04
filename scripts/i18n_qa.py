"""RelyStack i18n global QA suite (Python port of tests/i18n-global.spec.js).
Writes I18N_GLOBAL_TEST_REPORT.md at the repo root.

Phases:
  1. Dictionary completeness: 100% key parity, no empty strings, placeholder parity
  2. Locale/timezone auto-detection (spoofed contexts)
  3. RTL layout & overflow audit for ar-AE (desktop + mobile)
  4. Form & PayPal value preservation + gclid capture
  5. SEO hreflang validation (self + x-default + HTTP 200 targets)
"""
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
LOCALES = ROOT / "locales"
SITE = "https://aakashyadav296.github.io/wp-support-services/"
ALL_LOCALES = ["en-US", "en-GB", "de-DE", "fr-FR", "es-ES", "es-419", "pt-BR", "ar-AE", "hi-IN", "ja-JP", "en-SG"]
TIMEZONE_MAP = [
    ("en-US", "America/New_York"), ("en-GB", "Europe/London"), ("de-DE", "Europe/Berlin"),
    ("fr-FR", "Europe/Paris"), ("es-ES", "Europe/Madrid"), ("es-419", "America/Mexico_City"),
    ("pt-BR", "America/Sao_Paulo"), ("ar-AE", "Asia/Dubai"), ("hi-IN", "Asia/Kolkata"),
    ("ja-JP", "Asia/Tokyo"), ("en-SG", "Asia/Singapore"),
]
REPORT = ROOT / "I18N_GLOBAL_TEST_REPORT.md"

results = []  # (phase, name, ok, detail)


def record(phase, name, ok, detail=""):
    results.append((phase, name, ok, detail))
    print(f"  {'PASS' if ok else 'FAIL'}  {name}" + (f"  [{detail}]" if detail and not ok else ""))


def flatten(obj, prefix=""):
    out = []
    for k, v in obj.items():
        key = f"{prefix}.{k}" if prefix else k
        if isinstance(v, dict) and not isinstance(v, list):
            out.extend(flatten(v, key))
        else:
            out.append((key, v))
    return out


def phase1():
    print("\n=== Phase 1: Dictionary completeness ===")
    master = json.loads((LOCALES / "en-US.json").read_text(encoding="utf-8"))
    master_pairs = flatten(master)
    master_keys = [k for k, _ in master_pairs]
    master_map = dict(master_pairs)
    for locale in ALL_LOCALES:
        f = LOCALES / f"{locale}.json"
        if not f.exists():
            record(1, f"{locale}: file exists", False, "missing file")
            continue
        try:
            d = json.loads(f.read_text(encoding="utf-8"))
        except Exception as e:
            record(1, f"{locale}: valid JSON", False, str(e)[:80])
            continue
        pairs = flatten(d)
        keys = [k for k, _ in pairs]
        missing = [k for k in master_keys if k not in keys]
        extra = [k for k in keys if k not in master_keys]
        empty = [k for k, v in pairs if v == "" or v is None]
        obj = [k for k, v in pairs if "[object Object]" in str(v)]
        var_lost = []
        for k, v in pairs:
            want = set(re.findall(r"\{\{(\w+)\}\}", str(master_map.get(k, ""))))
            got = set(re.findall(r"\{\{(\w+)\}\}", str(v)))
            if want - got:
                var_lost.append(f"{k}:{sorted(want - got)}")
        ok = not (missing or extra or empty or obj or var_lost)
        detail = "; ".join(filter(None, [
            f"missing={missing[:3]}" if missing else "",
            f"extra={extra[:3]}" if extra else "",
            f"empty={empty[:3]}" if empty else "",
            f"obj={obj[:3]}" if obj else "",
            f"vars={var_lost[:3]}" if var_lost else "",
        ]))
        record(1, f"{locale}: parity + placeholders ({len(keys)} keys)", ok, detail)


def phase2(pw):
    print("\n=== Phase 2: Locale & timezone auto-detection ===")
    browser = pw.chromium.launch(headless=True, args=["--no-sandbox"])
    for locale, tz in TIMEZONE_MAP:
        ctx = browser.new_context(locale=locale.replace("_", "-").lower(), timezone_id=tz,
                                  viewport={"width": 1440, "height": 900})
        pg = ctx.new_page()
        try:
            pg.goto(SITE, wait_until="load", timeout=60000)
            pg.wait_for_timeout(2500)
            st = pg.evaluate("() => ({lang: document.documentElement.lang, i18n: window.RelyStackI18N ? window.RelyStackI18N.getLocale() : null})")
            if locale.startswith("en"):
                ok = st["i18n"] is None or st["i18n"].startswith("en")
            else:
                ok = st["i18n"] == locale and st["lang"] == locale.split("-")[0]
            record(2, f"{tz} -> {locale}", ok, f"got {st}")
        except Exception as e:
            record(2, f"{tz} -> {locale}", False, str(e)[:90])
        finally:
            ctx.close()
    browser.close()


def phase3(pw):
    print("\n=== Phase 3: RTL layout audit (ar-AE) ===")
    browser = pw.chromium.launch(headless=True, args=["--no-sandbox"])
    for w, h in [(1440, 900), (390, 844)]:
        ctx = browser.new_context(locale="ar", timezone_id="Asia/Dubai", viewport={"width": w, "height": h})
        pg = ctx.new_page()
        try:
            pg.goto(SITE + "?lang=ar-AE", wait_until="load", timeout=60000)
            pg.wait_for_timeout(3000)
            m = pg.evaluate("""() => ({
                dir: document.documentElement.getAttribute('dir'),
                lang: document.documentElement.lang,
                overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                rtlCss: !!document.getElementById('i18n-rtl-css')
            })""")
            ok = (m["dir"] == "rtl" and m["lang"] == "ar" and m["rtlCss"]
                  and m["overflowX"] <= 0)
            record(3, f"ar-AE {w}x{h}: dir=rtl, overflow<=0", ok, str(m))
        except Exception as e:
            record(3, f"ar-AE {w}x{h}", False, str(e)[:90])
        finally:
            ctx.close()
    browser.close()


def phase4(pw):
    print("\n=== Phase 4: gclid capture & PayPal decimal preservation ===")
    browser = pw.chromium.launch(headless=True, args=["--no-sandbox"])
    for locale in ["de-DE", "fr-FR", "es-419", "pt-BR", "hi-IN", "ar-AE", "ja-JP"]:
        ctx = browser.new_context(locale=locale.split("-")[0], timezone_id="UTC",
                                  viewport={"width": 1440, "height": 900})
        pg = ctx.new_page()
        try:
            pg.goto(SITE + f"lp/emergency-wordpress-fix.html?lang={locale}&gclid=E2E_{locale}&utm_source=e2e",
                    wait_until="load", timeout=60000)
            pg.wait_for_timeout(2500)
            m = pg.evaluate("""() => {
                const stored = localStorage.getItem('wps_gclid') || localStorage.getItem('gclid') || '';
                const inputs = Array.from(document.querySelectorAll('input[name=gclid], input[data-gclid]')).map(i => i.value).filter(Boolean);
                const prices = Array.from(document.querySelectorAll('[data-price], [data-tier-price]')).map(el => el.getAttribute('data-price') || el.getAttribute('data-tier-price')).filter(Boolean);
                return {stored, inputs, prices, locale: window.RelyStackI18N ? window.RelyStackI18N.getLocale() : null};
            }""")
            gclid_ok = bool(m["stored"] or m["inputs"]) and ("E2E_" + locale) in (m["stored"] or " ".join(m["inputs"]))
            decimal_ok = all("," not in p for p in m["prices"])
            record(4, f"{locale}: gclid captured", gclid_ok, str(m["stored"])[:40] + " inputs=" + str(len(m["inputs"])))
            record(4, f"{locale}: PayPal prices use dot decimal", decimal_ok, str(m["prices"][:4]))
        except Exception as e:
            record(4, f"{locale}", False, str(e)[:90])
        finally:
            ctx.close()
    browser.close()


def phase5(pw):
    print("\n=== Phase 5: SEO hreflang validation ===")
    browser = pw.chromium.new_context() if False else pw.chromium.launch(headless=True, args=["--no-sandbox"])
    ctx = browser.new_context()
    req = ctx.request
    pages = ["", "blog/index.html", "services.html", "pricing.html",
             "lp/emergency-wordpress-fix.html", "lp/hpos-migration.html",
             "lp/eaa-accessibility.html", "lp/ai-search-optimization-geo.html"]
    for p in pages:
        url = SITE + p
        try:
            r = req.get(url, timeout=30000)
            if r.status != 200:
                record(5, f"{p or 'index'}: page 200", False, f"HTTP {r.status}")
                continue
            html = r.text()
            tags = re.findall(r'<link[^>]*rel="alternate"[^>]*hreflang="([^"]*)"[^>]*href="([^"]*)"', html)
            has_xdefault = any(t[0] == "x-default" for t in tags)
            count_ok = len(tags) >= 12
            record(5, f"{p or 'index'}: >=12 hreflang + x-default ({len(tags)} tags)",
                   count_ok and has_xdefault, f"x-default={has_xdefault}")
            static_targets = [h for _, h in tags if "?lang=" not in h]
            bad = []
            seen = set()
            for href in static_targets:
                if href in seen:
                    continue
                seen.add(href)
                rr = req.get(href, timeout=30000)
                if rr.status >= 400:
                    bad.append(f"{href}:{rr.status}")
            record(5, f"{p or 'index'}: all static hreflang targets 200", not bad, str(bad[:3]))
        except Exception as e:
            record(5, f"{p or 'index'}", False, str(e)[:90])
    browser.close()


def write_report():
    total = len(results)
    passed = sum(1 for _, _, ok, _ in results if ok)
    lines = [
        "# RelyStack i18n Global Test Report",
        "",
        f"**Result: {passed}/{total} PASS** — {len(ALL_LOCALES)} locales, "
        f"{len(TIMEZONE_MAP)} timezones, RTL audit, gclid/PayPal preservation, hreflang.",
        "",
        "| Phase | Test | Result | Detail |",
        "|---|---|---|---|",
    ]
    for phase, name, ok, detail in results:
        lines.append(f"| {phase} | {name} | {'✅ PASS' if ok else '❌ FAIL'} | {detail[:120]} |")
    lines += ["", "---", f"*Generated by scripts/i18n_qa.py — re-run with `python scripts/i18n_qa.py`*", ""]
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"\nReport written: {REPORT} ({passed}/{total} PASS)")


def main():
    with sync_playwright() as pw:
        phase1()
        phase2(pw)
        phase3(pw)
        phase4(pw)
        phase5(pw)
    write_report()
    failed = [r for r in results if not r[2]]
    if failed:
        print(f"\n{len(failed)} FAILURES:")
        for ph, n, _, d in failed:
            print(f"  P{ph} {n}: {d[:100]}")
        sys.exit(1)


if __name__ == "__main__":
    main()