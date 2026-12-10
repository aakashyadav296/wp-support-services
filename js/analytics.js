/* RelyStack Analytics — lightweight page-view tracker
   Posts to /api/analytics/pageview on the live API (via resolveApi).
   Visitor identity: a durable a_vid in localStorage (falls back to the
   wps_vid chat cookie so one device = one visitor across chat + analytics).
   Sessions: per-tab a_sid in sessionStorage. Both are sent with every
   pageview; the SERVER counts uniques by visitor id — never by IP, because
   every real visitor arrives through the same tunnel address.
   Version: 20261208i */
(function () {
  'use strict';
  var SENT = false;
  var SESSION_ID = 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  try { sessionStorage.setItem('a_sid', SESSION_ID); } catch (e) {}

  var VISITOR_ID = '';
  try {
    VISITOR_ID = localStorage.getItem('a_vid') || '';
    if (!VISITOR_ID) {
      var m = document.cookie.match(/(?:^|; )wps_vid=([^;]*)/);
      VISITOR_ID = (m ? decodeURIComponent(m[1]) : '') || '';
    }
    if (!VISITOR_ID) {
      VISITOR_ID = 'v_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      document.cookie = 'a_vid=' + VISITOR_ID + ';path=/;max-age=31536000;samesite=Lax';
    }
    localStorage.setItem('a_vid', VISITOR_ID);
  } catch (e) {
    VISITOR_ID = 'v_anon_' + Date.now().toString(36);
  }

  var API = null;
  var apiResolving = null;

  function isLocalOrigin() {
    return location.protocol === 'file:' ||
           /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ||
           location.port === '8088' || location.port === '8090';
  }

  function resolveApi() {
    if (API) return Promise.resolve(API);
    if (apiResolving) return apiResolving;
    if (isLocalOrigin()) {
      var seg = location.pathname.match(/^\/[^/]+\//);
      var prefix = seg ? seg[0].replace(/\/+$/, '') : '';
      API = prefix + '/api';
      return Promise.resolve(API);
    }
    var seg = location.pathname.match(/^\/[^/]+\//);
    apiResolving = (function () {
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var t = ctl ? setTimeout(function () { ctl.abort(); }, 3000) : null;
      return fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .finally(function () { if (t) clearTimeout(t); });
    })()
      .then(function (r) { if (!r.ok) throw new Error('no api-base.json'); return r.json(); })
      .then(function (j) {
        if (!j || !j.api_base) throw new Error('api_base missing');
        API = String(j.api_base).replace(/\/+$/, '') + '/api';
        return API;
      })
      .catch(function () {
        var seg2 = location.pathname.match(/^\/[^/]+\//);
        var prefix2 = seg2 ? seg2[0].replace(/\/+$/, '') : '';
        API = prefix2 + '/api';
        return API;
      });
    return apiResolving;
  }

  function sendPageview() {
    if (SENT) return;
    var path = location.pathname + location.search;
    var referrer = document.referrer || '';
    var ua = navigator.userAgent || '';
    var payload = JSON.stringify({
      path: path, session: SESSION_ID, visitor: VISITOR_ID,
      referrer: referrer, userAgent: ua,
      lang: navigator.language || '', tz: (Intl && Intl.DateTimeFormat) ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''
    });
    /* success-gated SENT + one re-resolve retry: during a quick-tunnel
       rotation api-base.json can briefly return a dead URL — re-resolve
       (no-store) once instead of silently losing the pageview forever */
    function attempt(base, tries) {
      fetch(base + '/analytics/pageview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: payload
      }).then(function (r) {
        if (r.ok || r.status === 429) { SENT = true; return; }
        throw new Error('http ' + r.status);
      }).catch(function () {
        if (tries <= 0) return;
        API = null; apiResolving = null; SENT = false;
        resolveApi().then(function (b2) { attempt(b2, tries - 1); });
      });
    }
    resolveApi().then(function (base) { attempt(base, 1); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sendPageview);
  } else {
    sendPageview();
  }

  var origPush = history.pushState;
  var origReplace = history.replaceState;
  history.pushState = function () { origPush.apply(this, arguments); SENT = false; sendPageview(); };
  history.replaceState = function () { origReplace.apply(this, arguments); SENT = false; sendPageview(); };
  window.addEventListener('popstate', function () { SENT = false; sendPageview(); });
})();