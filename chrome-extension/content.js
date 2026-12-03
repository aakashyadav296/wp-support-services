/* content.js — WordPress tech-stack + SEO diagnostics, read-only DOM pass.
   Runs on every page; only reads public page signals. No mutation, no upload:
   the panel asks for a report and this answers it. */
'use strict';

(function () {
  if (window.__tpmContentLoaded) return;
  window.__tpmContentLoaded = true;

  /* ------------------------------------------------------------- helpers */
  function meta(name) {
    var el = document.querySelector('meta[name="' + name + '"], meta[property="' + name + '"]');
    return el ? (el.getAttribute('content') || '').trim() : '';
  }
  function generatorTag() {
    var g = document.querySelector('meta[name="generator"]');
    return g ? (g.getAttribute('content') || '').trim() : '';
  }
  function assetUrls() {
    var urls = [];
    document.querySelectorAll('script[src], link[href], img[src], iframe[src]').forEach(function (n) {
      var u = n.src || n.href || '';
      if (u) urls.push(u);
    });
    return urls;
  }
  function count(re, list) { return (list || []).filter(function (u) { return re.test(u); }).length; }

  /* ------------------------------------------------------------ detection */
  function detectStack(list) {
    var wpContent = count(/\/wp-content\//, list);
    var wpIncludes = count(/\/wp-includes\//, list);
    var isWP = wpContent > 0 || wpIncludes > 0 || /wordpress/i.test(generatorTag());
    var woo = count(/woocommerce/i, list) > 0 || document.body.className.indexOf('woocommerce') !== -1;

    var plugins = {};
    var PLUGIN_HINTS = [
      ['Elementor', /elementor/i], ['WPBakery', /wpbakery|js_composer/i],
      ['Contact Form 7', /contact-form-7/i], ['WPForms', /wpforms/i],
      ['Gravity Forms', /gravityforms/i], ['Yoast SEO', /yoast/i],
      ['Rank Math', /rank-math/i], ['SEOPress', /seopress/i],
      ['Jetpack', /jetpack/i], ['Wordfence', /wordfence/i],
      ['Sucuri', /sucuri/i], ['WP Rocket', /wp-rocket/i],
      ['W3 Total Cache', /w3-total-cache/i], ['LiteSpeed Cache', /litespeed/i],
      ['Polylang', /polylang/i], ['WPML', /wpml/i],
      ['Divi', /divi/i], ['Beaver Builder', /beaver-builder/i],
      ['Autoptimize', /autoptimize/i], ['Redirection', /redirection/i]
    ];
    PLUGIN_HINTS.forEach(function (p) {
      if (list.some(function (u) { return p[1].test(u); })) plugins[p[0]] = true;
    });

    var theme = '';
    var m = (list.join('\n').match(/\/wp-content\/themes\/([a-z0-9_-]+)/i) || [])[1];
    if (m) theme = m;

    var builder = plugins['Elementor'] ? 'Elementor'
      : plugins['WPBakery'] ? 'WPBakery'
      : plugins.Divi ? 'Divi'
      : plugins['Beaver Builder'] ? 'Beaver Builder'
      : (document.body.className.match(/\b(block-editor|gutenberg)\b/) ? 'Gutenberg' : 'unknown');

    var analytics = [];
    if (list.some(function (u) { return /googletagmanager\.com|gtag\/js/.test(u); })) analytics.push('Google Analytics / GTM');
    if (list.some(function (u) { return /google-analytics\.com/.test(u); })) analytics.push('GA legacy');
    if (list.some(function (u) { return /connect\.facebook\.net/.test(u); })) analytics.push('Meta Pixel');
    if (list.some(function (u) { return /hotjar|clarity\.ms/.test(u); })) analytics.push('Session recorder');

    var jQuery = '';
    if (window.jQuery && window.jQuery.fn && window.jQuery.fn.jquery) jQuery = window.jQuery.fn.jquery;
    else {
      var j = list.filter(function (u) { return /jquery[.-]?(?:min\.)?(?:core-)?[0-9.]+\.js/i.test(u); });
      if (j.length) jQuery = (j[0].match(/jquery[.-]?(?:min\.)?(?:core-)?([0-9.]+)\.js/i) || [])[1] || 'detected';
    }

    return {
      isWordPress: isWP,
      wooCommerce: woo,
      theme: theme,
      pageBuilder: builder,
      plugins: Object.keys(plugins),
      analytics: analytics,
      jquery: jQuery,
      wpVersion: (generatorTag().match(/([0-9.]+)/) || [])[1] || ''
    };
  }

  /* -------------------------------------------------------------- scoring */
  function audit() {
    var list = assetUrls();
    var stack = detectStack(list);
    var findings = [];
    var score = 100;

    /* --- SEO --- */
    var title = document.title || '';
    if (!title) { findings.push({ severity: 'high', title: 'Missing <title>', detail: 'No title tag — search and browser tabs show the URL.', fix: 'Add a unique 50–60 char title per page.' }); score -= 12; }
    else if (title.length > 62) { findings.push({ severity: 'medium', title: 'Title too long (' + title.length + ' chars)', detail: 'SERP truncation around 60 characters.', fix: 'Trim the title to ≤60 chars with the keyword early.' }); score -= 6; }
    else if (title.length < 15) { findings.push({ severity: 'low', title: 'Title very short (' + title.length + ' chars)', detail: 'Too little context for relevance signals.', fix: 'Expand to include service + location/benefit.' }); score -= 3; }

    var desc = meta('description');
    if (!desc) { findings.push({ severity: 'medium', title: 'No meta description', detail: 'Google will rewrite the snippet.', fix: 'Add a 140–158 char description with a clear next step.' }); score -= 7; }
    else if (desc.length < 70 || desc.length > 165) { findings.push({ severity: 'low', title: 'Meta description length ' + desc.length + ' chars', detail: 'Target 140–158 characters.', fix: 'Rewrite to the recommended range.' }); score -= 3; }

    var h1s = document.querySelectorAll('h1');
    if (h1s.length === 0) { findings.push({ severity: 'medium', title: 'No <h1>', detail: 'Pages need exactly one H1 for topic clarity.', fix: 'Add one H1 matching page intent.' }); score -= 7; }
    else if (h1s.length > 1) { findings.push({ severity: 'low', title: h1s.length + ' H1 headings', detail: 'Multiple H1s dilute topical focus.', fix: 'Keep one H1; demote others to H2.' }); score -= 3; }

    var imgs = document.querySelectorAll('img');
    var noAlt = 0;
    imgs.forEach(function (im) { if (!im.getAttribute('alt')) noAlt++; });
    if (imgs.length && noAlt) {
      findings.push({ severity: noAlt > imgs.length / 2 ? 'medium' : 'low', title: noAlt + ' of ' + imgs.length + ' images missing alt text', detail: 'Alt text drives image SEO and accessibility.', fix: 'Describe each image; empty alt is fine only for decorative art.' });
      score -= noAlt > imgs.length / 2 ? 7 : 4;
    }

    if (!document.querySelector('link[rel="canonical"]')) {
      findings.push({ severity: 'low', title: 'No canonical link', detail: 'Duplicate-parameter URLs can split ranking signals.', fix: 'Emit a self-referencing canonical (Yoast/Rank Math do this by default).' });
      score -= 3;
    }

    var robots = meta('robots').toLowerCase();
    if (robots.indexOf('noindex') !== -1) {
      findings.push({ severity: 'high', title: 'Page is noindex', detail: 'robots="' + robots + '" — this page cannot rank.', fix: 'Remove noindex unless staging/intentional.' });
      score -= 15;
    }

    var viewport = document.querySelector('meta[name="viewport"]');
    if (!viewport) { findings.push({ severity: 'high', title: 'No viewport meta', detail: 'Mobile rendering and Core Web Vitals suffer.', fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.' }); score -= 8; }

    /* --- WordPress specific --- */
    if (stack.isWordPress) {
      var gen = generatorTag();
      if (/wordpress/i.test(gen)) {
        findings.push({ severity: 'medium', title: 'WordPress version exposed (' + gen + ')', detail: 'The generator tag tells attackers exactly which core version to target.', fix: 'Remove it: add_action(‘init’, function(){ remove_action(‘wp_head’, ‘wp_generator’); });' });
        score -= 5;
      }
      if (stack.jquery && /^1\.(8|9|10|11|12)\./.test(stack.jquery)) {
        findings.push({ severity: 'medium', title: 'jQuery ' + stack.jquery + ' (outdated)', detail: 'Legacy jQuery keeps XSS-prone code paths alive and blocks newer plugin features.', fix: 'Enable jQuery Migrate off and update to the bundled 3.x.' });
        score -= 6;
      }
      var mixed = list.filter(function (u) { return /^http:\/\//i.test(u) && location.protocol === 'https:'; });
      if (mixed.length) {
        findings.push({ severity: 'high', title: mixed.length + ' mixed-content subresources', detail: 'HTTP assets on an HTTPS page get blocked or leak referrer.', fix: 'Re-save permalinks / search-replace http:// to https:// in the database.' });
        score -= 10;
      }
      if (!stack.plugins.length) {
        findings.push({ severity: 'info', title: 'No known plugins detected from public assets', detail: 'Stack looks custom or assets are minified/bundled.', fix: 'For a full plugin inventory a Deep WordPress Audit (admin access) is required.' });
      }
      if (stack.wooCommerce) {
        var checkoutSignals = document.querySelector('form.checkout, .woocommerce-checkout') !== null ||
          /woocommerce-checkout/.test(document.body.className) ||
          /\/checkout\/?$/.test(location.pathname);
        if (!checkoutSignals) {
          findings.push({ severity: 'low', title: 'WooCommerce detected but no checkout markup', detail: 'Woo loaded without a visible checkout on this page.', fix: 'Verify cart/checkout pages and gateway keys are live.' });
          score -= 3;
        }
      }
    } else {
      findings.push({ severity: 'info', title: 'Not a WordPress page', detail: 'No wp-content/wp-includes assets found — this looks like another CMS or a static page.', fix: 'Run the audit from a WordPress page for the full stack inventory.' });
    }

    var origins = {};
    list.forEach(function (u) { try { origins[new URL(u, location.href).origin] = 1; } catch (e) { /* ignore */ } });
    var thirdParty = Object.keys(origins).filter(function (o) { return o !== location.origin; }).length;
    if (thirdParty > 25) {
      findings.push({ severity: 'medium', title: thirdParty + ' third-party subresource hosts', detail: 'Each origin adds DNS/TLS handshakes that hurt LCP/INP.', fix: 'Self-host critical JS/CSS and defer the rest.' });
      score -= 6;
    }

    var lazy = document.querySelectorAll('img[loading="lazy"]').length;
    if (imgs.length > 4 && lazy < imgs.length / 2) {
      findings.push({ severity: 'low', title: 'Below-the-fold images not lazy-loaded', detail: lazy + ' of ' + imgs.length + ' images use loading="lazy".', fix: 'Add loading="lazy" to non-LCP images.' });
      score -= 3;
    }

    if (!meta('og:title')) {
      findings.push({ severity: 'low', title: 'No Open Graph tags', detail: 'Links shared to Teams/Slack/LinkedIn render as bare URLs.', fix: 'Set og:title/og:description/og:image (SEO plugins handle this).' });
      score -= 3;
    }

    var jsonld = [];
    document.querySelectorAll('script[type="application/ld+json"]').forEach(function (n) {
      try { jsonld.push(JSON.parse(n.textContent)); } catch (e) { /* broken JSON-LD */ }
    });
    var brokenLd = document.querySelectorAll('script[type="application/ld+json"]').length - jsonld.length;
    if (brokenLd > 0) {
      findings.push({ severity: 'medium', title: brokenLd + ' invalid JSON-LD blocks', detail: 'Malformed structured data is ignored by search engines.', fix: 'Validate JSON-LD (schema.org validator) and fix syntax.' });
      score -= 6;
    }

    score = Math.max(0, Math.round(score));
    var counts = { high: 0, medium: 0, low: 0, info: 0 };
    findings.forEach(function (f) { counts[f.severity]++; });
    var summary = counts.high + ' high · ' + counts.medium + ' medium · ' + counts.low + ' low' +
      (stack.isWordPress ? ' · WordPress' + (stack.theme ? ' / ' + stack.theme : '') : '');

    var stackRows = [
      ['Platform', stack.isWordPress ? 'WordPress' + (stack.wpVersion ? ' ' + stack.wpVersion : '') : 'Not WordPress'],
      ['Theme', stack.theme || 'n/a'],
      ['Page builder', stack.pageBuilder],
      ['Plugins detected', stack.plugins.length ? stack.plugins.join(', ') : 'none visible'],
      ['WooCommerce', stack.wooCommerce ? 'active' : 'not detected'],
      ['Analytics', stack.analytics.length ? stack.analytics.join(', ') : 'none detected'],
      ['jQuery', stack.jquery || 'n/a']
    ];

    return {
      ok: true,
      url: location.href,
      host: location.hostname,
      siteType: stack.isWordPress ? 'WordPress site' : 'Non-WordPress page',
      score: score,
      summary: summary,
      findings: findings.sort(function (a, b) {
        var order = { high: 0, medium: 1, low: 2, info: 3 };
        return order[a.severity] - order[b.severity];
      }),
      stack: stackRows,
      issues: findings.length
    };
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (msg && msg.type === 'tpm-audit') {
      try { sendResponse(audit()); }
      catch (e) { sendResponse({ ok: false, error: String(e && e.message || e) }); }
    }
    return true;
  });
})();