/* RelyStack Analytics — lightweight page-view tracker
   Posts to /api/analytics/pageview on the live API (via resolveApi).
   Runs on all public pages; excluded from admin/ops-portal/email artifacts. */
(function () {
  'use strict';
  var SENT = false;
  var SESSION_ID = 'sv_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  try { sessionStorage.setItem('rs_analytics_session', SESSION_ID); } catch (e) {}

  function resolveApi() {
    var prefix = '/';
    var m = location.pathname.match(/^\/([^/]+)\//);
    if (m) prefix = m[0];
    return prefix + 'api/';
  }

  function sendPageview() {
    if (SENT) return;
    var path = location.pathname + location.search;
    var referrer = document.referrer || '';
    var ua = navigator.userAgent || '';
    var base = resolveApi();
    fetch(base + 'analytics/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify({ path: path, session: SESSION_ID, referrer: referrer, userAgent: ua })
    }).catch(function () { /* silent — analytics must not break the page */ });
    SENT = true;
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