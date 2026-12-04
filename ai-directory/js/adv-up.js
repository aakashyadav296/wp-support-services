/* Advanced-tools upsell popup for the free AI tools directory.
   Fires after engagement (25s or 60% scroll). Suppressed if the visitor is
   already unlocked or has dismissed it. External file so the page CSP (script-src 'self') allows it. */
(function () {
  'use strict';
  var KEY = 'relystack_adv_updismiss';
  try { if (localStorage.getItem(KEY) === '1') return; } catch (e) {}
  var backdrop = document.getElementById('adv-up-backdrop');
  if (!backdrop) return;
  var opened = false;
  function isUnlocked() {
    try { return !!localStorage.getItem('relystack_advanced_token'); } catch (e) { return false; }
  }
  function open() {
    if (opened || isUnlocked()) return;
    opened = true;
    backdrop.classList.add('open');
    var x = document.getElementById('adv-up-x');
    if (x) x.addEventListener('click', function () {
      backdrop.classList.remove('open');
      try { localStorage.setItem(KEY, '1'); } catch (e) {}
    });
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) {
        backdrop.classList.remove('open');
        try { localStorage.setItem(KEY, '1'); } catch (e2) {}
      }
    });
  }
  var fired = false;
  function maybe() {
    if (fired) return;
    fired = true;
    var start = Date.now();
    var iv = setInterval(function () {
      var elapsed = Date.now() - start;
      var scrolled = (window.scrollY || document.documentElement.scrollTop || 0);
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (elapsed > 25000 || (max > 0 && scrolled > max * 0.55)) {
        clearInterval(iv);
        open();
      }
    }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', maybe);
  else maybe();
})();
