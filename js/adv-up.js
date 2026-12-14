/* Advanced-tools subscription upsell — shared across every AI tools page.
   Self-contained: injects its own CSS + markup, so a page only needs
   <script src=".../js/adv-up.js"> and nothing else. The path to
   advanced-tools.html is derived from this script's own URL, so the same
   file works from /ai-directory/ and from /ai-directory/tool/<slug>/.

   WHY THIS FILE EXISTS (defect log, 2026-12-14)
   - The upsell used to exist on ONE page (ai-directory/index.html) as inline
     markup + inline <style> + ai-directory/js/adv-up.js. The 180 tool detail
     pages carried no upsell at all: no popup, no script, no link to the
     subscription page. The only path to the paid hub was a modal that
     triggered on 25s idle OR 55% of a ~16,000px page (~8,300px of scroll —
     effectively unreachable), and after ONE dismissal it was suppressed
     forever with no cooldown. Net result: the subscription page was
     unreachable for nearly every visitor.
   - The popup advertised "$1.99 / year" while the tier that actually
     charges is advanced_2yr at $2.00, and claimed "Lifetime access — no
     expiry" for a key that expires after 12 months. All three were false.

   PRICE: $2.00 / year. This is the amount the server charges
   (TIER_PRICES.advanced_2yr = '2.00') and the amount the hub page quotes.
   The key is valid for 12 months and renews only when the customer pays
   again — there is no auto-billing. Copy here must match that. */
