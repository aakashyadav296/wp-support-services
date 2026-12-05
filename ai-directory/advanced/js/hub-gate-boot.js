/* Externalised hub gate bootstrap.
   It used to be an inline <script>; hub.html carries a CSP with
   script-src 'self', so the browser refused to run it. The #adv-gate element
   was therefore never created, AdvGate.mount() was never called, and the
   paywall silently did not exist — every visitor got all the paid validators
   for free. Living in its own file makes it CSP-legal. */
(function () {
  function boot() {
    var gate = document.getElementById('adv-gate');
    if (!gate) {
      /* create it, exactly as the old inline script did */
      gate = document.createElement('div');
      gate.id = 'adv-gate';
      var main = document.querySelector('main') || document.body;
      main.insertBefore(gate, main.firstChild);
    }
    if (!window.AdvGate || typeof window.AdvGate.mount !== 'function') {
      /* gate module missing: fail CLOSED — never expose paid tools */
      gate.innerHTML = '<div style="margin:24px auto;max-width:640px;padding:16px;border-radius:12px;' +
        'border:1px solid #f59e0b;background:#fffbeb;color:#92400e;font-size:14px">' +
        'This page could not start its access check. Please reload, or use Teams chat.</div>';
      return;
    }
    window.AdvGate.mount(gate, function () {
      gate.style.display = 'none';
      /* the ONLY code path that may reveal paid tools */
      if (window.AdvHub && typeof window.AdvHub.armUnlock === 'function') {
        window.AdvHub.armUnlock();
      }
      window.AdvHub.boot();
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();
