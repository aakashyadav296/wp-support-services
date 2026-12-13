/* ai-scroll.js — scroll effect for AI-tools imagery:
   as the page scrolls down, the element drifts right + up and shrinks to 70% (30% decrease).
   Progressive enhancement: no attribute = no effect. Pure transform, layout-safe. */
(function () {
  if (window.__aiScrollReady) return;
  window.__aiScrollReady = true;

  var els = [];
  var ticking = false;

  function collect() {
    els = Array.prototype.slice.call(document.querySelectorAll('[data-ai-scroll]'));
  }

  function apply() {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var r = el.getBoundingClientRect();
      // progress: 0 when element top hits viewport bottom, 1 when it hits viewport top
      var total = r.height + vh;
      var passed = vh - r.top;
      var p = total > 0 ? Math.min(1, Math.max(0, passed / total)) : 0;
      // eased progress
      var e = p * p * (3 - 2 * p);
      var dist = el.getAttribute('data-ai-scroll') || '40%';
      // parse distance like "40%" or "80"
      var pct = parseFloat(dist) / 100;
      var moveRight = pct * window.innerWidth * 0.35;   // drift right
      var moveUp = pct * r.height * 0.9;                  // drift up
      var scale = 1 - pct * 0.30;                         // decrease size by 30%
      el.style.transform = 'translate(' + moveRight.toFixed(1) + 'px,' + (-moveUp).toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
      el.style.willChange = 'transform';
    }
    ticking = false;
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(apply);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    collect();
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { collect(); apply(); });
    // re-collect if content is injected later (SPA-ish / lazy)
    if (window.MutationObserver) {
      new MutationObserver(function (m) {
        var need = false;
        for (var i = 0; i < m.length; i++) {
          if (m[i].addedNodes && m[i].addedNodes.length) { need = true; break; }
        }
        if (need) { collect(); apply(); }
      }).observe(document.body, { childList: true, subtree: true });
    }
  });
})();