(function () {
  'use strict';

  /* Capture our own URL synchronously: document.currentScript is null once we
     leave the initial execution, and we need it to resolve paths. */
  var SELF = (document.currentScript && document.currentScript.src) || '';
  if (!SELF) return;

  /* <site-root>/js/adv-up.js  ->  <site-root>/  */
  var SITE = SELF.replace(/\/js\/[^/]*(\?.*)?$/, '/');
  var ADVANCE_URL = SITE + 'ai-directory/advanced-tools.html';

  var KEY_DISMISS = 'relystack_adv_updismiss';
  var KEY_TOKEN = 'relystack_advanced_token';
  var KEY_VIEWS = 'relystack_adv_views';
  var COOLDOWN_MS = 24 * 60 * 60 * 1000;    /* 24h between asks             */
  var IDLE_MS = 10000;                       /* idle before the first ask   */
  var SCROLL_VIEWS = 1.5;                    /* ~1.5 viewports of scrolling   */
  var TOOLS_SEEN = 2;                        /* show on the 2nd tool page    */
  var TOOL_PAGE = /\/ai-directory\/tool\//;

  /* ---------------------------------------------------------- suppression */
  function forced() {
    try { return /[?&]advup=1\b/.test(location.search); } catch (e) { return false; }
  }

  function dismissed() {
    if (forced()) return false;
    var v = null;
    try { v = localStorage.getItem(KEY_DISMISS); } catch (e) { return false; }
    if (!v) return false;
    /* Legacy format: the old script stored the literal '1' for "dismissed
       forever". We cannot know when that happened, so we treat it as
       "dismissed just now" and honour the normal 7-day cooldown instead of
       suppressing permanently. */
    if (v === '1') {
      /* Legacy format: the old script stored the literal '1' for "dismissed
         forever" and recorded NO timestamp, so the dismissal date is unknown.
         The previous handling rewrote it to "now", which silenced the visitor
         for another full cooldown on top of the one they had already served.
         Treat it as expired instead and let the offer return. */
      try { localStorage.removeItem(KEY_DISMISS); } catch (e2) {}
      return false;
    }
    var ts = parseInt(v, 10);
    if (!ts || isNaN(ts)) return false;
    return (Date.now() - ts) < COOLDOWN_MS;
  }

  /* Token state, resolved once at startup:
       'none'   - no token stored -> visitor is a prospect
       'active' - server confirms the key is live -> never show the upsell
       'stale'  - a key was stored but the server rejects it (expired or
                  wiped) -> the local copy is removed and the offer returns.
     The old code trusted the mere PRESENCE of the key in localStorage, so a
     dead key silenced the upsell permanently. */
  var tokenState = 'none';

  function storedToken() {
    try { return localStorage.getItem(KEY_TOKEN) || ''; } catch (e) { return ''; }
  }

  function clearStoredToken() {
    try { localStorage.removeItem(KEY_TOKEN); } catch (e) {}
  }

  /* Public API base. Same resolution as ai-directory/advanced/js/gate.js:
     the API lives behind api-base.json at the site root (Cloudflare tunnel
     -> local wp-support-api). */
  function apiBase() {
    var seg = location.pathname.split('/').filter(Boolean);
    var root = seg.length ? '/' + seg[0] + '/' : '/';
    var candidates = [root, SITE, SITE.replace(/\/+$/, '') + '/'];
    function tryAt(i) {
      if (i >= candidates.length) return Promise.resolve(null);
      return fetch(candidates[i] + 'api-base.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          return j && j.api_base ? String(j.api_base).replace(/\/+$/, '') + '/api' : null;
        })
        .then(function (base) { return base || tryAt(i + 1); })
        .catch(function () { return tryAt(i + 1); });
    }
    return tryAt(0);
  }

  function verifyStoredToken() {
    if (forced()) { tokenState = 'none'; return Promise.resolve('none'); }
    var tok = storedToken();
    if (!tok) { tokenState = 'none'; return Promise.resolve('none'); }
    /* A local origin (Docker :8088 / :8090) has no public tunnel, so there
       is nothing authoritative to check against. Trust the stored key. */
    if (isLocalOrigin()) { tokenState = 'active'; return Promise.resolve('active'); }
    return apiBase()
      .then(function (base) {
        if (!base) throw new Error('no-api-base');
        return fetch(base + '/subscription/' + encodeURIComponent(tok), { cache: 'no-store' })
          .then(function (r) {
            /* Only a definitive HTTP answer from a real API base counts. A
               network failure must NOT clear a key that may be perfectly
               valid — only an explicit "not found / inactive" does. */
            if (r.status === 404 || r.status === 410) return { gone: true };
            if (!r.ok) throw new Error('http-' + r.status);
            return r.json();
          });
      })
      .then(function (j) {
        if (j && j.gone) {
          clearStoredToken();
          tokenState = 'stale';
          return 'stale';
        }
        if (j && j.active) { tokenState = 'active'; return 'active'; }
        tokenState = 'active';
        return 'active';
      })
      .catch(function () {
        /* API unreachable (tunnel down / offline). Assume the key is genuine
           and stay quiet rather than nagging a paying customer. */
        tokenState = 'active';
        return 'active';
      });
  }

  function isLocalOrigin() {
    return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ||
           location.port === '8088' || location.port === '8090';
  }

  function unlocked() {
    if (forced()) return false;
    return tokenState === 'active';
  }

  /* ------------------------------------------------------------- assets */
  var CSS = [
    '.adv-up-backdrop{position:fixed;inset:0;background:rgba(8,10,18,.62);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);z-index:10002;display:none;align-items:center;justify-content:center;padding:20px}',
    '.adv-up-backdrop.open{display:flex}',
    '.adv-up-card{background:#fff;border-radius:20px;max-width:560px;width:100%;padding:30px 28px 24px;box-shadow:0 30px 80px rgba(0,0,0,.4);text-align:center;position:relative;max-height:92vh;overflow:auto}',
    '.adv-up-ico{font-size:40px;margin-bottom:6px}',
    '.adv-up-kicker{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#0B7A70;margin:0 0 6px}',
    '.adv-up-card h3{margin:0 0 8px;font-size:22px;line-height:1.2;color:#0F172A}',
    '.adv-up-card p{font-size:14px;line-height:1.55;color:#475569;margin:0 0 10px}',
    '.adv-up-list{list-style:none;padding:0;margin:0 0 16px;text-align:left;display:grid;gap:7px;font-size:13.5px;color:#334155}',
    '.adv-up-list li{padding-left:20px;position:relative}',
    '.adv-up-list li::before{content:"\\2713";position:absolute;left:0;color:#0B7A70;font-weight:800}',
    '.adv-up-price{font-size:30px;font-weight:800;color:#0F172A;margin:0 0 2px}',
    '.adv-up-price span{font-size:13px;font-weight:600;color:#64748B}',
    '.adv-up-cta{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:13px 26px;border-radius:12px;background:#0B7A70;color:#fff;font-weight:700;font-size:15px;text-decoration:none;margin:14px 0 6px;width:100%}',
    '.adv-up-cta:hover{background:#0A6B62}',
    '.adv-up-note{font-size:12px;color:#64748B;margin:0}',
    '.adv-up-x{position:absolute;top:10px;right:12px;background:none;border:0;font-size:24px;line-height:1;cursor:pointer;color:#94a3b8;padding:6px}',
    '.adv-up-x:hover{color:#0F172A}',
    '@media (max-width:600px){.adv-up-card{padding:26px 20px 20px}.adv-up-price{font-size:26px}}'
  ].join('');

  function injectCss() {
    if (document.getElementById('adv-up-css')) return;
    var st = document.createElement('style');
    st.id = 'adv-up-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  var MARKUP = [
    '<div class="adv-up-backdrop" id="adv-up-backdrop">',
    '<div class="adv-up-card" role="dialog" aria-modal="true" aria-label="Unlock advanced AI tools">',
    '<button class="adv-up-x" id="adv-up-x" aria-label="Close">&times;</button>',
    '<div class="adv-up-ico">&#128640;</div>',
    '<p class="adv-up-kicker">Advanced AI Tools &middot; $2 / year</p>',
    '<h3>Go beyond the free catalog</h3>',
    '<p>Bulk generators, country-specific builders (GST, UAE VAT, DIN, CPF), 31 international ID validators, SEO briefs and premium templates &mdash; unlocked on one key.</p>',
    '<ul class="adv-up-list">',
    '<li>Advanced tools not in the free directory</li>',
    '<li>Country-specific document &amp; invoice builders</li>',
    '<li>Bulk and batch processing</li>',
    '<li>Valid for 12 months &mdash; renew only when you pay again, never auto-billed</li>',
    '</ul>',
    '<p class="adv-up-price">$2 <span>/ year &middot; 30-day money-back</span></p>',
    '<a class="adv-up-cta" href="' + ADVANCE_URL + '" id="adv-up-cta">Unlock Advanced AI Tools &rarr;</a>',
    '<p class="adv-up-note">Free tools keep working forever. This unlock only adds the advanced set.</p>',
    '</div></div>'
  ].join('');

  /* ------------------------------------------------------------- behaviour */
  function build() {
    injectCss();
    if (!document.getElementById('adv-up-backdrop')) {
      var host = document.createElement('div');
      host.innerHTML = MARKUP;
      var backdrop = host.firstChild;
      document.body.appendChild(backdrop);
    }
    var backdrop = document.getElementById('adv-up-backdrop');
    var x = document.getElementById('adv-up-x');
    var cta = document.getElementById('adv-up-cta');
    if (cta && !cta.getAttribute('href')) cta.setAttribute('href', ADVANCE_URL);

    var opened = false;
    function close(record) {
      backdrop.classList.remove('open');
      if (record) {
        try { localStorage.setItem(KEY_DISMISS, String(Date.now())); } catch (e) {}
      }
    }
    if (x) x.addEventListener('click', function () { close(true); });
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(true); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && backdrop.classList.contains('open')) close(true);
    });

    return {
      open: function () {
        if (opened || unlocked() || dismissed()) return;
        opened = true;
        backdrop.classList.add('open');
      }
    };
  }

  function bumpToolViews() {
    if (!TOOL_PAGE.test(location.pathname)) return 0;
    var n = 0;
    try {
      n = parseInt(sessionStorage.getItem(KEY_VIEWS) || '0', 10) || 0;
      n += 1;
      sessionStorage.setItem(KEY_VIEWS, String(n));
    } catch (e) { n = 0; }
    return n;
  }

  function start() {
    if (dismissed()) return;
    verifyStoredToken().then(function () {
      if (dismissed() || unlocked()) return;
    var views = bumpToolViews();
    var ui = build();

    /* Behaviour trigger: a visitor who has already opened three tool pages is
       engaged enough to be shown the paid set. This converts far better than
       a pure timer, and it fires on the page they are actually reading. */
    if (views >= TOOLS_SEEN) {
      setTimeout(function () { ui.open(); }, 4000);
      return;
    }

    var scrolled = false;
    function onScroll() {
      if (scrolled) return;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > max * 0.25 ||
          (window.scrollY || 0) > window.innerHeight * SCROLL_VIEWS) {
        scrolled = true;
        ui.open();
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    var startAt = Date.now();
    var iv = setInterval(function () {
      if ((Date.now() - startAt) >= IDLE_MS) {
        clearInterval(iv);
        ui.open();
      }
    }, 1500);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
