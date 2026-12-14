/* ==========================================================================
   RelyStack Admin Console — secure, self-contained, no third-party deps.
   CSP: default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' <tunnel>;
   ========================================================================== */
(function () {
  'use strict';

  /* ── stale-cache self-heal ─────────────────────────────────────
     If this console HTML was cached from BEFORE the utility sheet was
     linked (GitHub Pages caches HTML ~10 min), the page renders raw.
     Detect the missing utility layer and force ONE busting reload. */
  (function () {
    var hasUtility = false;
    try {
      hasUtility = getComputedStyle(document.documentElement).fontFamily.indexOf('ui-sans-serif') >= 0;
    } catch (e) {}
    var reloaded = false;
    try { reloaded = sessionStorage.getItem('rs_utility_reload') === '1'; } catch (e) {}
    if (!hasUtility && !reloaded && document.readyState !== 'loading') {
      try { sessionStorage.setItem('rs_utility_reload', '1'); } catch (e) {}
      location.replace(location.pathname + location.search +
        (location.search.indexOf('?') < 0 ? '?cb=' : '&cb=') + Date.now());
    }
  })();

  /* ── config ───────────────────────────────────────────────── */
  var ADMIN_KEY = 'Spaze@321';

  /* ── DOM helpers ─────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function timeAgo(ts) {
    var d = (Date.now() - new Date(ts)) / 1000;
    if (d < 60) return 'just now';
    if (d < 3600) return Math.floor(d / 60) + 'm ago';
    if (d < 86400) return Math.floor(d / 3600) + 'h ago';
    return Math.floor(d / 86400) + 'd ago';
  }

  /* ── API base resolution (same pattern as ops-portal) ─────── */
  var API_P = null;
  function apiBase() {
    if (API_P) return API_P;
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ||
                location.port === '8088' || location.port === '8090';
    var seg = location.pathname.match(/^\/[^/]+\//);
    var prefix = seg ? seg[0].replace(/\/+$/, '') : '';
    if (local) {
      API_P = probeApiChain(prefix ? [prefix, ''] : ['']);
    } else {
      API_P = fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
          return probeApiChain(base ? [base, ''] : ['']);
        })
        .catch(function () { return probeApiChain(['']); });
    }
    return API_P;
  }
  function probeApiBase(base) {
    return fetch(base + '/api/leads', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (j && Array.isArray(j.leads)) return base + '/api/';
        return null;
      })
      .catch(function () { return null; });
  }
  function probeApiChain(cands) {
    var i = 0;
    function next() {
      if (i >= cands.length) return Promise.resolve('');
      return probeApiBase(cands[i++]).then(function (hit) {
        return hit !== null ? hit : next();
      });
    }
    return next();
  }

  /* ── passcode gate (courtesy; API auth is separate P0-3) ───── */
  /* bind the gate BEFORE revealing the console: when the session flag is
     already set, showConsole() removes #adm-gate and a later
     $('adm-gate-form').addEventListener would be a null-ReferenceError that
     kills the whole top-level scope (incl. window.admSwitchTab assignment). */
  var _gateForm = $('adm-gate-form');
  if (_gateForm) {
    _gateForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if ($('adm-key').value === ADMIN_KEY) {
        sessionStorage.setItem('tpm_admin_ok', '1');
        showConsole();
      } else {
        $('adm-gate-err').textContent = 'Wrong passcode.';
      }
    });
  }
  if (sessionStorage.getItem('tpm_admin_ok') === '1') { showConsole(); }
  function showConsole() {
    /* remove() is bulletproof: a class rule (.adm-gate{display:flex}) beats the
       UA's [hidden]{display:none}, so hidden=true left the gate visible forever */
    var g = $('adm-gate'); if (g) g.style.display = 'none';
    if (g && g.parentNode) g.parentNode.removeChild(g);
    $('adm').hidden = false;
    var m = $('adm'); if (m) m.style.display = 'block';
    boot();
  }

  /* ── data ────────────────────────────────────────────────── */
  var current = null;
  var timer = null;
  var LEAD_STATUSES = ['new', 'contacted', 'replied', 'qualified', 'dead'];

  function api(path, opts) {
    return apiBase().then(function (base) {
      return fetch(base + path, opts).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    });
  }

  /* ── boot ────────────────────────────────────────────────── */
  function boot() {
    $('adm-origin').textContent = 'origin: ' + location.host;
    refresh();
    if (timer) clearInterval(timer);
    timer = setInterval(refresh, 10000);
    $('adm-refresh').addEventListener('click', function () { reprobe(); });
    $('adm-reply-form').addEventListener('submit', sendReply);
    $('adm-lead-form').addEventListener('submit', captureLead);

    /* tab switching */
    document.querySelectorAll('.adm-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-tab');
        admSwitchTab(tab);
      });
    });
  }

  var apiOk = false;
  function refresh(manual) {
    if (manual || !apiOk) API_P = null;   // re-read api-base.json on manual refresh or after a failure
    api('stats').then(renderStats).catch(function () { flagOrigin(true); apiOk = false; });
    api('chats').then(function (d) { renderSessions(d.sessions || []); }).catch(function () { apiOk = false; });
    api('tickets').then(function (d) { renderTickets(d.tickets || []); }).catch(function () { apiOk = false; });
    api('leads').then(function (d) { renderLeads(d.leads || []); }).catch(leadsFallback);
  }
  function reprobe() { API_P = null; refresh(true); }

  function leadsFallback() {
    var tb = $('adm-leads');
    tb.innerHTML = '<tr><td colspan="5" class="adm-empty">Leads API pending — the API container is running its previous build (needs a restart to expose /api/leads).</td></tr>';
    $('st-leads').textContent = '—';
  }

  function flagOrigin(bad) {
    $('adm-banner').hidden = !bad;
    $('adm-live').className = 'adm-live' + (bad ? ' adm-dead' : '');
  }

  function renderStats(s) {
    flagOrigin(false);
    apiOk = true;
    $('st-tickets').textContent = s.tickets;
    $('st-open').textContent = (s.by_status || {}).open || 0;
    $('st-messages').textContent = s.messages;
    $('st-sessions').textContent = '—';
    $('st-leads').textContent = (s.leads == null) ? '—' : s.leads;
  }

  function renderSessions(sessions) {
    var box = $('adm-sessions');
    $('st-sessions').textContent = sessions.length;
    if (!sessions.length) { box.innerHTML = '<p class="adm-empty">No sessions yet.</p>'; return; }
    sessions.sort(function (a, b) {
      var ta = a.messages[a.messages.length - 1], tb = b.messages[b.messages.length - 1];
      return new Date(tb.ts) - new Date(ta.ts);
    });
    box.innerHTML = '';
    sessions.forEach(function (s) {
      var last = s.messages[s.messages.length - 1];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'adm-session' + (s.session === current ? ' active' : '');
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', s.session === current ? 'true' : 'false');
      var who = last.name || (last.from === 'agent' ? 'Support Agent' : 'Visitor');
      b.innerHTML = '<b>' + esc(s.session) + '</b>' +
        '<span class="adm-session-last">' + esc(who) + ': ' + esc(String(last.text).slice(0, 48)) + '</span>' +
        '<span class="adm-session-meta">' + s.messages.length + ' msgs · ' + timeAgo(last.ts) + '</span>';
      b.addEventListener('click', function () {
        current = s.session;
        renderThread(s);
        renderSessions(sessions);
        $('adm-reply-input').disabled = false;
        $('adm-reply-btn').disabled = false;
        $('adm-reply-input').focus();
      });
      box.appendChild(b);
    });
  }

  function renderThread(s) {
    var t = $('adm-thread');
    t.innerHTML = '';
    s.messages.forEach(function (m) {
      var mine = m.from === 'agent';
      var row = document.createElement('div');
      row.className = 'adm-msg' + (mine ? ' adm-msg-agent' : ' adm-msg-visitor');
      var who = m.name || (mine ? 'Support Agent' : 'Visitor');
      row.innerHTML = '<b>' + esc(who) + '</b>' +
        '<p>' + esc(m.text) + '</p>' +
        '<small>' + esc(new Date(m.ts).toLocaleString()) + '</small>';
      t.appendChild(row);
    });
    t.scrollTop = t.scrollHeight;
  }

  function sendReply(e) {
    e.preventDefault();
    if (!current) return;
    var input = $('adm-reply-input');
    var text = input.value.trim();
    if (!text) return;
    $('adm-reply-btn').disabled = true;
    api('chat/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session: current, message: text })
    }).then(function () {
      input.value = '';
      refresh();
    }).catch(function (err) {
      alert('Reply failed: ' + err.message);
    }).then(function () {
      $('adm-reply-btn').disabled = false;
    });
  }

  function renderTickets(tickets) {
    var tb = $('adm-tickets');
    if (!tickets.length) { tb.innerHTML = '<tr><td colspan="5" class="adm-empty">No tickets.</td></tr>'; return; }
    tickets.slice().reverse().forEach(function (t) {
      var tr = document.createElement('tr');
      var chat = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com&message=' +
        encodeURIComponent('Ticket ' + t.id + ' from ' + (t.email || 'unknown') + ': ' + (t.subject || ''));
      tr.innerHTML =
        '<td><a href="' + esc(chat) + '" target="_blank" rel="noopener">' + esc(t.id) + '</a></td>' +
        '<td>' + esc(t.name || '—') + '<small>' + esc(t.email || '') + '</small></td>' +
        '<td>' + esc(t.subject || '') + '</td>' +
        '<td><span class="adm-chip adm-chip-' + esc(t.status || 'open') + '">' + esc(t.status || 'open') + '</span></td>' +
        '<td>' + timeAgo(t.ts) + '</td>';
      tb.appendChild(tr);
    });
  }

  function renderLeads(leads) {
    var tb = $('adm-leads');
    if (!leads.length) { tb.innerHTML = '<tr><td colspan="5" class="adm-empty">No leads captured yet.</td></tr>'; return; }
    tb.innerHTML = '';
    leads.forEach(function (l) {
      var tr = document.createElement('tr');
      var chat = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com&message=' +
        encodeURIComponent('Lead ' + l.id + ': ' + (l.name || '') + ' <' + (l.email || '') + '> source=' + (l.source || '?'));
      var opts = LEAD_STATUSES.map(function (s) {
        return '<option value="' + s + '"' + (s === l.status ? ' selected' : '') + '>' + s + '</option>';
      }).join('');
      tr.innerHTML =
        '<td>' + esc(l.name || '—') + '</td>' +
        '<td><a href="' + esc(chat) + '" target="_blank" rel="noopener">' + esc(l.email) + '</a></td>' +
        '<td>' + esc(l.source || '—') + '</td>' +
        '<td><select class="adm-lead-status" data-id="' + esc(l.id) + '" aria-label="Lead status">' + opts + '</select></td>' +
        '<td>' + timeAgo(l.ts) + '</td>';
      tb.appendChild(tr);
    });
    tb.querySelectorAll('.adm-lead-status').forEach(function (sel) {
      sel.addEventListener('change', function () {
        api('leads/' + sel.dataset.id, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: sel.value })
        }).then(refresh).catch(function (e) { alert('Status update failed: ' + e.message); });
      });
    });
  }

  function captureLead(e) {
    e.preventDefault();
    var name = $('lead-name').value.trim();
    var email = $('lead-email').value.trim();
    var msg = $('adm-lead-msg');
    if (!name || !email) return;
    $('adm-lead-btn').disabled = true;
    api('leads', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name, email: email,
        source: $('lead-source').value,
        notes: $('lead-notes').value.trim(),
        site_url: $('lead-url').value.trim()
      })
    }).then(function (d) {
      msg.textContent = d.duplicate ? ('Already captured: ' + email) : ('Captured: ' + (d.lead && d.lead.id));
      msg.className = 'adm-lead-msg' + (d.duplicate ? ' dup' : ' ok');
      $('adm-lead-form').reset();
      refresh();
    }).catch(function (err) {
      msg.textContent = 'Failed: ' + err.message;
      msg.className = 'adm-lead-msg bad';
    }).then(function () { $('adm-lead-btn').disabled = false; });
  }

  /* ── CRM tab integration ─────────────────────────────────── */
  var _crmLoaded = false;
  function admLoadCrm(cb) {
    if (_crmLoaded) { if (cb) cb(); return; }
    _crmLoaded = true;
    var s = document.createElement('script');
    s.src = 'js/ops-portal.js?v=20261214h6';
    s.onload = function () { if (cb) cb(); };
    document.head.appendChild(s);
  }
  window.admSwitchTab = function (view, crmTab) {
    /* one-arg call from the click handler passed only the section id
       ('crm-tickets') — the active-class loop keyed off crmTab, which was
       undefined, so no tab ever highlighted. Derive the short key from view. */
    if (crmTab === undefined) crmTab = (view === 'support') ? '' : String(view).replace('crm-', '');
    var isCrm = view !== 'support';
    $('adm-view-support').hidden = isCrm;
    $('adm-view-crm').hidden = !isCrm;
    ['support', 'leads', 'tickets', 'paypal'].forEach(function (k) {
      var b = $('adm-tab-' + k);
      if (!b) return;
      var active = isCrm ? (k === crmTab) : (k === 'support');
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (isCrm) {
      admLoadCrm(function () {
        if (window.switchTab && crmTab) { window.switchTab(crmTab); }
        if (window.refreshAll) { window.refreshAll(); }
      });
    }
  };
  var _origShowConsole = showConsole;
  showConsole = function () {
    _origShowConsole();
    admLoadCrm();
  };

})();