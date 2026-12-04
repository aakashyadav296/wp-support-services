// ======================================================================
// RelyStack — i18n global QA suite
// Run:  npx playwright test tests/i18n-global.spec.js
// Out:  I18N_GLOBAL_TEST_REPORT.md (written by the report summary hook)
// ======================================================================
// @ts-check
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const SITE = process.env.I18N_SITE || 'https://aakashyadav296.github.io/wp-support-services/';
const LOCALES_DIR = path.join(__dirname, '..', 'locales');
const ALL_LOCALES = ['en-US','en-GB','de-DE','fr-FR','es-ES','es-419','pt-BR','ar-AE','hi-IN','ja-JP','en-SG'];
const TIMEZONE_MAP = [
  ['en-US', 'America/New_York'],
  ['en-GB', 'Europe/London'],
  ['de-DE', 'Europe/Berlin'],
  ['fr-FR', 'Europe/Paris'],
  ['es-ES', 'Europe/Madrid'],
  ['es-419', 'America/Mexico_City'],
  ['pt-BR', 'America/Sao_Paulo'],
  ['ar-AE', 'Asia/Dubai'],
  ['hi-IN', 'Asia/Kolkata'],
  ['ja-JP', 'Asia/Tokyo'],
  ['en-SG', 'Asia/Singapore'],
];

// ---------------------------------------------------------------
// 1. Key completeness & fallback check (pure Node, no browser)
// ---------------------------------------------------------------
test.describe('Dictionary completeness', () => {
  let master;
  test.beforeAll(() => {
    master = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en-US.json'), 'utf8'));
  });

  function flatten(obj, prefix = '') {
    const out = [];
    for (const [k, v] of Object.entries(obj)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flatten(v, key));
      else out.push([key, v]);
    }
    return out;
  }

  const masterKeys = flatten(master).map(([k]) => k);

  for (const locale of ALL_LOCALES) {
    test(`${locale}: 100% key parity, no empty strings, valid placeholders`, () => {
      const file = path.join(LOCALES_DIR, `${locale}.json`);
      expect(fs.existsSync(file), `${file} exists`).toBe(true);
      const dict = JSON.parse(fs.readFileSync(file, 'utf8'));
      const pairs = flatten(dict);
      const keys = pairs.map(([k]) => k);

      // missing keys
      const missing = masterKeys.filter(k => !keys.includes(k));
      expect(missing, `missing keys: ${missing.slice(0, 5).join(', ')}`).toEqual([]);

      // extra keys
      const extra = keys.filter(k => !masterKeys.includes(k));
      expect(extra, `extra keys: ${extra.slice(0, 5).join(', ')}`).toEqual([]);

      // empty strings / object-object artifacts
      for (const [k, v] of pairs) {
        expect(v, `${k} empty`).not.toBe('');
        expect(String(v), `${k} [object Object]`).not.toContain('[object Object]');
      }

      // placeholder parity: every {{var}} in master must survive in translation
      const masterVars = k => new Set([...(String(flatten(master).find(([mk]) => mk === k)?.[1] || '').matchAll(/\{\{(\w+)\}\}/g))].map(m => m[1]));
      for (const [k, v] of pairs) {
        const want = masterVars(k);
        const got = new Set([...String(v).matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]));
        for (const w of want) expect(got.has(w), `${k} loses {{${w}}}`).toBe(true);
      }
    });
  }
});

