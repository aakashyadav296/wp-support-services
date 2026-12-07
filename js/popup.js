(function () {
  'use strict';
  var s = document.currentScript;
  var BASE = s ? s.src.replace(/\/js\/popup\.js.*$/, '') : '';
  function L(p) { return p ? (BASE + '/' + p) : '#'; }

  /* Never on the destination page itself, never twice inside the cooldown. */
  var KEY = 'wps-sitecheck-popup-v1';
  var COOLDOWN_DAYS = 7;
  var DELAY_MS = 30000;           /* first-impression trigger: 30 seconds on page */
  var SCROLL_TRIGGER = 0.55;      /* or 55% scroll, whichever comes first */
  var here = (location.pathname.split('/').pop() || 'index.html');
  if (here === 'site-check.html') return;
  try {
    var seen = localStorage.getItem(KEY);
    if (seen && (Date.now() - Number(seen)) < COOLDOWN_DAYS * 864e5) return;
  } catch (e) { /* private mode: show once per load */ }

  var shown = false;
  function dismiss() {
    var el = document.getElementById('wps-popup');
    if (el) { el.classList.remove('open'); }
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  }
  function show() {
    if (shown) return;
    shown = true;
    var back = document.createElement('div');
    back.id = 'wps-popup-backdrop';
    back.className = 'wps-pop-backdrop';
    var card = document.createElement('div');
    card.id = 'wps-popup';
    card.className = 'wps-pop-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'wps-pop-t');
    card.innerHTML =
      '<button type="button" class="wps-pop-x" aria-label="Close">&times;</button>' +
      '<div class="wps-pop-kicker">Free tool &middot; 30 seconds &middot; no signup</div>' +
      '<h2 id="wps-pop-t">Is your site AI-ready?</h2>' +
      '<p>Search engines and AI crawlers read your site through five signals: robots.txt, llms.txt, title and meta quality, sitemap.xml, and HTTPS. One stray <code>Disallow</code> can remove you from AI search entirely. Paste a URL and see all five in one run.</p>' +
      '<div class="wps-pop-cta">' +
      '  <a class="wps-pop-btn" href="' + L('site-check.html') + '">Run the free site check &rarr;</a>' +
      '  <button type="button" class="wps-pop-skip">No thanks</button>' +
      '</div>' +
      '<div class="wps-pop-note">Nothing is stored. Same checks we run on paid engagements, minus the deep audit.</div>';
    document.body.appendChild(back);
    document.body.appendChild(card);
    requestAnimationFrame(function () { card.classList.add('open'); });
    card.querySelector('.wps-pop-x').addEventListener('click', dismiss);
    card.querySelector('.wps-pop-skip').addEventListener('click', dismiss);
    back.addEventListener('click', dismiss);
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { dismiss(); document.removeEventListener('keydown', esc); }
    });
    /* conversion hook */
    card.querySelector('.wps-pop-btn').addEventListener('click', function () {
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    });
  }

  var fired = false;
  function trigger() {
    if (fired) return;
    fired = true;
    window.removeEventListener('scroll', onScroll);
    setTimeout(show, 200);
  }
  function onScroll() {
    var h = document.documentElement;
    var max = (h.scrollHeight - h.clientHeight) || 1;
    if ((window.scrollY || h.scrollTop) / max >= SCROLL_TRIGGER) trigger();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  setTimeout(trigger, DELAY_MS);
})();