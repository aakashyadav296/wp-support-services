/* ==========================================================================
   RelyStack — Cloudflare Turnstile (shared client module)
   --------------------------------------------------------------------------
   One implementation used by every lead form on the site:
     js/multi-step-form.js  (the sitewide m2f form, 561 pages via nav.js)
     js/lp-lead.js          (the /es/lp/ pages)
     js/hub-form-init.js    (the advanced-tools hub)
   and any page that wants to protect a form on its own.

   WHY A SEPARATE MODULE
   - Turnstile renders inside a container that must exist BEFORE the widget
     script loads, so the mount/reset/token logic has to be shared rather
     than copy-pasted per form.
   - The site key is public and is embedded here; the SECRET never leaves
     the server. The server verifies the token against Cloudflare's
     /turnstile/v0/siteverify before it accepts a lead.

   HOW IT WORKS
   1. window.TurnstileGate.mount(el)  -> renders the widget in el and
      resolves once the script is ready.
   2. window.TurnstileGate.token()    -> the current token (or '').
   3. window.TurnstileGate.reset()    -> clear the token (call after a
      failed submit: a token is single-use).
   4. window.TurnstileGate.isEnabled()-> false when no site key is
      configured, so the caller can skip the widget entirely and the form
      keeps working (no silent breakage if the key is removed).

   FAIL-OPEN, NOT FAIL-CLOSED, ON THE CLIENT
   If Cloudflare's script cannot load (offline, blocked by an extension,
   a strict CSP), the form must still submit. We surface a small inline
   note so the visitor knows, but we never trap them. The SERVER still
   enforces the token when a secret is configured, so spam protection is
   never silently lost — only the client-side challenge degrades.
   ========================================================================== */
(function () {
  'use strict';

  var SITE_KEY = '0x4AAAAAAGvhQQkPYMG4jK9q';   // public site key (safe to ship)
  var SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  var scriptPromise = null;
  var widgetId = null;
  var currentToken = '';
  var mountEl = null;

  function isEnabled() { return !!SITE_KEY; }

  function loadScript() {
    if (scriptPromise) return scriptPromise;
    scriptPromise = new Promise(function (resolve, reject) {
      if (window.turnstile && window.turnstile.render) { resolve(window.turnstile); return; }
      var s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.defer = true;
      s.onload = function () {
        // The API can be present but still initialising.
        if (window.turnstile && window.turnstile.render) resolve(window.turnstile);
        else {
          var tries = 0;
          var t = setInterval(function () {
            tries++;
            if (window.turnstile && window.turnstile.render) { clearInterval(t); resolve(window.turnstile); }
            else if (tries > 60) { clearInterval(t); reject(new Error('turnstile timeout')); }
          }, 50);
        }
      };
      s.onerror = function () { reject(new Error('turnstile script failed to load')); };
      document.head.appendChild(s);
    });
    return scriptPromise;
  }

  function mount(el) {
    mountEl = el;
    if (!isEnabled() || !el) return Promise.resolve(false);
    return loadScript().then(function (api) {
      if (widgetId !== null) {
        try { api.remove(widgetId); } catch (e) { /* already gone */ }
        widgetId = null;
      }
      currentToken = '';
      widgetId = api.render(el, {
        sitekey: SITE_KEY,
        theme: 'auto',
        size: 'normal',
        appearance: 'always',
        callback: function (token) { currentToken = token || ''; },
        'expired-callback': function () { currentToken = ''; },
        'error-callback': function () { currentToken = ''; }
      });
      return true;
    }).catch(function () {
      // Degraded: no widget. The form still submits.
      return false;
    });
  }

  function token() { return currentToken || ''; }

  function reset() {
    currentToken = '';
    if (widgetId !== null && window.turnstile && window.turnstile.reset) {
      try { window.turnstile.reset(widgetId); } catch (e) { /* noop */ }
    }
  }

  window.TurnstileGate = {
    siteKey: SITE_KEY,
    isEnabled: isEnabled,
    mount: mount,
    token: token,
    reset: reset,
    /* helper for the forms: returns the token to put in the payload */
    payloadValue: function () { return token(); }
  };
})();