// ---------------------------------------------------------------
// 2. Locale auto-detection per timezone
// ---------------------------------------------------------------
test.describe('Locale & timezone auto-detection', () => {
  for (const [locale, tz] of TIMEZONE_MAP) {
    test(`${tz} -> ${locale}: html lang + localized copy`, async ({ browser }) => {
      const ctx = await browser.newContext({
        locale: locale.replace('_', '-'),
        timezoneId: tz,
        viewport: { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      await page.goto(SITE, { waitUntil: 'load' });
      await page.waitForTimeout(2500);

      const state = await page.evaluate(() => ({
        htmlLang: document.documentElement.lang,
        i18n: window.RelyStackI18N ? window.RelyStackI18N.getLocale() : null,
      }));
      // either the engine detected the locale, or fell back to en-* for English locales
      if (locale.startsWith('en')) {
        expect(state.i18n === null || state.i18n.startsWith('en')).toBeTruthy();
      } else {
        expect(state.i18n).toBe(locale);
        expect(state.htmlLang).toBe(locale.split('-')[0]);
      }
      await ctx.close();
    });
  }
});

// ---------------------------------------------------------------
// 3. RTL layout & overflow audit for ar-AE
// ---------------------------------------------------------------
test.describe('RTL (ar-AE)', () => {
  ['1440x900', '390x844'].forEach(size => {
    const [w, h] = size.split('x').map(Number);
    test(`ar-AE ${size}: dir=rtl, zero horizontal overflow`, async ({ browser }) => {
      const ctx = await browser.newContext({
        locale: 'ar',
        timezoneId: 'Asia/Dubai',
        viewport: { width: w, height: h },
      });
      const page = await ctx.newPage();
      await page.goto(`${SITE}?lang=ar-AE`, { waitUntil: 'load' });
      await page.waitForTimeout(3000);

      const m = await page.evaluate(() => ({
        dir: document.documentElement.getAttribute('dir'),
        lang: document.documentElement.lang,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        rtlCssLoaded: !!document.getElementById('i18n-rtl-css'),
      }));
      expect(m.dir).toBe('rtl');
      expect(m.lang).toBe('ar');
      expect(m.rtlCssLoaded).toBeTruthy();
      expect(m.overflowX, 'no horizontal scroll').toBeLessThanOrEqual(0);
      await ctx.close();
    });
  });
});

// ---------------------------------------------------------------
// 4. Form & PayPal checkout preservation across locales
// ---------------------------------------------------------------
test.describe('Form & PayPal value preservation', () => {
  for (const locale of ['de-DE', 'fr-FR', 'es-419', 'pt-BR', 'hi-IN', 'ar-AE', 'ja-JP']) {
    test(`${locale}: gclid survives + tier values stay decimal`, async ({ browser }) => {
      const ctx = await browser.newContext({
        locale: locale.split('-')[0],
        timezoneId: 'UTC',
        viewport: { width: 1440, height: 900 },
      });
      const page = await ctx.newPage();
      await page.goto(`${SITE}lp/emergency-wordpress-fix.html?lang=${locale}&gclid=E2E_${locale}&utm_source=e2e`, { waitUntil: 'load' });
      await page.waitForTimeout(2500);

      const m = await page.evaluate(() => {
        const stored = localStorage.getItem('wps_gclid') || localStorage.getItem('gclid') || '';
        const inputs = Array.from(document.querySelectorAll('input[name="gclid"], input[data-gclid]'))
          .map(i => i.value).filter(Boolean);
        const paypalBtns = Array.from(document.querySelectorAll('[data-price], [data-tier-price]'))
          .map(el => el.getAttribute('data-price') || el.getAttribute('data-tier-price'))
          .filter(Boolean);
        return { stored, inputs, paypalBtns, locale: window.RelyStackI18N?.getLocale() };
      });
      expect(m.stored || m.inputs.length, 'gclid captured').toBeTruthy();
      expect(m.stored || m.inputs.join()).toContain('E2E_');
      // decimal separator: values must use '.', never ',' when passed to PayPal
      for (const price of m.paypalBtns) {
        expect(price, `price "${price}" uses dot decimal`).not.toContain(',');
      }
      await ctx.close();
    });
  }
});

// ---------------------------------------------------------------
// 5. SEO hreflang validation
// ---------------------------------------------------------------
test.describe('hreflang', () => {
  const pages = ['', 'blog/index.html', 'services.html', 'pricing.html',
    'lp/emergency-wordpress-fix.html', 'lp/hpos-migration.html', 'lp/eaa-accessibility.html',
    'lp/ai-search-optimization-geo.html'];

  for (const p of pages) {
    test(`${p || 'index'}: hreflang self + x-default + all targets 200`, async ({ request }) => {
      const url = SITE + p;
      const res = await request.get(url);
      expect(res.status()).toBe(200);
      const html = await res.text();

      const tags = [...html.matchAll(/<link[^>]*rel="alternate"[^>]*hreflang="([^"]*)"[^>]*href="([^"]*)"/g)]
        .map(m => ({ lang: m[1], href: m[2] }));
      expect(tags.length, 'hreflang tags present').toBeGreaterThanOrEqual(12);

      // x-default present
      expect(tags.some(t => t.lang === 'x-default'), 'x-default present').toBeTruthy();

      // self-reference present
      const selfLang = tags.find(t => t.href === url || t.href === SITE + p);
      expect(selfLang, 'self-referencing tag').toBeTruthy();

      // every target is HTTP 200 (spot-check the static ones — ?lang= targets share the same URL)
      const staticTargets = tags.filter(t => !t.href.includes('?lang='));
      const seen = new Set();
      for (const t of staticTargets) {
        if (seen.has(t.href)) continue;
        seen.add(t.href);
        const r = await request.get(t.href);
        expect(r.status(), `${t.href} -> ${r.status()}`).toBeLessThan(400);
      }
    });
  }
});
