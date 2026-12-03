/* ==========================================================================
   LP click-ID attribution — gclid / gbraid / wbraid capture for paid-traffic
   landing pages (Google Ads: Search, Performance Max, Demand Gen).

   Why: paid clicks carry a click ID in the URL (gclid on Search/PMax,
   gbraid on iOS/Demand Gen, wbraid on YouTube/Max video). Without capturing
   it, a conversion cannot be attributed back to the campaign, ad group, or
   keyword that produced it. Static hosting has no backend, so the ID is:
     1. read from the URL on landing,
     2. cached in localStorage (30 days) so a multi-step or revisiting
        journey keeps the ORIGINAL click's ID — not the next organic visit's,
     3. mirrored into the visible form as hidden inputs and into the
        hidden #wps-ticket-form bridge (which paypal-checkout.js reads),
     4. attached to every data-layer event and to the ticket reference,
        so the engineer replying to the lead can trace the ad click.
   ========================================================================== */
(function () {
  'use strict';

  var KEY_IDS = 'wps_lp_click_ids_v1';
  var KEY_LANDING = 'wps_lp_landing_v1';
  var TTL_DAYS = 30;

  function readParams(names) {
    var out = {};
    try {
      var q = new URLSearchParams(window.location.search || '');
      names.forEach(function (n) { if (q.get(n)) out[n] = q.get(n); });
    } catch (e) {
      // very old browsers: manual parse
      var m = /[?&](gclid|gbraid|wbraid)=([^&]+)/g.exec(window.location.search || '');
      while (m) { out[m[1]] = decodeURIComponent(m[2]); m = /[?&](gclid|gbraid|wbraid)=([^&]+)/g.exec(window.location.search || ''); }
    }
    return out;
  }

  function loadStored() {
    try { return JSON.parse(localStorage.getItem(KEY_IDS) || '{}'); } catch (e) { return {}; }
  }
  function saveStored(obj) {
    try { localStorage.setItem(KEY_IDS, JSON.stringify(obj)); } catch (e) { /* private mode */ }
  }

  // 1. capture from URL; first non-empty ID per param wins and is sticky
  var fresh = readParams(['gclid', 'gbraid', 'wbraid']);
  var stored = loadStored();
  var ids = {};
  ['gclid', 'gbraid', 'wbraid'].forEach(function (k) {
    if (fresh[k]) { ids[k] = fresh[k]; stored[k] = fresh[k]; stored[k + '_at'] = Date.now(); }
    else if (stored[k]) { ids[k] = stored[k]; }
  });
  if (Object.keys(fresh).length) saveStored(stored);

  // 2. landing context (first touch page + time)
  var landing = null;
  try { landing = JSON.parse(localStorage.getItem(KEY_LANDING) || 'null'); } catch (e) {}
  if (!landing || Object.keys(fresh).length) {
    landing = { url: window.location.href, at: Date.now() };
    try { localStorage.setItem(KEY_LANDING, JSON.stringify(landing)); } catch (e) {}
  }

  // attribution string for humans: "gclid=…" or "organic"
  function label() {
    if (ids.gclid) return 'gclid=' + ids.gclid;
    if (ids.gbraid) return 'gbraid=' + ids.gbraid;
    if (ids.wbraid) return 'wbraid=' + ids.wbraid;
    return '';
  }

  // 3. expose for the inline submit handler + paypal bridge
  window.lpClickIds = ids;
  window.lpClickLabel = label;
  window.lpLanding = landing;

  function addHidden(form, name, value) {
    if (!form || !value) return;
    if (form.querySelector('input[name="' + name + '"]')) return;
    var h = document.createElement('input');
    h.type = 'hidden'; h.name = name; h.value = value;
    form.appendChild(h);
  }

  function inject() {
    // visible form + hidden mirror (paypal-checkout.js reads the mirror)
    var targets = [document.getElementById('lp-form'), document.getElementById('wps-ticket-form')];
    Object.keys(ids).forEach(function (k) {
      targets.forEach(function (f) { addHidden(f, k, ids[k]); });
      targets.forEach(function (f) { addHidden(f, 'click_id_label', label()); });
    });
    targets.forEach(function (f) {
      if (f && landing) { addHidden(f, 'landing_url', landing.url); addHidden(f, 'first_touch_at', String(landing.at)); }
    });
    // utm passthrough (helpful even for non-paid campaigns)
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (n) {
      var v = readParams([n])[n];
      if (v) targets.forEach(function (f) { addHidden(f, n, v); });
    });
  }

  // 4. enrich every data-layer event with the click IDs
  if (typeof window.lpPush === 'function') {
    var _lpPush = window.lpPush;
    window.lpPush = function (name, data) {
      data = data || {};
      Object.keys(ids).forEach(function (k) { if (!data[k]) data[k] = ids[k]; });
      if (label() && !data.click_id) data.click_id = label();
      if (landing) { data.landing_url = landing.url; }
      return _lpPush(name, data);
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inject);
  } else { inject(); }
})();