/* RelyStack Advanced Tools — reusable subscription gate.
   Same contract as advanced-tools.js: read token from URL/localStorage, verify against the
   live API, render the locked state (paywall + PayPal + manual unlock) or enable the tools.
   Usage: <div id="adv-gate"></div> then AdvGate.mount(container, onUnlocked). */
(function () {
  'use strict';

  var TOKEN_KEY = 'relystack_advanced_token';

  function apiBase() {
    /* Resolve from the SITE ROOT, never from this script's directory. The gate
       sits two levels deep (ai-directory/advanced/), so a script-relative base
       requested /ai-directory/advanced/api-base.json, got a 404 page from the
       static host, failed to parse it, and fell back to a relative /api that
       404s on every verification — the public hub could never unlock, even with
       a paid token. Candidates: first path segment (GitHub Pages /wp-support-services/,
       Docker /wp-support/), then two levels above the script, then the script dir. */
    var seg = location.pathname.split('/').filter(Boolean);
    var root = seg.length ? '/' + seg[0] + '/' : '/';
    var s = document.currentScript;
    if (!s) {
      var a = document.getElementsByTagName('script');
      for (var i = a.length - 1; i >= 0; i--) { if (/gate\.js/.test(a[i].src)) { s = a[i]; break; } }
    }
    var scriptDir = s ? s.src.replace(/\/js\/gate\.js.*$/, '') : '';
    var candidates = [root, scriptDir + '/../../', scriptDir + '/'];
    function tryAt(i) {
      if (i >= candidates.length) return Promise.resolve(root + 'api');
      return fetch(candidates[i] + 'api-base.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return j && j.api_base ? String(j.api_base).replace(/\/+$/, '') + '/api' : null; })
        .then(function (base) { return base || tryAt(i + 1); })
        .catch(function () { return tryAt(i + 1); });
    }
    return tryAt(0);
  }

  function getToken() {
    var p = new URLSearchParams(location.search);
    var t = p.get('token');
    if (t) return t;
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }
  function setToken(t) { try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {} }

  function verify(token) {
    return apiBase().then(function (base) {
      return fetch(base + '/subscription/' + encodeURIComponent(token))
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j && j.active, body: j }; }); });
    });
  }

  /* Locked view: PayPal button + manual token unlock */
  function renderLocked(container) {
    container.innerHTML =
      '<div class="gate-locked">' +
        '<div class="gate-ico">🔒</div>' +
        '<h2>Advanced tools unlock for $1.99 / year</h2>' +
        '<p>Validators, compliance checkers and generators for India, GCC, DACH, LATAM, SEA and the US — verified checksums where a public spec exists, format checks where it does not. $1.99 per year, billed once a year; the key expires 12 months after payment and renews only when you pay again.</p>' +
        '<div id="gate-paypal"></div>' +
        '<p class="gate-note">Secure PayPal checkout · 30-day money-back guarantee</p>' +
        '<form id="gate-token-form" class="gate-token-form">' +
          '<label>Email used at purchase<input id="gate-token-email" type="email" placeholder="you@example.com"></label>' +
          '<label>Token from your confirmation<input id="gate-token-value" type="text" placeholder="ADV-…" autocomplete="off"></label>' +
          '<button type="submit" class="gate-submit">Verify & unlock</button>' +
        '</form>' +
        '<p class="gate-note">Lost the token? Message us on <a href="https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com" target="_blank" rel="noopener">Teams</a> and we re-issue it.</p>' +
      '</div>';
    mountPayPal(document.getElementById('gate-paypal'));
    document.getElementById('gate-token-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = document.getElementById('gate-token-value').value.trim();
      var em = document.getElementById('gate-token-email').value.trim();
      if (!t) return;
      verify(t).then(function (r) {
        if (r.ok) { setToken(t); location.reload(); }
        else {
          var f = document.getElementById('gate-token-form');
          var note = f.querySelector('.gate-err') || (function () {
            var n = document.createElement('p'); n.className = 'gate-err'; f.appendChild(n); return n;
          })();
          note.textContent = 'Token not recognised for that email. Check both fields, or buy access above.';
        }
      });
    });
  }

  function mountPayPal(mount) {
    if (!mount) return;
    mount.innerHTML = '';
    if (window.TPMPayPal && typeof window.TPMPayPal.mount === 'function' && window.TPMPayPal.TIERS && window.TPMPayPal.TIERS.advanced_199) {
      var btn = document.createElement('div');
      btn.setAttribute('data-tier', 'advanced_2yr');
      window.TPMPayPal.mount(btn);
    } else {
      setTimeout(function () { mountPayPal(mount); }, 300);
    }
  }

  window.AdvGate = {
    tokenKey: TOKEN_KEY,
    getToken: getToken,
    verify: verify,
    /* mount: verify token -> onUnlocked() or renderLocked(). Always fails closed.
       Priority: 1) localStorage token, 2) URL token (?token=...), 3) locked. */
    mount: function (container, onUnlocked) {
      var token = getToken();
      console.log('[AdvGate] mount: localStorage token:', token);
      if (token) {
        verify(token).then(function (r) {
          if (r.ok) { onUnlocked(token); }
          else { renderLocked(container); }
        }).catch(function () { renderLocked(container); });
        return;
      }
      /* URL token fallback: PayPal redirects with ?token=...; don't force manual re-entry. */
      var urlToken = new URLSearchParams(location.search).get('token');
      if (urlToken) {
        verify(urlToken).then(function (r) {
          if (r.ok) { console.log('[AdvGate] URL token ok, persisting:', urlToken); setToken(urlToken); console.log('[AdvGate] localStorage after set:', localStorage.getItem('relystack_advanced_token')); onUnlocked(urlToken); }
          else { renderLocked(container); }
        }).catch(function () { renderLocked(container); });
        return;
      }
      renderLocked(container);
    }
  };})();