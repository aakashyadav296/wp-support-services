/* ======================================================================
   RelyStack — i18n engine (zero-dependency, GitHub Pages compatible)
   ----------------------------------------------------------------------
   Priority: ?lang= > localStorage > browser locale/timezone > en-US
   Applies translations to [data-i18n] / [data-i18n-attr] elements,
   flips dir=rtl for ar-AE, updates <html lang>, renders switcher.

   Locale dictionaries live at /locales/{locale}.json — keyed by
   "dotted.path" strings. Missing keys fall back to en-US, then to
   the existing markup text (never blank).
   ====================================================================== */
(function () {
  'use strict';

  var SUPPORTED = [
    { code: 'en-US', name: 'English (US/CA)',  flag: '🇺🇸', region: 'Americas', dir: 'ltr' },
    { code: 'es-419', name: 'Español (LatAm)',  flag: '🌎', region: 'Americas', dir: 'ltr' },
    { code: 'pt-BR', name: 'Português (BR)',    flag: '🇧🇷', region: 'Americas', dir: 'ltr' },
    { code: 'en-GB', name: 'English (UK/IE)',   flag: '🇬🇧', region: 'EMEA',     dir: 'ltr' },
    { code: 'de-DE', name: 'Deutsch (DACH)',    flag: '🇩🇪', region: 'EMEA',     dir: 'ltr' },
    { code: 'fr-FR', name: 'Français',          flag: '🇫🇷', region: 'EMEA',     dir: 'ltr' },
    { code: 'es-ES', name: 'Español (España)',  flag: '🇪🇸', region: 'EMEA',     dir: 'ltr' },
    { code: 'ar-AE', name: 'العربية (GCC)',     flag: '🇦🇪', region: 'EMEA',     dir: 'rtl' },
    { code: 'hi-IN', name: 'हिन्दी (India)',     flag: '🇮🇳', region: 'APAC',     dir: 'ltr' },
    { code: 'ja-JP', name: '日本語',              flag: '🇯🇵', region: 'APAC',     dir: 'ltr' },
    { code: 'en-SG', name: 'English (SG/AU)',   flag: '🇸🇬', region: 'APAC',     dir: 'ltr' }
  ];
  var DEFAULT = 'en-US';
  var LS_KEY = 'relystack_locale';

  var cache = {};        // locale -> flat dict
  var current = DEFAULT;
  var currentDir = 'ltr';

  /* ---------- detection ---------- */
  function detectLocale() {
    // 1. explicit URL param
    /* locale codes contain digits (es-419, pt-BR, en-GB, en-SG) — the old
       [a-zA-Z-] class silently rejected them and the URL fell back to en-US */
    var m = /[?&]lang=([a-zA-Z0-9-]{2,8})/.exec(location.search);
    if (m) {
      var c = normalize(m[1]);
      if (c) return c;
    }
    // 2. path prefix (/ar/, /de/, ...)
    var pm = /^\/([a-z]{2})(\/|$)/.exec(location.pathname);
    if (pm) {
      var pc = normalize(pm[1]);
      if (pc) return pc;
    }
    // 3. saved preference
    try {
      var saved = localStorage.getItem(LS_KEY);
      if (saved && normalize(saved)) return normalize(saved);
    } catch (e) {}
    // 4. browser languages, most specific first
    var langs = (navigator.languages || [navigator.language || 'en']).slice(0, 4);
    for (var i = 0; i < langs.length; i++) {
      var hit = normalize(langs[i]);
      if (hit) return hit;
    }
    // 5. timezone heuristic
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (/Kolkata|Calcutta|Colombo|Karachi/.test(tz)) return 'hi-IN';
      if (/Dubai|Abu Dhabi|Riyadh|Qatar|Muscat|Kuwait/.test(tz)) return 'ar-AE';
      if (/Berlin|Zurich|Vienna|Prague|Warsaw|Stockholm|Copenhagen|Oslo|Helsinki|Amsterdam|Brussels|Paris|Madrid|Rome/.test(tz)) {
        if (/Paris|Brussels|Madrid|Rome/.test(tz)) {
          if (/Paris|Brussels/.test(tz)) return 'fr-FR';
          if (/Madrid/.test(tz)) return 'es-ES';
        }
        return 'de-DE';
      }
      if (/London|Dublin|Lisbon/.test(tz)) return 'en-GB';
      if (/Sao_Paulo|Mexico_City|Bogota|Santiago|Lima|Buenos_Aires|Caracas/.test(tz)) {
        if (/Mexico_City|Bogota|Lima|Caracas/.test(tz)) return 'es-419';
        return 'pt-BR';
      }
      if (/Tokyo|Seoul/.test(tz)) return 'ja-JP';
      if (/Singapore|Kuala_Lumpur|Jakarta|Bangkok|Hong_Kong|Shanghai|Taipei/.test(tz)) return 'en-SG';
      if (/Sydney|Melbourne|Brisbane|Auckland|Perth/.test(tz)) return 'en-SG';
    } catch (e) {}
    return DEFAULT;
  }

  function normalize(code) {
    if (!code) return null;
    code = String(code).trim();
    var lower = code.toLowerCase();
    // exact match
    for (var i = 0; i < SUPPORTED.length; i++) {
      if (SUPPORTED[i].code.toLowerCase() === lower) return SUPPORTED[i].code;
    }
    // language-only match: 'ar' -> 'ar-AE', 'de' -> 'de-DE', etc.
    var lang = lower.split('-')[0];
    var pref = {
      ar: 'ar-AE', de: 'de-DE', fr: 'fr-FR', hi: 'hi-IN', ja: 'ja-JP', pt: 'pt-BR',
      es: DEFAULT, en: DEFAULT
    };
    if (pref[lang]) {
      // es/en have multiple variants — pick by region if the code is specific
      if (lang === 'es' && /419|mx|ar|cl|co|pe/.test(lower)) return 'es-419';
      if (lang === 'es' && /es$/.test(lower)) return 'es-ES';
      if (lang === 'en' && /gb|uk|ie/.test(lower)) return 'en-GB';
      if (lang === 'en' && /sg|au|nz/.test(lower)) return 'en-SG';
      if (lang === 'en' && /us|ca/.test(lower)) return DEFAULT;
      return pref[lang];
    }
    return null;
  }

  /* ---------- dictionary loading ---------- */
  function flatten(obj, prefix, out) {
    out = out || {};
    for (var k in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
      var v = obj[k];
      var key = prefix ? prefix + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
      else out[key] = (v == null) ? '' : String(v);
    }
    return out;
  }

  function loadDict(locale) {
    if (cache[locale]) return Promise.resolve(cache[locale]);
    /* The site is published under /wp-support-services/, NOT '/'. Defaulting to '/'
       fetched /locales/hi.json -> 404, so every non-English visitor silently fell
       back to English. Derive the base from THIS script's own URL instead. */
    var base = window.I18N_BASE || (function () {
      var sc = document.currentScript;
      if (!sc) {
        for (var a = document.getElementsByTagName('script'), i = a.length - 1; i >= 0; i--) {
          if (/i18n-engine\.js/.test(a[i].src)) { sc = a[i]; break; }
        }
      }
      if (!sc || !sc.src) return '';
      return sc.src.replace(/js\/i18n-engine\.js.*$/, '');
    })();
    var url = base + 'locales/' + locale + '.json';
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (json) { cache[locale] = flatten(json); return cache[locale]; })
      .catch(function () { cache[locale] = {}; return cache[locale]; });
  }

  /* ---------- translation ---------- */
  function lookup(dict, key) {
    if (!dict) return undefined;
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    // allow nested access into flattened keys
    var parts = key.split('.').join('.');
    return undefined;
  }

  function interpolate(str, params) {
    if (!params) return str;
    return str.replace(/\{\{(\w+)\}\}/g, function (_, name) {
      return params[name] !== undefined ? String(params[name]) : '{{' + name + '}}';
    });
  }

  function t(key, params) {
    var val = lookup(cache[current], key);
    if (val === undefined || val === '') val = lookup(cache[DEFAULT], key);
    if (val === undefined || val === '') return null;   // caller falls back to markup
    return interpolate(val, params);
  }

  function applyTranslations() {
    var els = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var translated = t(el.getAttribute('data-i18n'));
      if (translated !== null) el.textContent = translated;
    }
    var attrs = document.querySelectorAll('[data-i18n-attr]');
    for (var j = 0; j < attrs.length; j++) {
      var a = attrs[j];
      var spec = a.getAttribute('data-i18n-attr');  // "placeholder:key;title:key2"
      var parts = spec.split(';');
      for (var k = 0; k < parts.length; k++) {
        var kv = parts[k].split(':');
        if (kv.length !== 2) continue;
        var v = t(kv[1].trim());
        if (v !== null) a.setAttribute(kv[0].trim(), v);
      }
    }
    if (current !== DEFAULT) walkTextNodes(document.body);
  }

  /* ---------- text-walker fallback ----------
     Translates any text node whose full trimmed text EXACTLY equals an
     English source value in the dictionary. This covers live copy without
     needing data-i18n attributes on every element. Skips inputs, code,
     script/style, [data-no-i18n] and elements whose value is a URL/price. */
  var srcIndex = null;  // english value -> translated value
  function buildSrcIndex() {
    srcIndex = {};
    var en = cache[DEFAULT] || {};
    var tr = cache[current] || {};
    for (var key in en) {
      if (!Object.prototype.hasOwnProperty.call(en, key)) continue;
      var enVal = en[key];
      var trVal = tr[key];
      if (!enVal || trVal === undefined || trVal === '' || trVal === enVal) continue;
      srcIndex[enVal] = trVal;
    }
  }

  function walkTextNodes(root) {
    if (!srcIndex) buildSrcIndex();
    if (!srcIndex || Object.keys(srcIndex).length === 0) return;
    var walker;
    try { walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false); }
    catch (e) { return; }
    var skipTags = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentNode;
      if (!parent) continue;
      var tag = parent.nodeName;
      if (skipTags[tag]) continue;
      if (parent.closest && parent.closest('[data-no-i18n]')) continue;
      var raw = node.nodeValue;
      if (!raw) continue;
      var trimmed = raw.trim();
      if (trimmed.length < 2 || trimmed.length > 300) continue;
      if (/^(https?:|www\.|\$|€|£|₹|\\d)/.test(trimmed)) continue;
      var hit = srcIndex[trimmed];
      if (hit === undefined) continue;
      // preserve surrounding whitespace
      var leading = raw.slice(0, raw.indexOf(trimmed));
      var trailing = raw.slice(raw.indexOf(trimmed) + trimmed.length);
      node.nodeValue = leading + hit + trailing;
    }
  }

  /* ---------- html attrs + RTL ---------- */
  function applyDocumentAttrs() {
    var meta = SUPPORTED.find(function (s) { return s.code === current; });
    var dir = meta ? meta.dir : 'ltr';
    var html = document.documentElement;
    html.setAttribute('lang', current.split('-')[0]);
    if (dir === 'rtl') {
      html.setAttribute('dir', 'rtl');
      if (!document.getElementById('i18n-rtl-css')) {
        var link = document.createElement('link');
        link.id = 'i18n-rtl-css';
        link.rel = 'stylesheet';
        link.href = (window.I18N_BASE || '/') + 'css/i18n-rtl.css';
        document.head.appendChild(link);
      }
    } else {
      html.removeAttribute('dir');
      var l = document.getElementById('i18n-rtl-css');
      if (l) l.parentNode.removeChild(l);
    }
    currentDir = dir;
    var og = document.querySelector('meta[property="og:locale"]');
    if (og) og.setAttribute('content', current.replace('-', '_'));
  }

  /* ---------- switcher ---------- */
  function buildSwitcher(container) {
    if (!container) return;
    container.innerHTML = '';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'i18n-toggle';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    var cur = SUPPORTED.find(function (s) { return s.code === current; }) || SUPPORTED[0];
    btn.innerHTML = '<span class="i18n-flag">' + cur.flag + '</span><span class="i18n-label">' + cur.name + '</span><span class="i18n-caret">▾</span>';
    var panel = document.createElement('div');
    panel.className = 'i18n-panel';
    panel.setAttribute('role', 'listbox');
    var regions = { Americas: [], EMEA: [], APAC: [] };
    SUPPORTED.forEach(function (s) { (regions[s.region] || regions.EMEA).push(s); });
    Object.keys(regions).forEach(function (region) {
      var h = document.createElement('div');
      h.className = 'i18n-region';
      h.textContent = region;
      panel.appendChild(h);
      regions[region].forEach(function (s) {
        var opt = document.createElement('button');
        opt.type = 'button';
        opt.setAttribute('role', 'option');
        opt.setAttribute('data-locale', s.code);
        opt.className = 'i18n-option' + (s.code === current ? ' active' : '');
        opt.innerHTML = '<span class="i18n-flag">' + s.flag + '</span><span>' + s.name + '</span>';
        opt.addEventListener('click', function (e) {
          e.stopPropagation();
          setLocale(s.code);
          panel.style.display = 'none';
        });
        panel.appendChild(opt);
      });
    });
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = panel.style.display === 'block';
      panel.style.display = open ? 'none' : 'block';
      btn.setAttribute('aria-expanded', String(!open));
    });
    document.addEventListener('click', function () { panel.style.display = 'none'; });
    container.appendChild(btn);
    container.appendChild(panel);
  }

  function injectSwitchers() {
    // If the site's own language dropdown (js/lang.js + .lang-pill) exists,
    // skip our fallback switcher — one dropdown, three tiers (native dirs,
    // native JSON via this engine, Google Translate).
    if (document.querySelector('#tpm-nav .lang-pill')) return;
    /* Header target. This used to fall back to '#tpm-nav .nav-cta', which on
       the landing pages meant the language switcher was appended INSIDE the
       "Get Help Now" pill — the flag, the language name and the caret rendered
       on top of the button and the two buttons overlapped each other. Host it
       on the nav's own flex row instead, and insert before the CTA so the two
       sit side by side. */
    var headerHost = document.querySelector('.i18n-switcher-header') ||
                     document.querySelector('#tpm-nav .nav-inner') ||
                     document.querySelector('#tpm-nav');
    var beforeEl = headerHost && headerHost.querySelector &&
                   (headerHost.querySelector('#tpm-nav .nav-cta') ||
                    headerHost.querySelector('.nav-cta'));
    var footerHost = document.querySelector('.i18n-switcher-footer') ||
                     document.querySelector('footer .footer-grid');
    if (headerHost) {
      var wrap = document.createElement('div');
      wrap.className = 'i18n-switcher i18n-switcher--header';
      if (beforeEl) headerHost.insertBefore(wrap, beforeEl);
      else headerHost.appendChild(wrap);
      buildSwitcher(wrap);
    }
    if (footerHost) {
      var fw = document.createElement('div');
      fw.className = 'i18n-switcher i18n-switcher--footer';
      footerHost.appendChild(fw);
      buildSwitcher(fw);
    }
  }

  /* ---------- public API ---------- */
  function setLocale(locale, opts) {
    var c = normalize(locale);
    if (!c) return Promise.resolve(false);
    try { localStorage.setItem(LS_KEY, c); } catch (e) {}
    return loadDict(c).then(function () {
      current = c;
      applyDocumentAttrs();
      applyTranslations();
      // refresh any rendered switchers
      Array.prototype.forEach.call(document.querySelectorAll('.i18n-switcher'), function (host) {
        buildSwitcher(host);
      });
      document.dispatchEvent(new CustomEvent('relystack:localechange', { detail: { locale: c } }));
      return true;
    });
  }

  function getLocale() { return current; }
  function getDir() { return currentDir; }
  function getSupported() { return SUPPORTED.slice(); }

  window.RelyStackI18N = {
    t: t, setLocale: setLocale, getLocale: getLocale, getDir: getDir,
    getSupported: getSupported, detectLocale: detectLocale, applyTranslations: applyTranslations
  };

  /* ---------- boot ---------- */
  function boot() {
    current = detectLocale();
    Promise.all([loadDict(DEFAULT), loadDict(current)]).then(function () {
      applyDocumentAttrs();
      applyTranslations();
      injectSwitchers();
      document.dispatchEvent(new CustomEvent('relystack:i18nready', { detail: { locale: current } }));
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();