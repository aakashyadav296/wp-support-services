/* RelyStack Advanced Tools hub — registry, generic form renderer, results renderer.
   Each tool: {id, name, cat, desc, badge, fields:[{id,label,type,placeholder,options}],
               run(values)->{ok, summary, msgs:[{level,text}]}} or {render(container)}. */
(function () {
  'use strict';

  var TOOLS = (window.ADV_TOOLS || []);
  var CATS = ['Documents & IDs', 'Invoice Compliance', 'Career', 'WordPress & Infra', 'Marketing'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&', '<': '<', '>': '>', '"': '"', "'": '\''}[c];
    });
  }

  function byId(id) { return TOOLS.filter(function (t) { return t.id === id; })[0]; }

  /* ---------------- sidebar ---------------- */
  function renderSidebar(activeId) {
    var host = document.getElementById('adv-tool-nav');
    if (!host) return;
    var html = '';
    CATS.forEach(function (cat) {
      var items = TOOLS.filter(function (t) { return t.cat === cat; });
      if (!items.length) return;
      html += '<div class="tn-group"><h4>' + esc(cat) + ' <span class="tn-count">' + items.length + '</span></h4>';
      items.forEach(function (t) {
        var cls = 'tn-item' + (t.id === activeId ? ' active' : '');
        html += '<a class="' + cls + '" href="#" data-tool="' + esc(t.id) + '">' + esc(t.name) +
          (t.badge ? ' <span class="tn-badge">' + esc(t.badge) + '</span>' : '') + '</a>';
      });
      html += '</div>';
    });
    host.innerHTML = html;
    host.querySelectorAll('[data-tool]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        show(a.getAttribute('data-tool'), true);
      });
    });
  }

  /* ---------------- search ---------------- */
  function renderSearch() {
    var box = document.getElementById('adv-tool-search');
    if (!box) return;
    box.addEventListener('input', function () {
      var q = box.value.trim().toLowerCase();
      document.querySelectorAll('.tn-item').forEach(function (a) {
        var name = (a.textContent || '').toLowerCase();
        a.style.display = !q || name.indexOf(q) >= 0 ? '' : 'none';
      });
    });
  }

  /* ---------------- tool renderers ---------------- */
  function renderTool(t) {
    var area = document.getElementById('adv-tool-area');
    if (!area) return;
    if (typeof t.render === 'function') {
      area.innerHTML = '<div class="tt" id="tt-' + esc(t.id) + '"></div>';
      t.render(document.getElementById('tt-' + t.id));
    } else {
      var html = '<div class="tt">' +
        '<div class="tt-head"><h2>' + esc(t.name) + '</h2>' +
        (t.badge ? '<span class="tt-badge">' + esc(t.badge) + '</span>' : '') + '</div>' +
        '<p class="tt-desc">' + esc(t.desc) + '</p>' +
        '<div class="tt-form">';
      (t.fields || []).forEach(function (f) {
        html += '<label class="tt-field">' + esc(f.label) +
          (f.required === false ? ' <span class="tt-opt">optional</span>' : '') +
          '<span class="tt-input">';
        if (f.type === 'select') {
          html += '<select data-f="' + esc(f.id) + '">' +
            (f.options || []).map(function (o) { return '<option' + (o === f.def ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
        } else if (f.type === 'textarea') {
          html += '<textarea data-f="' + esc(f.id) + '" rows="' + (f.rows || 4) + '" placeholder="' + esc(f.placeholder || '') + '"></textarea>';
        } else {
          html += '<input data-f="' + esc(f.id) + '" type="' + (f.type || 'text') + '" placeholder="' + esc(f.placeholder || '') + '" autocomplete="off">';
        }
        html += '</span></label>';
      });
      html += '</div>' +
        '<button class="tt-run" id="tt-run" type="button">Run check</button>' +
        '<div class="tt-result" id="tt-result" aria-live="polite"></div>' +
        (t.note ? '<p class="tt-note">' + esc(t.note) + '</p>' : '') +
        '</div>';
      area.innerHTML = html;
      var btn = document.getElementById('tt-run');
      btn.addEventListener('click', function () {
        var values = {};
        area.querySelectorAll('[data-f]').forEach(function (el) { values[el.getAttribute('data-f')] = el.value; });
        btn.disabled = true; btn.textContent = 'Running…';
        try {
          var r = t.run(values) || { ok: false, summary: 'No result', msgs: [] };
          renderResult(r, t);
        } catch (err) {
          renderResult({ ok: false, summary: 'Tool error: ' + (err && err.message ? err.message : String(err)), msgs: [] }, t);
        }
        btn.disabled = false; btn.textContent = 'Run check';
      });
    }
  }

  function renderResult(r, t) {
    var box = document.getElementById('tt-result');
    if (!box) return;
    var html = '';
    if (r.summary) {
      html += '<div class="tr-summary ' + (r.ok ? 'ok' : 'bad') + '">' + (r.ok ? '✓ ' : '⚠ ') + esc(r.summary) + '</div>';
    }
    (r.msgs || []).forEach(function (m) {
      html += '<div class="tr-msg ' + esc(m.level) + '">' +
        '<span class="tr-mark">' + (m.level === 'pass' ? '✓' : m.level === 'fail' ? '✗' : m.level === 'warn' ? '⚠' : 'ℹ') + '</span>' +
        '<span>' + esc(m.text) + '</span></div>';
    });
    box.innerHTML = html;
  }

  /* ---------------- router ---------------- */
  function show(id, pushState) {
    var t = byId(id) || TOOLS[0];
    if (!t) return;
    if (pushState) {
      try { history.pushState({ tool: t.id }, '', 'hub.html?tool=' + encodeURIComponent(t.id)); } catch (e) {}
    }
    renderSidebar(t.id);
    renderTool(t);
    var title = document.getElementById('adv-tool-title');
    if (title) title.textContent = t.name;
  }

  window.AdvHub = {
    TOOLS: TOOLS,
    show: show,
    boot: function () {
      renderSidebar();
      renderSearch();
      var start = new URLSearchParams(location.search).get('tool');
      show(start || (TOOLS[0] && TOOLS[0].id), false);
      window.addEventListener('popstate', function () {
        var p = new URLSearchParams(location.search).get('tool');
        if (p) show(p, false);
      });
    }
  };

  /* FAIL CLOSED. This page is paywalled: AdvHub.boot() is the one call that
     reveals the paid validators, so it may only ever be invoked by hub-gate-boot.js
     AFTER AdvGate.mount() has verified a live token. An earlier bug let this file
     boot unconditionally (and the CSP blocked the bootstrap that was supposed to
     guard it), which gave every visitor all 11 paid tools for free. */
  window.AdvHub.boot = (function (orig) {
    var unlocked = false;
    window.AdvHub.armUnlock = function () { unlocked = true; };
    return function () {
      if (!unlocked) {
        if (window.console && console.warn) {
          console.warn('AdvHub.boot() blocked: gate has not verified a token.');
        }
        return;
      }
      return orig.apply(this, arguments);
    };
  })(window.AdvHub.boot);

  if (window.AdvGate && typeof window.AdvGate.autoStart === 'function') {
    window.AdvGate.autoStart();
  }
})();