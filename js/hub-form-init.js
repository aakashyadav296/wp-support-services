/* hub-form-init.js — initializes the multi-step form markup on the Advanced Hub page.
   Loaded as external script (CSP-allowed). Polls for #m2f then attaches handlers. */
(function () {
  'use strict';

  function initM2F() {
    var host = document.getElementById('m2f');
    if (!host) return false;
    if (host.dataset.m2fInit) return true;
    host.dataset.m2fInit = '1';

    var form = host.querySelector('form');
    var panes = Array.prototype.slice.call(host.querySelectorAll('.m2f-pane'));
    var dots = Array.prototype.slice.call(host.querySelectorAll('.m2f-dot'));
    var err = host.querySelector('.m2f-error');

    /* Mount the Cloudflare Turnstile widget in the submit step. */
    function mountCaptcha() {
      var box = host.querySelector('[data-m2f-turnstile]');
      if (!box) {
        box = document.createElement('div');
        box.className = 'm2f-turnstile';
        box.setAttribute('data-m2f-turnstile', '1');
        var pane = host.querySelector('.m2f-pane[data-step="2"]');
        if (pane) pane.appendChild(box);
        else return;
      }
      if (window.TurnstileGate && window.TurnstileGate.isEnabled()) {
        window.TurnstileGate.mount(box);
      } else {
        var tags = document.querySelectorAll('script[src*="hub-form-init.js"]');
        var base = (tags && tags.length) ? tags[0].src.replace(/\/js\/hub-form-init\.js.*$/, '') : '';
        if (!base) return;
        var sc = document.createElement('script');
        sc.src = base + '/js/turnstile-gate.js';
        sc.async = true;
        sc.onload = function () {
          if (window.TurnstileGate && window.TurnstileGate.isEnabled()) window.TurnstileGate.mount(box);
        };
        document.head.appendChild(sc);
      }
    }

    function show(n) {
      panes.forEach(function (p, i) { p.style.display = (i === n - 1) ? 'block' : 'none'; });
      dots.forEach(function (d, i) { d.style.background = (i < n) ? '#0D9488' : '#e2e8f0'; });
      if (n === 2) mountCaptcha();
    }

    function validate(n) {
      err.hidden = true;
      var pane = panes[n - 1];
      var bad = pane.querySelector('[required]');
      if (bad) {
        if (!bad.value || (bad.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bad.value))) {
          err.textContent = 'Please complete this field (' + (bad.tagName === 'SELECT' ? 'choose an option' : 'enter a value') + ').';
          err.hidden = false; bad.focus(); return false;
        }
      }
      return true;
    }

    var nextBtn = host.querySelector('[data-next]');
    if (nextBtn) nextBtn.addEventListener('click', function () { if (validate(1)) show(2); });

    var backBtn = host.querySelector('[data-back]');
    if (backBtn) backBtn.addEventListener('click', function () { show(1); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(2)) return;
      var btn = form.querySelector('[type="submit"]');
      btn.disabled = true; btn.textContent = 'Sending…';
      var phoneEl = host.querySelector('#m2f-phone');
      var payload = {
        name: host.querySelector('#m2f-name').value.trim(),
        email: host.querySelector('#m2f-email').value.trim(),
        phone: phoneEl ? phoneEl.value.trim() : '',
        subject: host.querySelector('#m2f-need').value,
        source: 'm2f',
        notes: host.querySelector('#m2f-need').value + (host.querySelector('#m2f-pref').value ? ' | contact: ' + host.querySelector('#m2f-pref').value : '') + (phoneEl && phoneEl.value.trim() ? ' | phone: ' + phoneEl.value.trim() : ''),
        site_url: location.href,
        /* Cloudflare Turnstile token (empty when the widget did not load). */
        captchaToken: (window.TurnstileGate && window.TurnstileGate.isEnabled())
          ? window.TurnstileGate.token() : ''
      };
      function done(base) {
        return fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
          .then(function (r) { return r.json().catch(function () { return {}; }); })
          .catch(function () { return {}; });
      }
      var seg = location.pathname.match(/^\/[^/]+\//);
      fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
          return done(base ? base + '/api/leads' : 'api/leads');
        })
        .catch(function () { return done('api/leads'); })
        .then(function (res) {
          if (res && (res.ok === false || res.error)) {
            btn.disabled = false; btn.textContent = 'Send my request';
            err.textContent = (res && res.error) || 'Could not send. Please email directly or try again.';
            err.hidden = false; return;
          }
          show(3);
        });
    });
    return true;
  }

  // Poll for the form element (it's in the HTML, but defer may load after)
  function poll() {
    if (initM2F()) return;
    setTimeout(poll, 150);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', poll);
  } else {
    poll();
  }
})();