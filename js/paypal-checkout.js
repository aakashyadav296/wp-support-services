/* PayPal checkout — JS SDK v6 integration for RelyStack.
   Tiers: $49 Emergency (one-time), $99/yr Care (subscription), Custom MCP (quote-first).
   Pre-payment intake metadata (client_email, wp_site_url, service_tier, issue_summary)
   travels in the PayPal order's custom_id / purchase_units and is the key the webhook
   uses to auto-create the OPEN_PAID ticket. If the SDK never loads we render a
   no-dead-end fallback (email + Teams handoff), never a broken button.

   No dead ends: every failure path resolves to a working human channel. */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- config */
  var cfg = window.TPM_PAYPAL_CONFIG || {};
  var CLIENT_ID = cfg.clientId || 'YOUR_PAYPAL_CLIENT_ID';
  var ENVIRONMENT = cfg.environment === 'production' ? 'production' : 'sandbox';
  var SDK_URL = 'https://' + (ENVIRONMENT === 'production' ? 'www.paypal.com' : 'www.sandbox.paypal.com') +
                '/web-sdk/v6/core';
  var CURRENCY = cfg.currency || 'USD';
  var PORTAL_BASE = cfg.portalBase || ''; /* e.g. '' for same origin */
  var SLA_MINUTES = cfg.slaMinutes || 30;

  /* Tier registry — the three core offers. Pages attach via data-tpm-paypal. */
  var TIERS = {
    emergency_49: {
      amount: '49.00', currency: 'USD', mode: 'one-time',
      name: 'Emergency WordPress Fix — 1 hour',
      description: 'One hour of 24/7 emergency engineering: WSOD, checkout failure, malware triage.'
    },
    /* Checkout-page tiers (checkout/ticket.html): server prices by tier key, so
       these entries only carry honest display copy. Missing entries fell back to
       the emergency description — 'One hour of 24/7…' rendered under a
       'Priority Rescue $100' card. */
    emergency_29: {
      amount: '29.00', currency: 'USD', mode: 'one-time',
      name: 'Emergency Fix — 30 min',
      description: '30-minute triage, one focused fix: WSOD, checkout failure, malware.'
    },
    audit_50: {
      amount: '50.00', currency: 'USD', mode: 'one-time',
      name: 'Speed & Security Audit',
      description: 'Core Web Vitals analysis + hardening report + remediation plan.'
    },
    care_100: {
      amount: '100.00', currency: 'USD', mode: 'one-time',
      name: 'Priority Rescue / Care Setup',
      description: 'Full recovery + care plan setup + 30-day follow-up.'
    },
    care_99: {
      amount: null, currency: 'USD', mode: 'subscription',
      name: 'WordPress Care — $99/year',
      description: 'Annual care subscription: updates, backups, monitoring, weekly reports.'
    },
    custom_mcp: {
      amount: null, currency: 'USD', mode: 'quote',
      name: 'Custom MCP / Agentic AI scope',
      description: 'Scope-based build: MCP servers, agentic workflows, RAG. Quote confirmed in writing first.'
    },
    advanced_199: {
      amount: '1.99', currency: 'USD', mode: 'one-time',
      /* legacy tier: kept so tokens already sold under $1.99 keep working */
      name: 'Advanced AI Tools — $1.99 (one-time)',
      description: 'Legacy one-time unlock, kept active for existing customers.'
    },
    advanced_2yr: {
      amount: '2.00', currency: 'USD', mode: 'one-time',
      name: 'Advanced AI Tools — $1.99 / year',
      description: 'Unlock the advanced AI tools hub: 31 international validators, compliance checkers and builders. $1.99 per year, billed once a year; the key expires 12 months after payment and renews with the next $1.99 payment. No auto-renewal — you pay when you want another year.',
      /* Set planId (a real PayPal recurring plan) to switch this tier to
         true auto-renewing billing. Without one it charges $1.99 once and the
         server stamps a 365-day expiry on the unlock token — an honest
         annual key, not a subscription that renews behind your back. */
      planId: (typeof window !== 'undefined' && window.TPM_PAYPAL_CONFIG &&
               window.TPM_PAYPAL_CONFIG.tiers && window.TPM_PAYPAL_CONFIG.tiers.advanced_2yr)
        ? (window.TPM_PAYPAL_CONFIG.tiers.advanced_2yr.planId || '') : ''
    }
  };
  /* Per-tier overrides from config win over registry defaults. */
  Object.keys(cfg.tiers || {}).forEach(function (k) {
    TIERS[k] = Object.assign(TIERS[k] || {}, cfg.tiers[k]);
  });

  /* ------------------------------------------------------------ api routing */
  var BASE = (function () {
    var s = document.currentScript;
    if (!s) { for (var a = document.getElementsByTagName('script'), i = a.length - 1; i >= 0; i--) { if (/paypal-checkout\.js/.test(a[i].src)) { s = a[i]; break; } } }
    return s ? s.src.replace(/\/js\/paypal-checkout\.js.*$/, '') : '';
  })();
  var API = null, apiResolving = null;
  function isLocalOrigin() {
    return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ||
           location.port === '8088' || location.port === '8090';
  }
  function resolveApi() {
    if (API) return Promise.resolve(API);
    if (apiResolving) return apiResolving;
    if (isLocalOrigin()) { API = BASE + '/api'; return Promise.resolve(API); }
    var seg = location.pathname.match(/^\/[^/]+\//);
    apiResolving = (function () {
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var t = ctl ? setTimeout(function () { ctl.abort(); }, 2500) : null;
      return fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .finally(function () { if (t) clearTimeout(t); });
    })()
      .then(function (r) { if (!r.ok) throw new Error('no api-base.json'); return r.json(); })
      .then(function (j) {
        if (!j || !j.api_base) throw new Error('api_base missing');
        API = String(j.api_base).replace(/\/+$/, '') + '/api';
        return API;
      })
      .catch(function () { API = BASE + '/api'; return API; });
    return apiResolving;
  }
  function api(path, opts, ms) {
      /* Never open an order under a placeholder address. The buyer would pay and
         be uncontactable, and the server would record an unroutable lead. This is
         the single choke point for /paypal/orders and /paypal/orders/:id/capture. */
      if (path.indexOf('/paypal/orders') === 0) {
        try {
          var body = opts && opts.body ? JSON.parse(opts.body) : {};
          var em = (body.meta && (body.meta.client_email || body.meta.email)) || '';
          if (isPlaceholderEmail(em)) {
            openMetaModal(body.meta && body.meta.issue_summary
              ? { issue_summary: body.meta.issue_summary, site: body.meta.wp_site_url }
              : null, function (filled) {
                var again = Object.assign({}, body.meta || {}, filled);
                again.client_email = filled.client_email || again.client_email;
                if (!isPlaceholderEmail(again.client_email)) {
                  api(path, Object.assign({}, opts, {
                    body: JSON.stringify(Object.assign({}, body, { meta: again }))
                  }), ms);
                }
              });
            return Promise.reject({ placeholder: true, blocked: true });
          }
        } catch (e) { /* a malformed body is caught by the server */ }
      }
      return resolveApi().then(function (base) {
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 8000) : null;
      return fetch(base + path, Object.assign({
        headers: { 'Content-Type': 'application/json' },
        signal: ctl ? ctl.signal : undefined
      }, opts || {}))
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, body: j }; }); })
        .finally(function () { if (timer) clearTimeout(timer); });
    });
  }

  /* ---------------------------------------------------------------- utils */
  function $(s, root) { return (root || document).querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function validateEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v || ''); }
  function esc(s) { return String(s == null ? '' : s); }


  /* A paid order under a placeholder address is an unreachable ticket: the
     customer pays and cannot be contacted. Block it before PayPal opens. */
  var PLACEHOLDER_EMAIL = /(^|[.@])(example\.(com|org|net)|test\.com|localhost)$/i;
  function isPlaceholderEmail(e) {
    var s = String(e || '').trim().toLowerCase();
    if (!s) return true;
    if (s.indexOf('@') < 0) return true;
    if (PLACEHOLDER_EMAIL.test(s)) return true;
    if (/page-visitor@|lp-visitor@|visitor@|noreply@|no-reply@/.test(s)) return true;
    return false;
  }

  /* Pre-payment metadata: page forms first, then the last local ticket. */
  function collectPageMeta() {
    var meta = { client_email: '', wp_site_url: '', service_tier: '', issue_summary: '' };
    try {
      /* VISIBLE field FIRST, hidden mirror last. /lp/ pages seed the hidden
         #contact-email mirror with a placeholder address, so reading the mirror
         first made the real-email fallback dead code: the buyer typed a real
         email, the seed still won, and the ticket was created unreachable.
         This order matches js/lp-lead.js, which already does it correctly. */
      var vis = $('#lp-email') || $('input[type="email"]') || $('input[name="email"]');
      if (vis && vis.value) meta.client_email = vis.value.trim();
      var visSite = $('#lp-url') || $('#lp-site') || $('input[name="site"]');
      if (visSite && visSite.value) meta.wp_site_url = visSite.value.trim();
      var visIssue = $('#lp-broke') || $('#lp-detail') || $('textarea');
      if (visIssue && visIssue.value) meta.issue_summary = visIssue.value.trim();

      var form = $('#wps-ticket-form');
      if (form) {
        if (!meta.client_email) {
          meta.client_email = (($('#contact-email', form) || {}).value || '').trim();
        }
        if (!meta.wp_site_url) {
          meta.wp_site_url = (($('#contact-site', form) || {}).value || '').trim();
        }
        if (!meta.issue_summary) {
          meta.issue_summary = (($('#contact-description', form) || {}).value || '').trim();
        }
        meta.service_tier = (($('#contact-subject', form) || {}).value || '').trim();
      }

      /* last resort: the most recent locally recorded lead */
      if (!meta.client_email) {
        var last = JSON.parse(localStorage.getItem('wps_leads') || '[]');
        if (last.length && last[last.length - 1].email) {
          meta.client_email = String(last[last.length - 1].email).trim();
        }
      }
      if (meta.issue_summary) meta.issue_summary = meta.issue_summary.slice(0, 1200);
    } catch (e) { /* metadata is best-effort; the intake modal fills the gaps */ }
    return meta;
  }
  function ensureModal() {
    if (modalInited) return;
    var wrap = el('div', 'tpm-pp-modal');
    wrap.id = 'tpm-pp-modal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Checkout details');

    var box = el('div', 'tpm-pp-modal-box');

    var h = el('h3', null, 'Before you pay');
    box.appendChild(h);

    var p = el('p', 'tpm-pp-modal-sub');
    p.textContent = 'We attach these details to your payment so the engineer starts with the right context.';
    box.appendChild(p);

    var f = el('div', 'tpm-pp-field');
    var l1 = el('label', null, 'Email for your ticket *');
    l1.setAttribute('for', 'tpm-pp-email');
    var i1 = el('input');
    i1.id = 'tpm-pp-email'; i1.type = 'email'; i1.autocomplete = 'email'; i1.required = true;
    f.appendChild(l1); f.appendChild(i1);
    box.appendChild(f);

    var f2 = el('div', 'tpm-pp-field');
    var l2 = el('label', null, 'Site URL (optional)');
    l2.setAttribute('for', 'tpm-pp-site');
    var i2 = el('input');
    i2.id = 'tpm-pp-site'; i2.type = 'text'; i2.placeholder = 'https://yoursite.com'; i2.autocomplete = 'url';
    f2.appendChild(l2); f2.appendChild(i2);
    box.appendChild(f2);

    var f3 = el('div', 'tpm-pp-field');
    var l3 = el('label', null, 'What is happening? *');
    l3.setAttribute('for', 'tpm-pp-issue');
    var i3 = el('textarea');
    i3.id = 'tpm-pp-issue'; i3.rows = 3;
    i3.placeholder = 'e.g. White screen after plugin update at 9pm; checkout also failing';
    f3.appendChild(l3); f3.appendChild(i3);
    box.appendChild(f3);

    var row = el('div', 'tpm-pp-modal-row');
    var cancel = el('button', 'tpm-pp-btn ghost', 'Cancel');
    cancel.type = 'button';
    var go = el('button', 'tpm-pp-btn', 'Continue to PayPal');
    go.type = 'button';
    row.appendChild(cancel); row.appendChild(go);
    box.appendChild(row);

    var err = el('p', 'tpm-pp-modal-err');
    err.setAttribute('role', 'alert');
    box.appendChild(err);

    wrap.appendChild(box);
    document.body.appendChild(wrap);

    var state = { tier: null, amount: null, onDone: null };
    /* 505-page audit: was read in ensureModal() but never declared — under
       'use strict' that threw ReferenceError and the intake modal never opened. */
    var modalInited = false;
    wrap.__state = state;

    cancel.addEventListener('click', function () { wrap.classList.remove('open'); });
    wrap.addEventListener('click', function (e) { if (e.target === wrap) wrap.classList.remove('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') wrap.classList.remove('open'); });

    go.addEventListener('click', function () {
      var email = i1.value.trim(), site = i2.value.trim(), issue = i3.value.trim();
      if (!validateEmail(email)) { err.textContent = 'A valid email is required so we can send your ticket ID.'; i1.focus(); return; }
      if (!issue) { err.textContent = 'A one-line summary helps the engineer prepare.'; i3.focus(); return; }
      err.textContent = '';
      var meta = {
        client_email: email,
        wp_site_url: site,
        service_tier: state.tier ? TIERS[state.tier].name : 'Checkout',
        issue_summary: issue.slice(0, 1200)
      };
      wrap.classList.remove('open');
      var cb = state.onDone;
      state.onDone = null;
      if (cb) cb(meta, state.amount);
    });
    modalInited = true;
  }
  function openIntake(tier, amount, onDone) {
    ensureModal();
    var modal = $('#tpm-pp-modal');
    modal.__state.tier = tier;
    modal.__state.amount = amount;
    modal.__state.onDone = onDone;
    var pre = collectPageMeta();
    if (pre.client_email) $('#tpm-pp-email').value = pre.client_email;
    if (pre.wp_site_url) $('#tpm-pp-site').value = pre.wp_site_url;
    if (pre.issue_summary) $('#tpm-pp-issue').value = pre.issue_summary;
    modal.classList.add('open');
    setTimeout(function () { $('#tpm-pp-email').focus(); }, 30);
  }

  /* ------------------------------------------------------------ success UI */
  function unlockAdvanced(token, email) {
    try { localStorage.setItem('relystack_advanced_token', token); } catch (e) {}
    var old = $('#tpm-pp-overlay');
    if (old) old.remove();
    var ov = el('div', 'tpm-pp-overlay');
    ov.id = 'tpm-pp-overlay';
    var box = el('div', 'tpm-pp-overlay-box');
    var tick = el('div', 'tpm-pp-tick');
    tick.setAttribute('aria-hidden', 'true');
    tick.textContent = '\u2713';
    box.appendChild(tick);
    box.appendChild(el('h3', null, 'Advanced tools unlocked!'));
    box.appendChild(el('p', 'tpm-pp-ticket',
      'Your $1.99/year payment is recorded. The full advanced tools page is now open to you, and the key expires 12 months from today — renew with your next $1.99 payment.'));
    var link = el('a', 'tpm-pp-btn', 'Open Advanced AI Tools →');
    link.href = 'advanced-tools.html?token=' + encodeURIComponent(token) + (email ? '&email=' + encodeURIComponent(email) : '');
    box.appendChild(link);
    var note = el('p', 'tpm-pp-overlay-note');
    note.textContent = 'Tip: this device stays unlocked. Use a different browser and enter your email + token on the page.';
    box.appendChild(note);
    ov.appendChild(box);
    document.body.appendChild(ov);
  }

  function showSuccess(ticketId, txn) {
    var old = $('#tpm-pp-overlay');
    if (old) old.remove();
    var ov = el('div', 'tpm-pp-overlay');
    ov.id = 'tpm-pp-overlay';
    var box = el('div', 'tpm-pp-overlay-box');
    var tick = el('div', 'tpm-pp-tick');
    tick.setAttribute('aria-hidden', 'true');
    tick.textContent = '\u2713';
    box.appendChild(tick);
    var h = el('h3', null, 'Payment confirmed');
    box.appendChild(h);
    if (ticketId) {
      var t = el('p', 'tpm-pp-ticket');
      var b = el('b', null, '');
      b.textContent = ticketId;
      t.appendChild(document.createTextNode('Your ticket: '));
      t.appendChild(b);
      box.appendChild(t);
    }
    if (txn) {
      var tx = el('p', 'tpm-pp-txn');
      tx.appendChild(document.createTextNode('PayPal transaction '));
      var c = el('code', null, '');
      c.textContent = txn;
      tx.appendChild(c);
      box.appendChild(tx);
    }
    var sla = el('p', 'tpm-pp-sla');
    var remain = SLA_MINUTES * 60;
    function fmt(n) { var m = Math.floor(n / 60), s = n % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
    var strong = el('strong');
    sla.appendChild(document.createTextNode('Engineer response SLA: '));
    sla.appendChild(strong);
    sla.appendChild(document.createTextNode(' — confirmation email on its way.'));
    box.appendChild(sla);
    var st = setInterval(function () {
      remain--;
      if (remain < 0) { clearInterval(st); return; }
      strong.textContent = fmt(remain);
    }, 1000);
    strong.textContent = fmt(remain);
    var note = el('p', 'tpm-pp-overlay-note');
    note.textContent = 'Keep this window open; you will be redirected to your support portal.';
    box.appendChild(note);
    if (ticketId) {
      var link = el('a', 'tpm-pp-btn', 'Open support portal');
      link.href = (PORTAL_BASE || '') + '/portal/client?ticket_id=' + encodeURIComponent(ticketId) + '&payment=success';
      box.appendChild(link);
    }
    ov.appendChild(box);
    document.body.appendChild(ov);
    return ov;
  }

  /* ------------------------------------------------------ paypal sdk boot */
  var sdkPromise = null;
  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    if (window.paypal && typeof window.paypal.createInstance === 'function') {
      sdkPromise = Promise.resolve(window.paypal);
      return sdkPromise;
    }
    sdkPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = SDK_URL;
      s.async = true;
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; reject(new Error('paypal sdk timeout')); } }, 12000);
      s.onload = function () {
        if (done) return; done = true; clearTimeout(timer);
        if (window.paypal && typeof window.paypal.createInstance === 'function') resolve(window.paypal);
        else reject(new Error('paypal sdk incomplete'));
      };
      s.onerror = function () { if (!done) { done = true; clearTimeout(timer); reject(new Error('paypal sdk blocked')); } };
      document.head.appendChild(s);
    });
    return sdkPromise;
  }

  var sdkInstance = null;
  function getInstance() {
    if (sdkInstance) return Promise.resolve(sdkInstance);
    return loadSdk().then(function (pp) {
      return pp.createInstance({
        clientId: CLIENT_ID,
        components: ['paypal-payments', 'paypal-subscriptions'],
        pageType: 'checkout'
      }).then(function (inst) { sdkInstance = inst; return inst; });
    });
  }

  function fallbackNode(mount, message) {
    var f = el('div', 'tpm-pp-fallback');
    var title = el('strong', null, message || 'Secure PayPal checkout is momentarily unavailable.');
    f.appendChild(title);
    var sub = el('p');
    sub.textContent = 'No dead ends — email the same details and we open the ticket manually:';
    f.appendChild(sub);
    var mail = el('a', 'tpm-pp-btn', 'Email checkout request');
    mail.href = 'mailto:aakashyadav2963@gmail.com?subject=' + encodeURIComponent('Checkout request — RelyStack') +
                '&body=' + encodeURIComponent('Tier: ' + (mount.dataset.tier || '') + '\nSite:\nIssue:');
    f.appendChild(mail);
    var teams = el('a', 'tpm-pp-btn ghost', 'Chat on Teams instead');
    teams.href = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
    teams.target = '_blank'; teams.rel = 'noopener';
    f.appendChild(teams);
    return f;
  }

  /* ------------------------------------------------------------ checkout flows */
  /* PayPal caps purchase_units[0].custom_id at 255 characters. The previous
     build emitted issue_summary sliced to 1200 chars, so the JSON routinely ran
     300+ chars and rest.js's .slice(0, 255) cut it mid-string. A truncated JSON
     is unparseable, parseCustomId returned an empty object, the ticket pipeline
     threw NO_EMAIL and NO TICKET WAS CREATED AT ALL — the silent kill path.
     Fix: cap every value, then drop least-critical fields until the JSON fits,
     never truncating the string itself. client_email / v / source are never
     dropped (client_email is what keeps the ticket from failing).
     Click attribution does NOT travel in custom_id — it is sent in meta and
     persisted server-side at order creation (see api/paypal/orders.js), so it
     survives the webhook path which has no client state. */
  function buildCustomId(meta, tier) {
    var o = {
      v: 1,
      source: 'tpm-web',
      client_email: (meta.client_email || '').slice(0, 120),
      wp_site_url: (meta.wp_site_url || '').slice(0, 200),
      service_tier: (TIERS[tier] ? TIERS[tier].name : tier).slice(0, 60),
      tier_key: String(tier).slice(0, 40),
      issue_summary: (meta.issue_summary || '').slice(0, 60)
    };
    var droppable = ['issue_summary', 'wp_site_url', 'service_tier', 'tier_key'];
    var json = JSON.stringify(o);
    for (var i = 0; i < droppable.length && json.length > 250; i++) {
      delete o[droppable[i]];
      json = JSON.stringify(o);
    }
    /* Last resort: if even a 120-char email cannot fit (impossible for a real
       address, but the guard must be total), shrink the email itself so the
       JSON always parses. An over-long address is a data problem; a truncated
       custom_id is a lost-ticket problem. */
    if (json.length > 255) {
      var keep = 120, fallback;
      do {
        keep -= 10;
        fallback = JSON.stringify({ v: 1, source: 'tpm-web',
                                    client_email: (o.client_email || '').slice(0, Math.max(keep, 0)) });
      } while (fallback.length > 255 && keep > 0);
      json = fallback;
    }
    return json;
  }

  /* Click attribution for offline-conversion import: read the gclid/gbraid/wbraid
     and landing URL that lp-attribution.js stored, plus the UTM params the
     campaign suffix added. Returned flat so it can ride in the POST body's meta
     without colliding with the 255-char custom_id limit. */
  function collectAttribution() {
    var out = { click_id: '', gclid: '', gbraid: '', wbraid: '', landing_url: '' };
    try {
      var ids = JSON.parse(localStorage.getItem('wps_lp_click_ids_v1') || 'null') || {};
      var land = JSON.parse(localStorage.getItem('wps_lp_landing_v1') || 'null');
      out.gclid = ids.gclid || '';
      out.gbraid = ids.gbraid || '';
      out.wbraid = ids.wbraid || '';
      out.click_id = out.gclid || out.gbraid || out.wbraid || '';
      out.landing_url = (land && land.url) || '';
    } catch (e) { /* private mode / no storage */ }
    try {
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (n) {
        var v = new URLSearchParams(location.search).get(n);
        if (v) out[n] = String(v).slice(0, 200);
      });
    } catch (e) { /* very old browsers */ }
    return out;
  }

  function startOneTime(mount, tier, amount, meta) {
    var btn = el('paypal-button', 'tpm-pp-native');
    btn.setAttribute('type', 'pay');
    btn.hidden = true;
    mount.appendChild(btn);

    getInstance().then(function (inst) {
      return inst.findEligibleMethods({ currencyCode: CURRENCY }).then(function (methods) {
        if (!methods.isEligible('paypal')) throw new Error('paypal not eligible');
        var session = inst.createPayPalOneTimePaymentSession({
          onApprove: function (data) {
            return api('/paypal/orders/' + encodeURIComponent(data.orderId) + '/capture', { method: 'POST' })
              .then(function (r) {
                var b = r.body || {};
                if (b.unlockToken) {
                  unlockAdvanced(b.unlockToken, b.email || (meta && meta.client_email) || '');
                } else {
                  showSuccess(b.ticket_id, b.transaction_id);
                }
              })
              .catch(function () { showSuccess(null, data.orderId); });
          },
          onCancel: function () { /* buyer closed the popup; button stays usable */ },
          onError: function () { mount.appendChild(fallbackNode(mount, 'PayPal reported an error. Please retry or use the channels below.')); }
        });
        btn.hidden = false;
        btn.addEventListener('click', function () {
          var orderPromise = api('/paypal/orders', {
            method: 'POST',
            body: JSON.stringify({
              tier: tier,
              amount: amount,
              currency: CURRENCY,
              custom_id: buildCustomId(meta, tier),
              meta: Object.assign({}, meta, { attribution: collectAttribution() }),
              description: TIERS[tier] ? TIERS[tier].name : tier
            })
          }).then(function (r) {
            if (!r.ok || !r.body || !r.body.orderId) throw new Error((r.body && r.body.error) || 'order create failed');
            return { orderId: r.body.orderId };
          });
          try { session.start({ presentationMode: 'auto' }, orderPromise); }
          catch (e) { mount.appendChild(fallbackNode(mount)); }
        });
      });
    }).catch(function () {
      btn.remove();
      mount.appendChild(fallbackNode(mount));
    });
  }

  function startSubscription(mount, tier, meta) {
    var btn = el('paypal-button', 'tpm-pp-native');
    btn.setAttribute('type', 'subscribe');
    btn.hidden = true;
    mount.appendChild(btn);

    getInstance().then(function (inst) {
      return inst.findEligibleMethods({ currencyCode: CURRENCY }).then(function (methods) {
        if (!methods.isEligible('paypal')) throw new Error('paypal not eligible');
        var session = inst.createPayPalSubscriptionPaymentSession({
          createSubscription: function () {
            return api('/paypal/subscriptions', {
              method: 'POST',
              body: JSON.stringify({
                tier: tier,
                plan_id: mount.dataset.planId || (cfg.tiers && cfg.tiers.care_99 && cfg.tiers.care_99.planId) || '',
                custom_id: buildCustomId(meta, tier),
                meta: Object.assign({}, meta, { attribution: collectAttribution() })
              })
            }).then(function (r) {
              if (!r.ok || !r.body || !r.body.subscriptionId) throw new Error((r.body && r.body.error) || 'subscription create failed');
              return { subscriptionId: r.body.subscriptionId };
            });
          },
          onApprove: function (data) {
            showSuccess(null, data.subscriptionId);
          },
          onCancel: function () {},
          onError: function () { mount.appendChild(fallbackNode(mount, 'PayPal reported an error. Please retry or use the channels below.')); }
        });
        btn.hidden = false;
        btn.addEventListener('click', function () {
          try { session.start({ presentationMode: 'auto' }); }
          catch (e) { mount.appendChild(fallbackNode(mount)); }
        });
      });
    }).catch(function () {
      btn.remove();
      mount.appendChild(fallbackNode(mount));
    });
  }

  window.TPMUnlockAdvanced = function (token, email) {
    try { localStorage.setItem('relystack_advanced_token', token); } catch (e) {}
    return { token: token, email: email || '' };
  };

  /* ------------------------------------------------------------ mount logic */
  function mount(element) {
    var tier = element.dataset.tier || 'emergency_49';
    var def = TIERS[tier] || TIERS.emergency_49;
    var amount = element.dataset.amount || def.amount;
    var label = element.dataset.label || def.name;
    if (element.dataset.ready) return;
    element.dataset.ready = '1';

    var box = el('div', 'tpm-pp-mount');
    var cap = el('div', 'tpm-pp-cap');
    cap.appendChild(el('strong', null, label));
    var guard = el('span', 'tpm-pp-guard');
    guard.textContent = 'PayPal checkout · 30-day money-back guarantee';
    cap.appendChild(guard);
    box.appendChild(cap);

    var mountPoint = el('div', 'tpm-pp-holder');
    box.appendChild(mountPoint);
    var note = el('p', 'tpm-pp-fineprint');
    note.textContent = def.description || '';
    box.appendChild(note);
    element.appendChild(box);

    if (element.dataset.quote === '1' || def.mode === 'quote' || !amount) {
      /* Quote-first tier: intake collects the brief, amount comes from data-amount
         or the agreed quote stored on the element. */
      runQuoteFlow(mountPoint, tier, element);
      return;
    }
    if (def.mode === 'subscription') {
      startSubscription(mountPoint, tier, collectPageMeta());
      return;
    }
    /* Annual tier WITH a real PayPal plan id bills as a true recurring
       subscription; without one it falls through to the $1.99/year order below. */
    if (tier === 'advanced_2yr' && def.planId) {
      def.mode = 'subscription';
      startSubscription(mountPoint, tier, collectPageMeta());
      return;
    }
    /* One-time: PayPal needs metadata before the order. If the page already
       carries it (LP forms) the native button renders straight away, unchanged.
       If NOT (e.g. checkout/ticket.html has no intake form) we used to auto-open
       the intake modal ON PAGE LOAD, which blocked the whole checkout behind a
       dialog. Now: a click-driven button opens intake only when the buyer
       actually chooses PayPal. */
    var pre = collectPageMeta();
    if (pre.client_email && pre.issue_summary) {
      startOneTime(mountPoint, tier, amount, pre);
    } else {
      var askBtn = el('button', 'tpm-pp-btn', 'Pay with PayPal');
      askBtn.type = 'button';
      askBtn.addEventListener('click', function () {
        askBtn.disabled = true;
        askBtn.textContent = 'Preparing...';
        openIntake(tier, amount, function (meta) {
          startOneTime(mountPoint, tier, amount, meta);
          askBtn.remove();
        });
      });
      mountPoint.appendChild(askBtn);
    }
  }

  function runQuoteFlow(mountPoint, tier, element) {
    var btn = el('button', 'tpm-pp-btn quote', 'Describe your scope & pay');
    btn.type = 'button';
    btn.addEventListener('click', function () {
      openIntake(tier, element.dataset.amount || '', function (meta, amount) {
        var amt = amount || element.dataset.amount || '';
        if (!/^\d+(\.\d{1,2})?$/.test(amt)) {
          /* No agreed amount yet: send the brief, we return a written quote. */
          api('/tickets', {
            method: 'POST',
            body: JSON.stringify({
              name: meta.client_email.split('@')[0],
              email: meta.client_email,
              subject: meta.service_tier || 'Custom scope request',
              description: meta.issue_summary,
              site_url: meta.wp_site_url,
              priority: 'high',
              source: 'paypal-quote-intake'
            })
          }).then(function () {
            var ok = el('p', 'tpm-pp-quote-ok');
            ok.textContent = 'Brief received — you will get a written quote by email within one business day, plus a payment link.';
            mountPoint.appendChild(ok);
          }).catch(function () {
            mountPoint.appendChild(fallbackNode(mountPoint, 'Could not submit the brief just now.'));
          });
          return;
        }
        startOneTime(mountPoint, tier, amt, meta);
      });
    });
    mountPoint.appendChild(btn);
  }

  /* ------------------------------------------- self-contained UI styling */
  function injectStyle() {
    if (document.getElementById('tpm-pp-css')) return;
    var css = document.createElement('style');
    css.id = 'tpm-pp-css';
    css.textContent =
      '.tpm-pp-mount{display:flex;flex-direction:column;gap:8px;max-width:520px;padding:16px 18px;border-radius:16px;' +
      'border:1px solid rgba(11,18,32,.12);background:linear-gradient(180deg,#fff,#f6f7f9);box-shadow:0 1px 2px rgba(2,6,23,.05),0 10px 30px rgba(2,6,23,.08);' +
      'font:inherit;color:#0b1220}' +
      '.tpm-pp-cap{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}' +
      '.tpm-pp-cap strong{font-size:15px;font-variation-settings:"wght" 620}' +
      '.tpm-pp-guard{font-size:11.5px;color:#64748b}' +
      '.tpm-pp-holder{min-height:44px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}' +
      '.tpm-pp-fineprint{margin:0;font-size:12.5px;color:#475569}' +
      '.tpm-pp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 20px;border-radius:999px;' +
      'border:0;background:linear-gradient(135deg,#0D9488,#0059b8);color:#fff;font-size:14px;font-weight:600;font-variation-settings:"wght" 600;' +
      'text-decoration:none;cursor:pointer;box-shadow:0 8px 24px rgba(13,148,136,.32);transition:transform .16s cubic-bezier(.22,1.2,.36,1),box-shadow .2s}' +
      '.tpm-pp-btn:hover{transform:translateY(-1px);box-shadow:0 12px 32px rgba(13,148,136,.4)}' +
      '.tpm-pp-btn.ghost{background:transparent;color:#0b1220;border:1px solid rgba(11,18,32,.22);box-shadow:none}' +
      '.tpm-pp-btn.ghost:hover{background:rgba(11,18,32,.06);color:#0b1220}' +
      '.tpm-pp-btn.quote{margin:4px 0}' +
      '.tpm-pp-fallback{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:12px;border:1px dashed rgba(11,18,32,.25);background:#fff}' +
      '.tpm-pp-fallback p{margin:0;font-size:12.5px;color:#475569}' +
      '.tpm-pp-quote-ok{font-size:12.5px;color:#16a34a;margin:2px 0 0}' +
      'paypal-button{min-height:44px}' +
      '.tpm-pp-modal{position:fixed;inset:0;z-index:10002;display:none;align-items:center;justify-content:center;' +
      'background:rgba(2,6,23,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
      '.tpm-pp-modal.open{display:flex}' +
      '.tpm-pp-modal-box{width:min(460px,calc(100vw - 32px));background:#fff;border-radius:20px;padding:24px;box-shadow:0 30px 80px rgba(2,6,23,.3);' +
      'display:flex;flex-direction:column;gap:12px;color:#0b1220}' +
      '.tpm-pp-modal-box h3{margin:0;font-size:19px}' +
      '.tpm-pp-modal-sub{margin:0;font-size:13px;color:#475569}' +
      '.tpm-pp-field{display:flex;flex-direction:column;gap:5px}' +
      '.tpm-pp-field label{font-size:12px;font-weight:600;color:#334155}' +
      '.tpm-pp-field input,.tpm-pp-field textarea{border:1px solid rgba(11,18,32,.18);border-radius:10px;padding:9px 11px;font:inherit}' +
      '.tpm-pp-field input:focus-visible,.tpm-pp-field textarea:focus-visible{outline:2px solid #0D9488;outline-offset:1px}' +
      '.tpm-pp-modal-row{display:flex;gap:10px;margin-top:4px}' +
      '.tpm-pp-modal-row .tpm-pp-btn{flex:1}' +
      '.tpm-pp-modal-err{margin:0;font-size:12.5px;color:#dc2626;min-height:1em}' +
      '.tpm-pp-overlay{position:fixed;inset:0;z-index:10003;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(2,6,23,.6);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
      '.tpm-pp-overlay-box{width:min(430px,calc(100vw - 32px));background:#fff;border-radius:20px;padding:28px;text-align:center;' +
      'display:flex;flex-direction:column;gap:10px;box-shadow:0 30px 80px rgba(2,6,23,.35);color:#0b1220}' +
      '.tpm-pp-tick{width:52px;height:52px;border-radius:50%;margin:0 auto;display:grid;place-items:center;background:#16a34a;color:#fff;' +
      'font-size:28px;line-height:1}' +
      '.tpm-pp-overlay-box h3{margin:0;font-size:20px}' +
      '.tpm-pp-overlay-box p{margin:0;font-size:13.5px;color:#334155}' +
      '.tpm-pp-ticket b{color:#0D9488}' +
      '.tpm-pp-txn code{font-size:12px;word-break:break-all}' +
      '.tpm-pp-sla strong{color:#dc2626;font-variation-settings:"wght" 700}' +
      '.tpm-pp-overlay-note{font-size:12px;color:#64748b}' +
      '@media (prefers-reduced-motion: reduce){.tpm-pp-btn{transition:none}}';
    document.head.appendChild(css);
  }

  /* ------------------------------------------------------------ public api */
  injectStyle();
  window.TPMPayPal = {
    TIERS: TIERS,
    mount: mount,
    open: function (tier, meta) { /* programmatic entry for service modals */ openIntake(tier, (meta && meta.amount) || '', function (m) { startOneTime($('#tpm-pp-flyout') || document.body, tier, (meta && meta.amount) || '', m); }); }
  };

  function boot() {
    var nodes = document.querySelectorAll('[data-tpm-paypal]');
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();