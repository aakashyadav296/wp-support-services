/* Coinbase Commerce checkout — hosted page integration for RelyStack.
   Tiers: same as PayPal ($29 Emergency, $50 Audit, $100 Rescue, Custom quote).
   Pre-payment intake metadata travels in charge.metadata and is used by the webhook
   to auto-create the OPEN_PAID ticket.

   Flow: mount element -> collect metadata -> create charge via API -> redirect to
   Coinbase hosted page -> webhook confirms -> ticket created.

   No dead ends: every failure path resolves to a working human channel (email/Teams). */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- config */
  var cfg = window.TPM_COINBASE_CONFIG || {};
  var API_KEY = cfg.apiKey || ''; /* Not used client-side; server has it */
  var BASE = (function () {
    var s = document.currentScript;
    if (!s) {
      for (var a = document.getElementsByTagName('script'), i = a.length - 1; i >= 0; i--) {
        if (/coinbase-checkout\.js/.test(a[i].src)) { s = a[i]; break; }
      }
    }
    return s ? s.src.replace(/\/js\/coinbase-checkout\.js.*$/, '') : '';
  })();
  var CURRENCIES = cfg.currencies || ['USD', 'USDC', 'ETH', 'BTC'];
  var DEFAULT_CURRENCY = cfg.defaultCurrency || 'USD';
  var PORTAL_BASE = cfg.portalBase || '';
  var SLA_MINUTES = cfg.slaMinutes || 30;

  /* Tier registry — mirrors paypal-checkout.js TIERS */
  var TIERS = {
    emergency_29: {
      amount: '29.00', currency: 'USD', mode: 'one-time',
      name: 'Emergency WordPress Fix — 30 min',
      description: '30-minute emergency triage: WSOD, checkout failure, malware, hack cleanup.'
    },
    audit_50: {
      amount: '50.00', currency: 'USD', mode: 'one-time',
      name: 'Speed & Security Audit',
      description: 'Core Web Vitals analysis + hardening report + remediation plan.'
    },
    rescue_100: {
      amount: '100.00', currency: 'USD', mode: 'one-time',
      name: 'Priority Rescue / Care Setup',
      description: 'Full recovery + ongoing care plan setup + 30-day follow-up.'
    },
    custom_quote: {
      amount: null, currency: 'USD', mode: 'quote',
      name: 'Custom Scope — Quote First',
      description: 'Enterprise, WooCommerce, SFMC/HubSpot/Braze, MCP/Agentic AI. Written quote before any payment.'
    },
    advanced_199: {
      amount: '1.99', currency: 'USD', mode: 'one-time',
      name: 'Advanced AI Tools — $1.99/year',
      description: 'Unlock 31 international validators, compliance checkers, builders. Annual key, renews manually.'
    }
  };
  Object.keys(cfg.tiers || {}).forEach(function (k) {
    TIERS[k] = Object.assign(TIERS[k] || {}, cfg.tiers[k]);
  });

  /* ------------------------------------------------------------ api routing */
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
    /* Block orders with placeholder emails before they hit the server. */
    if (path.indexOf('/coinbase/charges') === 0) {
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
      } catch (e) { /* malformed body caught by server */ }
    }
    return resolveApi().then(function (base) {
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 10000) : null;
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

  /* Block placeholder emails (example.com, test.com, localhost, etc.) */
  var PLACEHOLDER_EMAIL = /(^|[.@])(example\.(com|org|net)|test\.com|localhost)$/i;
  function isPlaceholderEmail(e) {
    var s = String(e || '').trim().toLowerCase();
    if (!s) return true;
    if (s.indexOf('@') < 0) return true;
    if (PLACEHOLDER_EMAIL.test(s)) return true;
    if (/page-visitor@|lp-visitor@|visitor@|noreply@|no-reply@/.test(s)) return true;
    return false;
  }

  /* Collect metadata from page forms (mirrors paypal-checkout.js) */
  function collectPageMeta() {
    var meta = { client_email: '', wp_site_url: '', service_tier: '', issue_summary: '' };
    try {
      var vis = $('#lp-email') || $('input[type="email"]') || $('input[name="email"]');
      if (vis && vis.value) meta.client_email = vis.value.trim();
      var visSite = $('#lp-url') || $('#lp-site') || $('input[name="site"]');
      if (visSite && visSite.value) meta.wp_site_url = visSite.value.trim();
      var visIssue = $('#lp-broke') || $('#lp-detail') || $('textarea');
      if (visIssue && visIssue.value) meta.issue_summary = visIssue.value.trim();

      var form = $('#wps-ticket-form');
      if (form) {
        if (!meta.client_email) meta.client_email = (($('#contact-email', form) || {}).value || '').trim();
        if (!meta.wp_site_url) meta.wp_site_url = (($('#contact-site', form) || {}).value || '').trim();
        if (!meta.issue_summary) meta.issue_summary = (($('#contact-description', form) || {}).value || '').trim();
        meta.service_tier = (($('#contact-subject', form) || {}).value || '').trim();
      }
      if (!meta.client_email) {
        var last = JSON.parse(localStorage.getItem('wps_leads') || '[]');
        if (last.length && last[last.length - 1].email) {
          meta.client_email = String(last[last.length - 1].email).trim();
        }
      }
      if (meta.issue_summary) meta.issue_summary = meta.issue_summary.slice(0, 1200);
    } catch (e) { /* best effort */ }
    return meta;
  }

  /* Intake modal (shared pattern with paypal-checkout.js) */
  var modalInited = false;
  function ensureModal() {
    if (modalInited) return;
    var wrap = el('div', 'tpm-cb-modal');
    wrap.id = 'tpm-cb-modal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Checkout details');

    var box = el('div', 'tpm-cb-modal-box');
    var h = el('h3', null, 'Before you pay with Coinbase Commerce');
    box.appendChild(h);
    var p = el('p', 'tpm-cb-modal-sub');
    p.textContent = 'We attach these details to your payment so the engineer starts with the right context.';
    box.appendChild(p);

    var f = el('div', 'tpm-cb-field');
    var l1 = el('label', null, 'Email for your ticket *');
    l1.setAttribute('for', 'tpm-cb-email');
    var i1 = el('input');
    i1.id = 'tpm-cb-email'; i1.type = 'email'; i1.autocomplete = 'email'; i1.required = true;
    f.appendChild(l1); f.appendChild(i1);
    box.appendChild(f);

    var f2 = el('div', 'tpm-cb-field');
    var l2 = el('label', null, 'Site URL (optional)');
    l2.setAttribute('for', 'tpm-cb-site');
    var i2 = el('input');
    i2.id = 'tpm-cb-site'; i2.type = 'text'; i2.placeholder = 'https://yoursite.com'; i2.autocomplete = 'url';
    f2.appendChild(l2); f2.appendChild(i2);
    box.appendChild(f2);

    var f3 = el('div', 'tpm-cb-field');
    var l3 = el('label', null, 'What is happening? *');
    l3.setAttribute('for', 'tpm-cb-issue');
    var i3 = el('textarea');
    i3.id = 'tpm-cb-issue'; i3.rows = 3;
    i3.placeholder = 'e.g. White screen after plugin update at 9pm; checkout also failing';
    f3.appendChild(l3); f3.appendChild(i3);
    box.appendChild(f3);

    var row = el('div', 'tpm-cb-modal-row');
    var cancel = el('button', 'tpm-cb-btn ghost', 'Cancel');
    cancel.type = 'button';
    var go = el('button', 'tpm-cb-btn', 'Continue to Coinbase Commerce');
    go.type = 'button';
    row.appendChild(cancel); row.appendChild(go);
    box.appendChild(row);

    var err = el('p', 'tpm-cb-modal-err');
    err.setAttribute('role', 'alert');
    box.appendChild(err);

    wrap.appendChild(box);
    document.body.appendChild(wrap);

    var state = { tier: null, amount: null, currency: null, onDone: null };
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
      if (cb) cb(meta, state.amount, state.currency);
    });
    modalInited = true;
  }

  function openIntake(tier, amount, currency, onDone) {
    ensureModal();
    var modal = $('#tpm-cb-modal');
    modal.__state.tier = tier;
    modal.__state.amount = amount;
    modal.__state.currency = currency;
    modal.__state.onDone = onDone;
    var pre = collectPageMeta();
    if (pre.client_email) $('#tpm-cb-email').value = pre.client_email;
    if (pre.wp_site_url) $('#tpm-cb-site').value = pre.wp_site_url;
    if (pre.issue_summary) $('#tpm-cb-issue').value = pre.issue_summary;
    modal.classList.add('open');
    setTimeout(function () { $('#tpm-cb-email').focus(); }, 30);
  }

  /* ------------------------------------------------------------ success UI */
  function showSuccess(ticketId, txn) {
    var old = $('#tpm-cb-overlay');
    if (old) old.remove();
    var ov = el('div', 'tpm-cb-overlay');
    ov.id = 'tpm-cb-overlay';
    var box = el('div', 'tpm-cb-overlay-box');
    var tick = el('div', 'tpm-cb-tick');
    tick.setAttribute('aria-hidden', 'true');
    tick.textContent = '\u2713';
    box.appendChild(tick);
    box.appendChild(el('h3', null, 'Payment confirmed'));
    if (ticketId) {
      var t = el('p', 'tpm-cb-ticket');
      var b = el('b', null, '');
      b.textContent = ticketId;
      t.appendChild(document.createTextNode('Your ticket: '));
      t.appendChild(b);
      box.appendChild(t);
    }
    if (txn) {
      var tx = el('p', 'tpm-cb-txn');
      tx.appendChild(document.createTextNode('Coinbase charge '));
      var c = el('code', null, '');
      c.textContent = txn;
      tx.appendChild(c);
      box.appendChild(tx);
    }
    var sla = el('p', 'tpm-cb-sla');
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
    var note = el('p', 'tpm-cb-overlay-note');
    note.textContent = 'You will be redirected to your support portal shortly.';
    box.appendChild(note);
    if (ticketId) {
      var link = el('a', 'tpm-cb-btn', 'Open support portal');
      link.href = (PORTAL_BASE || '') + '/portal/client?ticket_id=' + encodeURIComponent(ticketId) + '&payment=success';
      box.appendChild(link);
    }
    ov.appendChild(box);
    document.body.appendChild(ov);
    return ov;
  }

  /* ------------------------------------------------------------ checkout flow */
  function startCheckout(mount, tier, amount, currency, meta) {
    var btn = el('button', 'tpm-cb-btn primary', 'Pay with Coinbase Commerce');
    btn.type = 'button';
    btn.disabled = true;
    btn.textContent = 'Creating charge...';
    mount.appendChild(btn);

    var finalMeta = Object.assign({}, meta, {
      attribution: collectAttribution()
    });

    api('/coinbase/charges', {
      method: 'POST',
      body: JSON.stringify({
        tier: tier,
        amount: amount,
        currency: currency,
        meta: finalMeta,
        description: TIERS[tier] ? TIERS[tier].name : tier,
        return_url: location.origin + (PORTAL_BASE || '') + '/checkout/ticket.html?payment=success',
        cancel_url: location.href
      })
    }).then(function (r) {
      if (!r.ok || !r.body || !r.body.hostedUrl) throw new Error((r.body && r.body.error) || 'charge create failed');
      btn.disabled = false;
      btn.textContent = 'Pay with Coinbase Commerce';
      btn.onclick = function () {
        window.location.href = r.body.hostedUrl;
      };
    }).catch(function (e) {
      if (e && e.blocked) return; /* placeholder email modal handled it */
      btn.remove();
      mount.appendChild(fallbackNode(mount, 'Coinbase Commerce is momentarily unavailable. Please retry or use the channels below.'));
    });
  }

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

  function fallbackNode(mount, message) {
    var f = el('div', 'tpm-cb-fallback');
    var title = el('strong', null, message || 'Coinbase Commerce checkout is momentarily unavailable.');
    f.appendChild(title);
    var sub = el('p');
    sub.textContent = 'No dead ends — use PayPal or email the same details and we open the ticket manually:';
    f.appendChild(sub);
    var mail = el('a', 'tpm-cb-btn', 'Email checkout request');
    mail.href = 'mailto:aakashyadav2963@gmail.com?subject=' + encodeURIComponent('Checkout request — RelyStack') +
                '&body=' + encodeURIComponent('Tier: ' + (mount.dataset.tier || '') + '\nSite:\nIssue:');
    f.appendChild(mail);
    var teams = el('a', 'tpm-cb-btn ghost', 'Chat on Teams instead');
    teams.href = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
    teams.target = '_blank'; teams.rel = 'noopener';
    f.appendChild(teams);
    return f;
  }

  function runQuoteFlow(mount, tier, element) {
    var btn = el('button', 'tpm-cb-btn quote', 'Describe your scope & get a quote');
    btn.type = 'button';
    btn.addEventListener('click', function () {
      openIntake(tier, element.dataset.amount || '', element.dataset.currency || DEFAULT_CURRENCY, function (meta, amount, currency) {
        var amt = amount || element.dataset.amount || '';
        if (!/^\d+(\.\d{1,2})?$/.test(amt)) {
          api('/tickets', {
            method: 'POST',
            body: JSON.stringify({
              name: meta.client_email.split('@')[0],
              email: meta.client_email,
              subject: meta.service_tier || 'Custom scope request',
              description: meta.issue_summary,
              site_url: meta.wp_site_url,
              priority: 'high',
              source: 'coinbase-quote-intake'
            })
          }).then(function () {
            var ok = el('p', 'tpm-cb-quote-ok');
            ok.textContent = 'Brief received — you will get a written quote by email within one business day, plus a payment link.';
            mount.appendChild(ok);
          }).catch(function () {
            mount.appendChild(fallbackNode(mount, 'Could not submit the brief just now.'));
          });
          return;
        }
        startCheckout(mount, tier, amt, currency, meta);
      });
    });
    mount.appendChild(btn);
  }

  /* ------------------------------------------- mount logic */
  function mount(element) {
    var tier = element.dataset.tier || 'emergency_29';
    var def = TIERS[tier] || TIERS.emergency_29;
    var amount = element.dataset.amount || def.amount;
    var currency = element.dataset.currency || def.currency || DEFAULT_CURRENCY;
    var label = element.dataset.label || def.name;
    if (element.dataset.ready) return;
    element.dataset.ready = '1';

    var box = el('div', 'tpm-cb-mount');
    var cap = el('div', 'tpm-cb-cap');
    cap.appendChild(el('strong', null, label));
    var guard = el('span', 'tpm-cb-guard');
    guard.textContent = 'Coinbase Commerce · 30-day money-back guarantee';
    cap.appendChild(guard);
    box.appendChild(cap);

    var mountPoint = el('div', 'tpm-cb-holder');
    box.appendChild(mountPoint);
    var note = el('p', 'tpm-cb-fineprint');
    note.textContent = def.description || '';
    box.appendChild(note);
    element.appendChild(box);

    if (element.dataset.quote === '1' || def.mode === 'quote' || !amount) {
      runQuoteFlow(mountPoint, tier, element);
      return;
    }

    /* Click-driven: metadata is collected when the buyer clicks, never on page
       load. An auto-opening modal on mount blocked the whole checkout page
       (found live: #tpm-cb-modal.open covered every control). */
    var payBtn = el('button', 'tpm-cb-btn primary', 'Pay with Coinbase Commerce');
    payBtn.type = 'button';
    payBtn.addEventListener('click', function () {
      payBtn.disabled = true;
      payBtn.textContent = 'Preparing...';
      var pre = collectPageMeta();
      var go = function (meta) { startCheckout(mountPoint, tier, amount, currency, meta); payBtn.remove(); };
      if (pre.client_email && pre.issue_summary && !isPlaceholderEmail(pre.client_email)) {
        go(pre);
      } else {
        payBtn.disabled = false;
        payBtn.textContent = 'Pay with Coinbase Commerce';
        openIntake(tier, amount, currency, go);
      }
    });
    mountPoint.appendChild(payBtn);
  }

  /* ------------------------------------------- self-contained UI styling */
  function injectStyle() {
    if (document.getElementById('tpm-cb-css')) return;
    var css = document.createElement('style');
    css.id = 'tpm-cb-css';
    css.textContent =
      '.tpm-cb-mount{display:flex;flex-direction:column;gap:8px;max-width:520px;padding:16px 18px;border-radius:16px;' +
      'border:1px solid rgba(11,18,32,.12);background:linear-gradient(180deg,#fff,#f6f7f9);box-shadow:0 1px 2px rgba(2,6,23,.05),0 10px 30px rgba(2,6,23,.08);' +
      'font:inherit;color:#0b1220}' +
      '.tpm-cb-cap{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}' +
      '.tpm-cb-cap strong{font-size:15px;font-variation-settings:"wght" 620}' +
      '.tpm-cb-guard{font-size:11.5px;color:#64748b}' +
      '.tpm-cb-holder{min-height:44px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}' +
      '.tpm-cb-fineprint{margin:0;font-size:12.5px;color:#475569}' +
      '.tpm-cb-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 20px;border-radius:999px;' +
      'border:0;background:linear-gradient(135deg,#0052FF,#00C6FF);color:#fff;font-size:14px;font-weight:600;font-variation-settings:"wght" 600;' +
      'text-decoration:none;cursor:pointer;box-shadow:0 8px 24px rgba(0,82,255,.32);transition:transform .16s cubic-bezier(.22,1.2,.36,1),box-shadow .2s}' +
      '.tpm-cb-btn:hover{transform:translateY(-1px);box-shadow:0 12px 32px rgba(0,82,255,.4)}' +
      '.tpm-cb-btn.ghost{background:transparent;color:#0b1220;border:1px solid rgba(11,18,32,.22);box-shadow:none}' +
      '.tpm-cb-btn.ghost:hover{background:rgba(11,18,32,.06);color:#0b1220}' +
      '.tpm-cb-btn.quote{margin:4px 0}' +
      '.tpm-cb-btn:disabled{opacity:.6;cursor:not-allowed;transform:none}' +
      '.tpm-cb-fallback{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:12px;border:1px dashed rgba(11,18,32,.25);background:#fff}' +
      '.tpm-cb-fallback p{margin:0;font-size:12.5px;color:#475569}' +
      '.tpm-cb-quote-ok{font-size:12.5px;color:#16a34a;margin:2px 0 0}' +
      '.tpm-cb-modal{position:fixed;inset:0;z-index:10002;display:none;align-items:center;justify-content:center;' +
      'background:rgba(2,6,23,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
      '.tpm-cb-modal.open{display:flex}' +
      '.tpm-cb-modal-box{width:min(460px,calc(100vw - 32px));background:#fff;border-radius:20px;padding:24px;box-shadow:0 30px 80px rgba(2,6,23,.3);' +
      'display:flex;flex-direction:column;gap:12px;color:#0b1220}' +
      '.tpm-cb-modal-box h3{margin:0;font-size:19px}' +
      '.tpm-cb-modal-sub{margin:0;font-size:13px;color:#475569}' +
      '.tpm-cb-field{display:flex;flex-direction:column;gap:5px}' +
      '.tpm-cb-field label{font-size:12px;font-weight:600;color:#334155}' +
      '.tpm-cb-field input,.tpm-cb-field textarea{border:1px solid rgba(11,18,32,.18);border-radius:10px;padding:9px 11px;font:inherit}' +
      '.tpm-cb-field input:focus-visible,.tpm-cb-field textarea:focus-visible{outline:2px solid #0052FF;outline-offset:1px}' +
      '.tpm-cb-modal-row{display:flex;gap:10px;margin-top:4px}' +
      '.tpm-cb-modal-row .tpm-cb-btn{flex:1}' +
      '.tpm-cb-modal-err{margin:0;font-size:12.5px;color:#dc2626;min-height:1em}' +
      '.tpm-cb-overlay{position:fixed;inset:0;z-index:10003;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(2,6,23,.6);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
      '.tpm-cb-overlay-box{width:min(430px,calc(100vw - 32px));background:#fff;border-radius:20px;padding:28px;text-align:center;' +
      'display:flex;flex-direction:column;gap:10px;box-shadow:0 30px 80px rgba(2,6,23,.35);color:#0b1220}' +
      '.tpm-cb-tick{width:52px;height:52px;border-radius:50%;margin:0 auto;display:grid;place-items:center;background:#16a34a;color:#fff;' +
      'font-size:28px;line-height:1}' +
      '.tpm-cb-overlay-box h3{margin:0;font-size:20px}' +
      '.tpm-cb-overlay-box p{margin:0;font-size:13.5px;color:#334155}' +
      '.tpm-cb-ticket b{color:#0052FF}' +
      '.tpm-cb-txn code{font-size:12px;word-break:break-all}' +
      '.tpm-cb-sla strong{color:#dc2626;font-variation-settings:"wght" 700}' +
      '.tpm-cb-overlay-note{font-size:12px;color:#64748b}' +
      '@media (prefers-reduced-motion: reduce){.tpm-cb-btn{transition:none}}';
    document.head.appendChild(css);
  }

  /* ------------------------------------------------------------ public api */
  injectStyle();
  window.TPMCoinbase = {
    TIERS: TIERS,
    mount: mount,
    open: function (tier, meta) {
      openIntake(tier, (meta && meta.amount) || '', (meta && meta.currency) || DEFAULT_CURRENCY, function (m) {
        startCheckout($('#tpm-cb-flyout') || document.body, tier, (meta && meta.amount) || '', (meta && meta.currency) || DEFAULT_CURRENCY, m);
      });
    }
  };

  function boot() {
    var nodes = document.querySelectorAll('[data-tpm-coinbase]');
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();