/* Advanced AI Tools — subscription gate + tool renderer.
   A $2/year PayPal payment records a server-side unlock token; the page
   verifies it against the live API before showing advanced tools. */
(function () {
  'use strict';

  var TOKEN_KEY = 'relystack_advanced_token';
  var grid = document.getElementById('adv-grid');
  var statusBar = document.getElementById('adv-status-bar');
  var paywall = document.getElementById('paywall');
  var paypalMount = document.getElementById('adv-paypal-mount');
  var paywallNote = document.getElementById('adv-paywall-note');

  function api(path, opts) {
    var BASE = (function () {
      var s = document.currentScript;
      if (!s) {
        var a = document.getElementsByTagName('script');
        for (var i = a.length - 1; i >= 0; i--) { if (/advanced-tools\.js/.test(a[i].src)) { s = a[i]; break; } }
      }
      return s ? s.src.replace(/\/js\/advanced-tools\.js.*$/, '') : '';
    })();
    return fetch(BASE + 'api-base.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { return (j && j.api_base ? j.api_base : BASE) + '/api' + path; })
      .catch(function () { return BASE + '/api' + path; })
      .then(function (url) {
        return fetch(url, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}))
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); });
      });
  }

  function setStatus(html) {
    if (statusBar) statusBar.innerHTML = html;
  }

  function showPaywall(reason) {
    if (paywall) paywall.classList.remove('hidden');
    if (paywallNote && reason) paywallNote.textContent = reason;
    if (grid) grid.innerHTML = '<div class="adv-empty">Your advanced tools unlock after purchase. The free directory keeps working without it.</div>';
    setStatus('<span class="adv-badge locked">🔒 Locked</span><span class="adv-status-note">Advanced tools are $2 / year — the key expires after 12 months.</span>');
    mountPaypal();
  }

  function mountPaypal() {
    if (!paypalMount) return;
    paypalMount.innerHTML = '';
    var holder = document.createElement('div');
    paypalMount.appendChild(holder);
    if (window.TPMPayPal && typeof window.TPMPayPal.mount === 'function' && window.TPMPayPal.TIERS && window.TPMPayPal.TIERS.advanced_199) {
      var btn = document.createElement('div');
      btn.setAttribute('data-tier', 'advanced_2yr');
      window.TPMPayPal.mount(btn);
    } else {
      setTimeout(mountPaypal, 300);
    }
  }

  function unlockWithToken(token, email) {
    api('/subscription/' + encodeURIComponent(token))
      .then(function (r) {
        if (r.ok && r.body && r.body.active) {
          try { localStorage.setItem(TOKEN_KEY, token); } catch (e) {}
          setStatus('<span class="adv-badge unlocked">✓ Unlocked</span><span class="adv-status-note">Access confirmed for ' + (email || 'this account') + '.</span>');
          if (paywall) paywall.classList.add('hidden');
          renderTools(r.body);
        } else {
          setStatus('<span class="adv-badge locked">🔒 Token not recognised</span>');
          setStatus('<span class="adv-badge locked">🔒 Token not recognised</span><span class="adv-status-note">Check the email + token from your purchase confirmation.</span>');
        }
      })
      .catch(function () {
        setStatus('<span class="adv-badge locked">🔒 Could not verify</span>');
      });
  }

  function renderTools(sub) {
    setStatus('<span class="adv-badge unlocked">✓ Advanced tools unlocked</span><span class="adv-status-note">12 months of access, renewed when you pay again · your token is saved on this device.</span>');
    if (paywall) paywall.classList.add('hidden');
    if (!window.ADVANCED_TOOLS || !window.ADVANCED_TOOLS.length) {
      grid.innerHTML = '<div class="adv-empty">The advanced tools are being loaded…</div>';
      return;
    }
    var html = window.ADVANCED_TOOLS.map(function (t, i) {
      var desc = esc(t.description || '');
      var cat = esc(t.category || 'Advanced');
      var btn = t.action
        ? '<a class="adv-cta" href="' + esc(t.url || '#') + '">Open tool →</a>'
        : '<span class="adv-cta adv-cta-soon">Build in progress</span>';
      return '<article class="adv-card" style="--i:' + i + '">' +
        '<div class="adv-card-top"><span class="adv-cat">' + cat + '</span>' +
        (t.tag ? '<span class="adv-tag">' + esc(t.tag) + '</span>' : '') + '</div>' +
        '<h3>' + esc(t.name) + '</h3>' +
        '<p>' + desc + '</p>' +
        btn + '</article>';
    }).join('');
    grid.innerHTML = html;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---- boot ---- */
  var params = new URLSearchParams(location.search);
  var token = params.get('token') || '';
  var email = params.get('email') || '';
  if (!token) {
    try { token = localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { token = ''; }
  }
  if (token) {
    if (!email) {
      // try to recover email from a stored purchase (optional)
      try { email = localStorage.getItem('relystack_advanced_email') || ''; } catch (e) {}
    }
    unlockWithToken(token, email);
    if (email) {
      // keep token across sessions
      try { localStorage.setItem('relystack_advanced_email', email); } catch (e) {}
    }
  } else {
    showPaywall('Purchase with PayPal to unlock the advanced tools — $2 per year.');
  }

  /* ---- manual unlock link ---- */
  var ul = document.getElementById('adv-unlock-link');
  if (ul) {
    ul.addEventListener('click', function (ev) {
      ev.preventDefault();
      if (paywall) {
        paywall.innerHTML =
          '<div class="paywall" style="text-align:left">' +
          '<div class="paywall-ico">🔑</div><h2>Unlock with your token</h2>' +
          '<p>Enter the token from your purchase confirmation email. If you do not have it, buy access below.</p>' +
          '<form id="adv-token-form" class="adv-token-form">' +
          '<label>Email used at purchase<input id="adv-token-email" type="email" placeholder="you@example.com" required></label>' +
          '<label>Token<input id="adv-token-value" type="text" placeholder="ADV-…" required autocomplete="off"></label>' +
          '<button type="submit" class="adv-submit">Verify &amp; unlock</button></form>' +
          '<p class="paywall-note">Lost the token? Contact us on Teams and we will re-issue it.</p>' +
          '</div>';
        var f = document.getElementById('adv-token-form');
        if (f) f.addEventListener('submit', function (e) {
          e.preventDefault();
          unlockWithToken(document.getElementById('adv-token-value').value.trim(), document.getElementById('adv-token-email').value.trim());
        });
      }
    });
  }
})();