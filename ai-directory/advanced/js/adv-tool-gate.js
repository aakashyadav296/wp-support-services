/* Fail-closed gate for the standalone advanced tool pages.
   These three tools (GST invoice checker, Indian document validator, resume
   diff) shipped with NO gate at all: no gate.js, no #adv-gate, nothing — so
   anyone could use a paid tool for free. This mirrors the hub's guard: the tool
   stays hidden until AdvGate.mount() verifies a live token, and if the gate
   cannot start at all the tool is NOT revealed. */
(function () {
  function start() {
    var tool = document.querySelector('.adv-tool');
    if (!tool) return;
    tool.setAttribute('aria-hidden', 'true');
    tool.style.display = 'none';

    var gate = document.getElementById('adv-gate');
    if (!gate) {
      gate = document.createElement('div');
      gate.id = 'adv-gate';
      var main = document.querySelector('main') || document.body;
      main.insertBefore(gate, main.firstChild);
    }

    if (!window.AdvGate || typeof window.AdvGate.mount !== 'function') {
      gate.innerHTML = '<div style="margin:24px auto;max-width:640px;padding:16px;border-radius:12px;' +
        'border:1px solid #f59e0b;background:#fffbeb;color:#92400e;font-size:14px">' +
        'This page could not start its access check. Please reload, or use Teams chat.</div>';
      return;
    }

    window.AdvGate.mount(gate, function () {
      gate.style.display = 'none';
      gate.removeAttribute('aria-hidden');
      tool.removeAttribute('aria-hidden');
      tool.style.display = '';
      /* let the page's own script know it may now initialise */
      document.documentElement.setAttribute('data-adv-unlocked', '1');
      window.dispatchEvent(new Event('adv-unlocked'));
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else { start(); }
})();