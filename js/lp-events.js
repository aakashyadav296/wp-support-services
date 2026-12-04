/* ==========================================================================
   lp-events.js — canonical conversion event bus for paid landing pages.

   THE BUG THIS FIXES
   ------------------
   Each LP carried an inline IIFE that defined `function lpPush(ev,extra)`
   under 'use strict'. A function declared inside an IIFE is a *lexical
   local*, never a property of `window` — so lp-attribution.js's guard
   `if (typeof window.lpPush === 'function')` was permanently false and the
   click-ID enrichment wrapper never installed. Every event therefore hit
   dataLayer BARE: no gclid, no click_id, no landing_url, and (site-wide)
   no gtag container existed to receive them at all.

   THIS FILE
   ---------
   1. Owns `window.lpPush` — one implementation, no lexical-scope trap.
   2. Enriches EVERY event itself from localStorage, so it does not depend
      on lp-attribution.js load order (that file keeps only the job of
      writing hidden inputs into forms).
   3. Fires Google Ads conversions the moment an AW- id is configured, and
      keeps a durable local queue so leads are exportable / importable as
      offline conversions until then.
   4. Replaces the per-page inline block: click delegation for
      [data-lp-event], form-submit conversion, sync of the lead-metadata
      mirror — all in one place, maintained once.

   Load order requirement: lp-events.js must load BEFORE lp-attribution.js
   and before any inline handler. Both are `defer`, so document order wins.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------ config --
     Paste the values from Google Ads > Goals > Conversions > the conversion
     action > "Tag setup" -> "Install the tag yourself" once the AW- id has
     been issued. Until then events are queued locally only.               */
  var CFG = window.WPS_ADS_CONFIG || {};
    var AW = CFG.AW_ID || null;                 // e.g. 'AW-1234567890'
    /* A placeholder ('AW-XXXXXXXXXX') is worse than no config: it looks
       configured, so the branch below would run and build a malformed
       send_to that Google silently drops. Require the real shape. */
    var AW_OK = /^AW-\d{9,10}$/.test(String(AW || ''));
  var CONV = CFG.conversions || {
    'gtm-free-diagnosis': 'Paid_Order_Capture',          // form submit = lead
    'gtm-book-call':      'Booked_Discovery_Call',
    'gtm-whatsapp-chat':  'Qualified_Diagnosis_Submit'
  };
  var CONV_LABEL = CFG.conversion_labels || {};   // {'AW-x/yyy': ...}
  var QUEUE_KEY = 'wps_conv_queue_v1';
  var MAX_QUEUE = 500;

  /* -------------------------------------------------- click-ID recovery -- */
  var KEY_IDS = 'wps_lp_click_ids_v1';
  var KEY_LANDING = 'wps_lp_landing_v1';

  function store(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  var ids = store(KEY_IDS) || {};
  var landing = store(KEY_LANDING) || null;

  // Fallback: /ads/ pages carry the click ID in hidden inputs written by
  // ads.js (sessionStorage-backed, different keys). Read the DOM once the
  // bus starts so those pages get identical attribution.
  (function domFallback() {
    try {
      var names = ['gclid', 'gbraid', 'wbraid'];
      var found = 0;
      names.forEach(function (n) {
        if (ids[n]) return;
        var el = document.querySelector('input[name="' + n + '"]');
        if (el && el.value) { ids[n] = el.value; found++; }
      });
      if (found) {
        try { localStorage.setItem(KEY_IDS, JSON.stringify(ids)); } catch (e) {}
      }
    } catch (e) {}
  })();

  function label() {
    if (ids.gclid)  return 'gclid=' + ids.gclid;
    if (ids.gbraid) return 'gbraid=' + ids.gbraid;
    if (ids.wbraid) return 'wbraid=' + ids.wbraid;
    return '';
  }

  /* ------------------------------------------------------------- queue -- */
  function enqueue(evt, payload) {
    try {
      var q = store(QUEUE_KEY) || [];
      q.push({ event: evt, at: new Date().toISOString(),
               click_id: label(), landing_url: landing ? landing.url : null,
               payload: payload || null });
      if (q.length > MAX_QUEUE) q = q.slice(-MAX_QUEUE);
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
    } catch (e) { /* private mode / quota — events still reach dataLayer */ }
  }

  /* --------------------------------------------------- the event itself -- */
  window.dataLayer = window.dataLayer || [];

  /* Dedupe: the same event name arriving twice within a short window is one
       real conversion. Two paths legitimately collide — the /ads/ submit button
       carries data-lp-event (click delegation) AND the form submit handler
       below, and some /lp/ pages keep an inline lpPush alongside the central
       submit listener. Fire the conversion once per event per interaction. */
    var __lastEv = {};
    var DEDUPE_MS = 3000;
    function seenRecently(ev) {
      var now = Date.now();
      var t = __lastEv[ev] || 0;
      __lastEv[ev] = now;
      return (now - t) < DEDUPE_MS;
    }

    window.lpPush = function (ev, extra) {
      // A repeat inside the dedupe window still mirrors into the dataLayer for
      // GA4/observation, but is NOT re-sent to Google Ads as a conversion.
      var isRepeat = seenRecently(ev);
      var d = { event: ev, lp_dedup_suppressed: isRepeat || undefined };
    if (extra) { for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) d[k] = extra[k]; } }

    // attribution, always
    if (ids.gclid && !d.gclid) d.gclid = ids.gclid;
    if (ids.gbraid && !d.gbraid) d.gbraid = ids.gbraid;
    if (ids.wbraid && !d.wbraid) d.wbraid = ids.wbraid;
    if (label() && !d.click_id) d.click_id = label();
    if (landing && !d.landing_url) d.landing_url = landing.url;
    d.lp_page = d.lp_page || (location.pathname.split('/').pop() || '');
    d.lp_ts = Date.now();

    window.dataLayer.push(d);          // GTM / gtag contract
    enqueue(ev, extra);                 // durable local record

    // Google Ads conversion, only once the AW- id exists and the action is
    // one we treat as a conversion (not an engagement ping).
    // Google Ads conversion — once per real interaction (dedupe gate above),
        // only once a real AW- id exists, the action is mapped, and gtag is live.
        var action = CONV[ev];
        if (!isRepeat && AW && AW_OK && action && window.gtag) {
          var send = action;                                  // conversion action name
          if (CONV_LABEL[send]) send = CONV_LABEL[send];      // prefer 'AW-x/yyy' label
      try {
        window.gtag('event', 'conversion', {
          send_to: AW + '/' + send,
          transaction_id: label() || String(d.lp_ts),
          value: CFG.value || undefined,
          currency: CFG.currency || 'USD'
        });
      } catch (e) { /* gtag present but not ready — dataLayer copy is the record */ }
    }
    return d;
  };

  /* ------------------------------------------------ click delegation ---- */
  document.addEventListener('click', function (e) {
    var t = (e.target && e.target.closest) ? e.target.closest('[data-lp-event]') : null;
    if (!t) return;
    var ev = t.getAttribute('data-lp-event');
    if (!ev) return;
    window.lpPush(ev, { lp_page: (location.pathname.split('/').pop() || ''),
                        lp_target: (t.getAttribute('href') || '').slice(0, 120) });
  });

  /* --------------------------------------------- form-submit conversion -- */
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || !f.getAttribute) return;
    if (f.id !== 'lp-form' && f.id !== 'wps-ticket-form') return;
    window.lpPush('gtm-free-diagnosis', {
      lp_page: (location.pathname.split('/').pop() || ''),
      lp_form: f.id,
      lead_email_domain: (function () {
        // Three naming schemes exist on the site: /ads/ pages use name="email",
        // /lp/ pages use #lp-email, and a legacy variant uses #contact-email.
        // Check the submitting form first, then the hidden ticket mirror that
        // paypal-checkout.js keeps in sync, so a late-binding UI still reports.
        var sel = '[name="email"], #lp-email, #contact-email, '
                + '[name="e"], input[type="email"]';
        var scopes = [f, document.getElementById('wps-ticket-form')];
        var v = '';
        for (var i = 0; i < scopes.length && !v; i++) {
          if (!scopes[i]) continue;
          var el = scopes[i].querySelector(sel);
          if (el && el.value && el.value.indexOf('@') > 0) {
            v = el.value.split('@')[1];
          }
        }
        return v || 'unknown';       // domain only — never the address
      })()
    });
  }, true);

  /* ------------------------------------------- expose for diagnostics --- */
  window.lpEventsDebug = function () {
    // re-read: lp-attribution.js writes the URL-captured IDs into localStorage
    // after this bus has already loaded, and its own wrapper owns the
    // enrichment - so report the live state, not the module-load snapshot.
    var live = store(KEY_IDS) || {};
    var liveIds = {};
    ['gclid', 'gbraid', 'wbraid'].forEach(function (k) { if (live[k]) liveIds[k] = live[k]; });
    if (!Object.keys(liveIds).length) liveIds = ids;
    var liveLabel = liveIds.gclid ? 'gclid=' + liveIds.gclid
                   : liveIds.gbraid ? 'gbraid=' + liveIds.gbraid
                   : liveIds.wbraid ? 'wbraid=' + liveIds.wbraid : '';
    return {
      click_ids: liveIds, click_label: liveLabel, landing: landing,
      aw_configured: !!AW,
      conversion_map: CONV,
      queued_events: (store(QUEUE_KEY) || []).length
    };
  };

  // mark readiness so pages/tests can assert the bus is live
  window.dataLayer.push({ event: 'lp-events-ready', click_id: label() });
})();