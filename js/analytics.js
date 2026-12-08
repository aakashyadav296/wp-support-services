/* RelyStack Analytics — lightweight page-view tracker
   Posts to /api/analytics/pageview on the live API (via resolveApi).
   Runs on all public pages; excluded from admin/ops-portal/email artifacts.
   Version: 20261208g — uses api-base.json tunnel for GitHub Pages */
(function () {
  'use strict';
  var SENT = false;
  var SESSION_ID = 'sv_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  try { sessionStorage.setItem('rs_analytics_session', SESSION_ID); } catch (e) {}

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
    resolveApi().then(function (base) {
      fetch(base + '/analytics/pageview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify({ path: path, session: SESSION_ID, referrer: referrer, userAgent: ua })
      }).catch(function () { /* silent — analytics must not break the page */ });
      SENT = true;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sendPageview);
  } else {
    sendPageview();
  }

  /* Also track SPA-style navigation if the page uses pushState/replaceState */
  var origPush = history.pushState;
  var origReplace = history.replaceState;
  history.pushState = function () {
    origPush.apply(this, arguments);
    SENT = false; sendPageview();
  };
  history.replaceState = function () {
    origReplace.apply(this, arguments);
    SENT = false; sendPageview();
  };
  window.addEventListener('popstate', function () { SENT = false; sendPageview(); });
})();