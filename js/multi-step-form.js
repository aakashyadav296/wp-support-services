/* ==========================================================================
   RelyStack — short multi-step lead form (sitewide)
   Injected by js/nav.js on every page that loads it (554 pages).
   Position: 2nd block after the hero (below the first section). Short:
   2 steps, 6 fields total, progressive disclosure. Submits to POST /api/leads
   with click-ID attribution (same contract as js/lp-lead.js).
   ========================================================================== */
(function () {
  'use strict';

  var STEP_CSS = `
  .m2f{max-width:1100px;margin:8px auto 40px;padding:0 20px}
  .m2f .m2f-card{background:var(--card,#fff);border:1px solid var(--border,#e2e8f0);border-radius:14px;padding:28px 30px;box-shadow:0 1px 2px rgba(15,23,42,.06),0 12px 32px -20px rgba(15,23,42,.28)}
  .m2f .m2f-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:18px;flex-wrap:wrap}
  .m2f .m2f-title{font-size:1.25rem;font-weight:700;color:var(--ink,#0f172a);margin:0}
  .m2f .m2f-sub{font-size:.85rem;color:var(--muted,#515154);margin:2px 0 0}
  .m2f .m2f-steps{display:flex;gap:6px;flex:0 0 auto}
  .m2f .m2f-dot{height:6px;width:28px;border-radius:99px;background:var(--border,#e2e8f0);transition:background .25s ease}
  .m2f .m2f-dot.on{background:var(--accent,#0D9488)}
  .m2f .m2f-pane{display:none}
  .m2f .m2f-pane.active{display:block;animation:m2fFade .22s ease}
  @keyframes m2fFade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  .m2f .m2f-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 16px}
  .m2f .m2f-field{display:flex;flex-direction:column;gap:6px;min-width:0}
  .m2f .m2f-field label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .m2f .m2f-field.full{grid-column:1/-1}
  .m2f label{font-size:.82rem;font-weight:600;color:var(--ink,#0f172a)}
  .m2f input,.m2f select,.m2f textarea{font:inherit;font-size:16px;padding:12px 14px;border:1px solid var(--border,#cbd5e1);border-radius:10px;background:#fff;color:var(--ink,#0f172a);width:100%;box-sizing:border-box;min-height:48px}
  .m2f input:focus,.m2f select:focus,.m2f textarea:focus{outline:2px solid var(--accent,#0D9488);outline-offset:1px;border-color:var(--accent,#0D9488)}
  .m2f .m2f-actions{display:flex;gap:10px;margin-top:20px;flex-wrap:wrap} .m2f .m2f-turnstile{margin:16px 0 0;min-height:0;overflow:hidden}.m2f .m2f-turnstile:empty{display:none}
  .m2f .m2f-btn{font:inherit;font-weight:600;padding:14px 22px;border-radius:10px;cursor:pointer;min-height:48px;border:1px solid transparent;transition:background .2s ease,transform .1s ease}
  .m2f .m2f-btn:active{transform:translateY(1px)}
  .m2f .m2f-primary{background:var(--accent,#0D9488);color:#fff}
  .m2f .m2f-primary:hover{background:#0b7a70}
  .m2f .m2f-ghost{background:transparent;color:var(--ink,#0f172a);border-color:var(--border,#cbd5e1)}
  .m2f .m2f-ghost:hover{background:#f1f5f9}
  .m2f .m2f-error{color:#b91c1c;font-size:.85rem;margin:10px 0 0}
  .m2f .m2f-success{text-align:center;padding:16px 0}
  .m2f .m2f-success h3{margin:0 0 6px;color:var(--ink,#0f172a);font-size:1.15rem}
  .m2f .m2f-success p{margin:0 0 12px;color:var(--muted,#515154);font-size:.9rem}
  .m2f .m2f-note{margin:14px 0 0;font-size:.78rem;color:var(--muted,#515154);text-align:center}.m2f .m2f-form.is-done .m2f-note{text-align:center;margin-left:auto;margin-right:auto;max-width:640px}
  .m2f .m2f-alt{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:14px;font-size:.85rem}
  .m2f .m2f-alt a{color:var(--accent,#0D9488)}
  @media (max-width:640px){.m2f .m2f-grid{grid-template-columns:1fr}.m2f .m2f-card{padding:20px 18px}.m2f .m2f-title{font-size:1.1rem}}
  .m2f .m2f-field{display:flex;flex-direction:column;gap:6px;min-width:0}
  /* LP/ads hero form: full-width, transparent, single row inside the hero */
  .m2f.m2f--hero{max-width:none;width:100%;margin:22px 0 0;padding:0;background:transparent;text-align:left}
  .m2f.m2f--hero .m2f-card{background:transparent!important;border:none!important;box-shadow:none!important;padding:0}
  .m2f.m2f--hero .m2f-head{display:none} /* hero already carries the headline */
  .m2f.m2f--hero .m2f-grid{gap:14px 16px;align-items:end}
  .m2f.m2f--hero .m2f-grid.g1{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr) minmax(0,.8fr) auto}
  .m2f.m2f--hero .m2f-grid.g2{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) auto auto}
  .m2f.m2f--hero .m2f-grid>.m2f-btn{height:52px;min-height:52px;margin:0;align-self:end}
  .m2f.m2f--slot{max-width:none!important;width:100%!important;margin:0!important;padding:0 20px!important}
  .m2f.m2f--slot .m2f-card{max-width:none}
  .m2f.m2f--hero .m2f-actions{display:none}
  .m2f.m2f--hero .m2f-note{text-align:center;margin-top:12px;margin-left:auto;margin-right:auto;max-width:640px}
  @media (max-width:760px){
    .m2f.m2f--hero .m2f-grid.g1,.m2f.m2f--hero .m2f-grid.g2{grid-template-columns:1fr}
    .m2f.m2f--hero .m2f-grid>.m2f-btn{width:100%}
    .m2f.m2f--hero{padding:0 20px!important}
    .m2f .m2f-card{padding:20px 18px}
  }
  `;

  function css() {
    if (document.getElementById('m2f-style')) return;
    var st = document.createElement('style');
    st.id = 'm2f-style';
    st.textContent = STEP_CSS;
    document.head.appendChild(st);
  }

  /* Load the shared Cloudflare Turnstile module (site root, one file).
     Derived from this script's own src so it works from any directory depth. */
  function loadGate(cb) {
    if (window.TurnstileGate) { cb(window.TurnstileGate); return; }
    var tags = document.querySelectorAll('script[src*="multi-step-form.js"]');
    var base = '';
    if (tags && tags.length) base = tags[0].src.replace(/\/js\/multi-step-form\.js.*$/, '');
    if (!base) { cb(null); return; }
    var sc = document.createElement('script');
    sc.src = base + '/js/turnstile-gate.js';
    sc.async = true;
    sc.onload = function () { cb(window.TurnstileGate || null); };
    sc.onerror = function () { cb(null); };
    document.head.appendChild(sc);
  }

  function apiLead(payload) {
  // resolve base same way js/lp-lead.js does
  function done(base) {
    return fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json().catch(function () { return {}; }); }).catch(function () { return {}; });
  }
  var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ||
              location.port === '8088' || location.port === '8090';
  if (local) return done('api/leads');
  var seg = location.pathname.match(/^\/[^/]+\//);
  return fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      var base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
      return done(base ? base + '/api/leads' : 'api/leads');
    })
    .catch(function () { return done('api/leads'); });
  }

  function attribution() {
    var parts = [];
    function pick(name) {
      var el = document.getElementById('ads-gclid') || document.querySelector('input[name="' + name + '"]');
      return el ? String(el.value || '').trim() : '';
    }
    var g = pick('gclid'); if (g) parts.push('gclid=' + g);
    var u = pick('utm_source'); if (u) parts.push('utm=' + u);
    return parts.join(' ');
  }

  function buildForm(heroMode) {
    var host = document.createElement('section');
    host.className = heroMode ? 'm2f m2f--hero' : 'm2f';
    host.setAttribute('aria-label', 'Request a free diagnosis');
    host.innerHTML =
      '<div class="m2f-card">' +
        '<div class="m2f-head">' +
          '<div>' +
            '<h2 class="m2f-title">Free 15-minute diagnosis</h2>' +
            '<p class="m2f-sub">Short form — reply within 30 minutes, 24/7.</p>' +
          '</div>' +
          '<div class="m2f-steps" aria-hidden="true"><span class="m2f-dot on"></span><span class="m2f-dot"></span><span class="m2f-dot"></span></div>' +
        '</div>' +
        '<form class="m2f-form" novalidate>' +
          '<div class="m2f-pane active" data-step="1">' +
            '<div class="m2f-grid' + (heroMode ? ' g1' : '') + '">' +
              '<div class="m2f-field"><label for="m2f-name">Your name</label><input id="m2f-name" name="name" type="text" autocomplete="name" required></div>' +
              '<div class="m2f-field"><label for="m2f-email">Email address *</label><input id="m2f-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>' +
              '<div class="m2f-field"><label for="m2f-phone">Phone number (optional)</label><input id="m2f-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+91 98765 43210"></div>' +
              (heroMode ? '<button type="button" class="m2f-btn m2f-primary" data-next>Continue</button>' : '') +
            '</div>' +
            (heroMode ? '' : '<div class="m2f-actions"><button type="button" class="m2f-btn m2f-primary" data-next>Continue</button></div>') +
          '</div>' +
          '<div class="m2f-pane" data-step="2">' +
            '<div class="m2f-grid' + (heroMode ? ' g2' : '') + '">' +
              '<div class="m2f-field' + (heroMode ? '' : ' full') + '"><label for="m2f-need">What do you need help with? *</label>' +
                '<select id="m2f-need" name="subject" required>' +
                  '<option value="">Select one…</option>' +
                  '<option value="wordpress-fix">WordPress fix / emergency</option>' +
                  '<option value="wordpress-maintenance">Ongoing maintenance</option>' +
                  '<option value="speed">Speed / Core Web Vitals</option>' +
                  '<option value="security">Security / malware</option>' +
                  '<option value="woocommerce">WooCommerce</option>' +
                  '<option value="migration">Migration / hosting</option>' +
                  '<option value="ai-automation">AI / marketing automation</option>' +
                  '<option value="other">Something else</option>' +
                '</select></div>' +
              '<div class="m2f-field"><label for="m2f-pref">Preferred contact</label>' +
                '<select id="m2f-pref" name="pref">' +
                  '<option value="">No preference</option>' +
                  '<option value="telegram">Telegram</option>' +
                  '<option value="email">Email</option>' +
                  '<option value="whatsapp">WhatsApp</option>' +
                  '<option value="sms">SMS</option>' +
                  '<option value="call">Phone call</option>' +
                  '<option value="chat">Live chat</option>' +
                  '<option value="teams">Microsoft Teams</option>' +
                '</select></div>' +
              (heroMode
                ? '<button type="button" class="m2f-btn m2f-ghost" data-back>Back</button>' +
                  '<button type="submit" class="m2f-btn m2f-primary">Send my request</button>'
                : '') +
            '</div>' +
      '<div class="m2f-turnstile" data-m2f-turnstile aria-hidden="true"></div>' +
            '<div class="m2f-actions">' +
              (heroMode ? '' :
                          '<button type="button" class="m2f-btn m2f-ghost" data-back>Back</button><button type="submit" class="m2f-btn m2f-primary">Send my request</button>') +
            '</div>' +
          '</div>' +
          '<div class="m2f-pane" data-step="3">' +
            '<div class="m2f-success">' +
              '<h3>Request received</h3>' +
              '<p id="m2f-done">Thanks — we will reply within 30 minutes.</p>' +
              '<div class="m2f-alt">' +
                '<a href="https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com">Chat on Teams</a>' +
                '<a href="mailto:aakashyadav2963@gmail.com">Email directly</a>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<p class="m2f-error" role="alert" hidden></p>' +
          '<p class="m2f-note">No spam. We use your details only to reply to this request.</p>' +
        '</form>' +
      '</div>';

    var form = host.querySelector('form');
    var panes = Array.prototype.slice.call(host.querySelectorAll('.m2f-pane'));
    var dots = Array.prototype.slice.call(host.querySelectorAll('.m2f-dot'));
    var err = host.querySelector('.m2f-error');
    var step = 1;

    var gateReady = false;
    var gate = null;
    function mountTurnstile() {
      var box = host.querySelector('[data-m2f-turnstile]');
      if (!box) return;
      loadGate(function (g) {
        gate = g; gateReady = true;
        if (g && g.isEnabled()) g.mount(box);
      });
    }
    function captchaToken() {
      return (gate && gate.isEnabled()) ? gate.token() : '';
    }
    function resetCaptcha() {
      if (gate && gate.isEnabled()) gate.reset();
    }

    function show(n) {
      step = n;
      /* The success block is centred, so the privacy note under it must be
         centred too — otherwise it sits flush against the left edge while
         everything above it is centred. */
      form.classList.toggle('is-done', n === 3);
      panes.forEach(function (p, i) { p.classList.toggle('active', i === n - 1); });
      dots.forEach(function (d, i) { d.classList.toggle('on', i < n); });
      var first = host.querySelector('.m2f-pane.active input, .m2f-pane.active select');
      if (first) first.focus();
      /* Mount the captcha on the submit step. Rendered once and reused;
         reset() clears the (single-use) token between attempts. */
      if (n === 2) mountTurnstile();
    }
    function validate(n) {
      err.hidden = true;
      var pane = panes[n - 1];
      var bad = pane.querySelector('[required]');
      if (bad) {
        if (!bad.value || (bad.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bad.value))) {
          err.textContent = 'Please complete this field (' + (bad.tagName === 'SELECT' ? 'choose an option' : 'enter a value') + ').';
          err.hidden = false;
          bad.focus();
          return false;
        }
      }
      return true;
    }

    host.querySelector('[data-next]').addEventListener('click', function () {
      if (validate(1)) show(2);
    });
    host.querySelector('[data-back]').addEventListener('click', function () { show(1); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(2)) return;
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = 'Sending…';
      var phone = host.querySelector('#m2f-phone');
      var payload = {
        name: host.querySelector('#m2f-name').value.trim(),
        email: host.querySelector('#m2f-email').value.trim(),
        phone: phone ? phone.value.trim() : '',
        subject: host.querySelector('#m2f-need').value,
        source: 'm2f',
        notes: (host.querySelector('#m2f-need').value) + (host.querySelector('#m2f-pref').value ? ' | contact: ' + host.querySelector('#m2f-pref').value : '') + (phone && phone.value.trim() ? ' | phone: ' + phone.value.trim() : '') + (attribution() ? ' | ' + attribution() : ''),
        site_url: location.href,
        /* Cloudflare Turnstile token. Empty when the widget could not load;
           the server then rejects the lead, so we surface a clear message. */
        captchaToken: captchaToken(),
        __noCaptcha: !captchaToken()
      };
      apiLead(payload).then(function (res) {
        if (res && (res.ok === false || res.error)) {
          btn.disabled = false; btn.textContent = 'Send my request';
          err.textContent = (res && res.error) || 'Could not send. Please email directly or try again.';
          err.hidden = false;
          /* The token is single-use: clear it so the visitor can retry. */
          if (res && res.captcha_failed) resetCaptcha();
          return;
        }
        show(3);
      });
    });
    return host;
  }

  function insert() {
    if (document.getElementById('m2f')) return;
    if (!document.body) return;
    css();
    /* Explicit HERO mount point: <div data-m2f-hero></div> renders the form in
       the transparent single-row hero variant (the same design used on the
       /ads/ and /lp/ pages: no card, no border, no title, inline Continue).
       Checked BEFORE the plain slot so a page can host the hero form and drop
       its lower copy in one go. */
    var heroSlot = document.querySelector('[data-m2f-hero]');
    if (heroSlot) {
      var _hero = buildForm(true);
      _hero.id = 'm2f';
      heroSlot.appendChild(_hero);
      return _hero;
    }
    /* Explicit mount point: <div data-m2f></div> renders the same form in place */
    var slot = document.querySelector('[data-m2f]');
    if (slot) { var _el = buildForm(false); _el.id = 'm2f'; _el.classList.add('m2f--slot'); slot.appendChild(_el); return _el; }
    var lpAds = /\/(lp|ads)\//.test(location.pathname) && !/\/(hi|es|ar)\//.test(location.pathname);
    var el = buildForm(lpAds);
    el.id = 'm2f';
    if (lpAds) {
      // LP/ads: mount INSIDE the hero as a full-width transparent row.
      var hero = document.querySelector('header.page-header, header.hero, header.ads-hero, .page-header, .lp-hero, .ads-hero, .hero');
      if (!hero) { var _h1 = document.querySelector('h1'); if (_h1) { var _c = _h1.closest('header, .container, section'); if (_c) hero = _c; } }
      if (hero && hero !== document.body) { hero.appendChild(el); return; }
    }
    // Hide the old single-step form-block so there is exactly one CTA (no duplicate)
    var oldForm = document.querySelector('.form-block') || document.getElementById('wps-ticket-form')?.closest('.form-block');
    if (oldForm) oldForm.style.setProperty('display', 'none', 'important');
    // 2nd row from top: immediately after the hero, before the 2nd content block.
        // Order matters. A page whose hero is a <header> (ai-directory, hub) must not
        // fall through to the first <section>, which on those pages sits deep inside
        // <main> and would bury the form at the bottom of a 12,000px page.
        // Only accept TOP-LEVEL blocks so a hero nested in a wrapper is ignored.
        function isTopLevel(node) {
          var p = node.parentElement;
          if (!p) return false;
          if (p === document.body) return true;
          var g = p.parentElement;
          return g === document.body && p.tagName !== 'MAIN' && p.tagName !== 'FOOTER';
        }
        function firstTopLevel(selector) {
          var list = document.querySelectorAll(selector);
          for (var i = 0; i < list.length; i++) {
            if (isTopLevel(list[i])) return list[i];
          }
          return null;
        }
        var first = firstTopLevel('header, .hero, .ads-hero, .lp-hero, .dir-hero, .page-header, .hero-band');
        if (!first) first = firstTopLevel('section');
        if (!first) first = document.querySelector('nav.tpm-nav, nav');
        if (!first) first = document.querySelector('main');
    
    if (first && first.nextElementSibling) {
      // insert as sibling after first block, but keep it early
      var next = first.nextElementSibling;
      if (next && (next.tagName === 'SECTION' || next.tagName === 'HEADER')) {
        first.parentNode.insertBefore(el, next);
      } else if (next) {
        next.parentNode.insertBefore(el, next);
      } else {
        first.parentNode.appendChild(el);
      }
    } else if (first) {
      // no next sibling - append after first block
      first.parentNode.appendChild(el);
    } else {
      // Fallback: insert after nav if it exists, or at body start
      var nav = document.querySelector('nav.tpm-nav, nav');
      if (nav && nav.nextElementSibling) {
        nav.parentNode.insertBefore(el, nav.nextElementSibling);
      } else {
        document.body.insertBefore(el, document.body.firstChild);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', insert);
  } else {
    insert();
  }
})();