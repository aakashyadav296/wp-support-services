/* ==========================================================================
   RelyStack Ops Console — secure, self-contained, no third-party deps.
   CSP: default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' <tunnel>;
   Version: 20261212a — analytics KPI fix (apiBase callback + retry)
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

  /* ── passcode gate (shared with admin.html) ────────────────── */
  /* bind the gate ALWAYS: with a pre-set admin session flag (shared
     tpm_admin_ok), the old `if (!gateOk()) renderGate()` skipped binding and
     left the covering gate INERT — typing the right passcode did nothing. */
  var OPS_KEY = 'Spaze@321';
  var GATE_FLAG = 'tpm_admin_ok';
  function gateOk() { try { return sessionStorage.getItem(GATE_FLAG) === '1'; } catch (e) { return false; } }
  function renderGate() {
    var form = $('ops-gate-form');
    var input = $('ops-key');
    var err = $('ops-gate-err');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (input && input.value === OPS_KEY) {
        try { sessionStorage.setItem(GATE_FLAG, '1'); } catch (ex) {}
        var g = $('ops-gate');
        if (g) g.remove();
      } else if (err) {
        err.textContent = 'Wrong passcode.';
        if (input) input.value = '';
      }
    });
    if (input) input.focus();
  }
  if ($('ops-gate-form')) { renderGate(); }
  /* session already authorised (admin login in this browser): the ops gate
     still sits fixed over the page in the markup — remove it on boot */
  if (gateOk()) {
    var _g = $('ops-gate');
    if (_g) { _g.style.display = 'none'; if (_g.parentNode) _g.parentNode.removeChild(_g); }
  }

  /* ── API base resolution ─────────────────────────────────── */
  var API_CACHE = null;
  var API_WAITERS = [];
  function apiBase(cb) {
    if (API_CACHE !== null) { cb(API_CACHE); return; }
    API_WAITERS.push(cb);
    if (API_WAITERS.length > 1) { return; }
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ||
                location.port === '8088' || location.port === '8090';
    var seg = location.pathname.match(/^\/[^/]+\//);
    var prefix = seg ? seg[0].replace(/\/+$/, '') : '';
    /* settle ONLY on a probed base. A failed probe leaves API_CACHE null so the
       next call re-runs the chain — caching '' sent every later fetch to the
       Pages origin (/api/... 404) and the console silently read empty forever. */
    function settle(base, ok) {
      if (ok) API_CACHE = base;
      var w = API_WAITERS.slice(); API_WAITERS = [];
      for (var i = 0; i < w.length; i++) { w[i](base); }
    }
    if (local) {
      probeChain(prefix ? [prefix, ''] : [''], settle);
      return;
    }
    fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
        if (!base) { settle('', false); return; }
        probeChain([base, ''], settle);
      })
      .catch(function () { settle('', false); });
  }
  /* probe with a hard 8s timeout and NO throwing: quick-tunnel edge flakiness
     can make this request hang ~60s; a hang must fail the candidate, not wedge
     the resolver (an uncaught rejection here left every KPI/panel empty). */
  function probeBase(base, cb) {
    var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = ac ? setTimeout(function () { ac.abort(); }, 8000) : null;
    fetch(base + '/api/leads', { cache: 'no-store', signal: ac ? ac.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { cb(j && Array.isArray(j.leads) ? base : null); })
      .catch(function () { cb(null); })
      .finally(function () { if (t) clearTimeout(t); });
  }
  function probeChain(cands, cb) {
    var i = 0;
    (function next() {
      if (i >= cands.length) { cb(''); return; }
      var b = cands[i++];
      probeBase(b, function (hit) { if (hit !== null) { cb(hit, true); return; } next(); });
    })();
  }

  var API = '';
  function api(path, opts) {
    return fetch(API + path, Object.assign({
      headers: { 'Content-Type': 'application/json' }
    }, opts || {})).then(function (r) {
      return r.json().then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
    });
  }

  /* ── state ────────────────────────────────────────────────── */
  var LS_LEADS = 'ops_leads_cache_v1';
  var LS_TICKETS = 'ops_tickets_cache_v1';
  var LS_SETTINGS = 'ops_paypal_settings_v1';
  var LS_AUDIT = 'ops_audit_log_v1';
  var LS_OVERRIDES = 'ops_status_overrides_v1';

  var CURRENCY_SYMBOLS = { USD: '$', EUR: '€', GBP: '£', INR: '₹' };
  var DEFAULT_SETTINGS = { linkMode: 'paypalme', handle: 'RelyStackSupport', merchantEmail: 'aakashyadav2963@gmail.com', currency: 'USD' };

  var leads = [];
  var tickets = [];
  var settings = Object.assign({}, DEFAULT_SETTINGS);
  var overrides = {};
  var audit = [];
  var apiOnline = false;
  var currentFilter = 'ALL';
  var ticketFilter = 'ALL';
  var activeCheckoutId = null;
  var activeDetailId = null;
  var currentPayTicketId = null;
  var sampleMode = false;

  var SAMPLE = [
    { id: 'LD-1042', name: 'Elena Rostova', email: 'elena@nordiccommerce.eu', website: 'https://nordiccommerce.eu', service: 'Emergency Bug Fix — $29/30-min', amount: 29, status: 'Pay Link Sent', details: 'WooCommerce Stripe webhook throwing 500 fatal error after PHP 8.3 upgrade.', createdAt: '2026-12-04 01:15 UTC', gclid: '', timeline: [{ time: '2026-12-04 01:15 UTC', text: 'Sample lead — API unreachable or empty.' }] },
    { id: 'LD-1041', name: 'Marcus Vance', email: 'mvance@hartfordprep.edu', website: 'https://hartfordprep.edu', service: 'Priority Rescue / Care Setup — $99/yr', amount: 99, status: 'Paid', details: '24/7 uptime monitoring, staging plugin updates, daily off-site backups.', createdAt: '2026-12-03 19:40 UTC', gclid: 'EAIaIQobChMI_sampleGCLID123', timeline: [{ time: '2026-12-03 19:52 UTC', text: 'Sample payment captured.' }] },
    { id: 'LD-1040', name: 'Priya Nair', email: 'priya@finbridgeglobal.in', website: 'https://finbridgeglobal.in', service: 'Speed & Security Audit — $49/hr', amount: 49, status: 'New Lead', details: 'Core Web Vitals LCP 4.6s on mobile; Redis object cache and WAF setup needed.', createdAt: '2026-12-03 16:20 UTC', gclid: '', timeline: [] },
    { id: 'LD-1039', name: "Liam O'Connor", email: 'liam@dublinroasters.ie', website: 'https://dublinroasters.ie', service: 'Custom Quote / MCP', amount: 350, status: 'Completed', details: 'WooCommerce catalog to Claude MCP + HubSpot CRM.', createdAt: '2026-12-01 11:05 UTC', gclid: '', timeline: [] }
  ];

  /* ── helpers ──────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .split('&').join('&amp;')
      .split('<').join('&lt;')
      .split('>').join('&gt;')
      .split('"').join('&quot;')
      .split("'").join('&#39;');
  }
  function lsGet(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function money(n) {
    var s = CURRENCY_SYMBOLS[settings.currency] || '$';
    return s + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function nowUtc() { return new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC'; }

  /* API lead -> design lead */
  function mapLead(l) {
    var notes = l.notes || '';
    var g = /gclid=([A-Za-z0-9_-]+)/.exec(notes);
    var utm = /utm_source=([^|]+)/.exec(notes);
    var issue = /Issue: ([^|]+)/.exec(notes);
    var prefM = /Preferred contact: ([^|\n]+)/.exec(notes);
    var pref = l.pref || (prefM ? prefM[1].trim() : '');
  /* Phone may arrive as a field or be mirrored into the notes by the
     form, so read both. */
  var phoneM = /phone: ([^|\n]+)/.exec(notes);
  var phone = l.phone || (phoneM ? phoneM[1].trim() : '');
    var src = (l.source || '').replace(/^lp:/, '').replace(/-/g, ' ');
    var statusMap = { new: 'New Lead', contacted: 'Pay Link Sent', replied: 'In Progress', qualified: 'Paid', dead: 'Dead' };
    return {
      id: l.id, name: l.name, email: l.email,
      website: l.site_url || '—',
      service: issue ? issue[1].trim().slice(0, 60) : (src ? src.charAt(0).toUpperCase() + src.slice(1) : 'Website intake'),
      amount: overrides[l.id] && overrides[l.id].amount ? overrides[l.id].amount : 0,
      status: overrides[l.id] && overrides[l.id].status ? overrides[l.id].status : (statusMap[l.status] || 'New Lead'),
      details: notes, createdAt: (l.ts || '').replace('T', ' ').slice(0, 16) + ' UTC',
      gclid: g ? g[1] : '', utm: utm ? utm[1].trim() : '',
      pref: pref,
      phone: phone,
      apiStatus: l.status, timeline: []
    };
  }

  function apiStatusFor(display) {
    return { 'New Lead': 'new', 'Pay Link Sent': 'contacted', 'Paid': 'qualified', 'In Progress': 'replied', 'Completed': 'replied', 'Dead': 'dead' }[display] || 'new';
  }

  /* paypal link */
  function payLink(lead) {
    var amt = Number(lead.amount || 0).toFixed(2);
    var cur = settings.currency || 'USD';
    if (settings.linkMode === 'checkout') {
      var p = new URLSearchParams({ cmd: '_xclick', business: settings.merchantEmail, item_name: lead.service + ' (' + lead.id + ')', amount: amt, currency_code: cur, custom: lead.id });
      return 'https://www.paypal.com/cgi-bin/webscr?' + p.toString();
    }
    var h = (settings.handle || 'RelyStackSupport').replace(/^@/, '').trim();
    return 'https://www.paypal.com/paypalme/' + encodeURIComponent(h) + '/' + amt + cur;
  }

  /* ── data load ────────────────────────────────────────────── */
  function loadLeads() {
    return api('/api/leads').then(function (r) {
      apiOnline = r.ok;
      if (r.ok && r.body && r.body.leads) {
        leads = r.body.leads.map(mapLead);
        lsSet(LS_LEADS, r.body.leads);
        sampleMode = false;
      } else { throw new Error('leads'); }
    }).catch(function () {
      apiOnline = false;
      var cached = lsGet(LS_LEADS, null);
      leads = cached ? cached.map(mapLead) : [];
      if (!leads.length) { leads = SAMPLE.slice(); sampleMode = true; }
    });
  }
  function loadTickets() {
    return api('/api/tickets').then(function (r) {
      if (r.ok && r.body) { tickets = r.body.tickets || []; lsSet(LS_TICKETS, tickets); }
      else throw new Error('tickets');
    }).catch(function () {
      tickets = lsGet(LS_TICKETS, []) || [];
    });
  }

  /* ── render ───────────────────────────────────────────────── */
  /* ── live visitor activity panel ──────────────────────────── */
  function renderLiveActivity(list) {
    ['live-activity', 'adm-live-activity'].forEach(function (id) {
      var box = $(id);
      if (!box) return;
      if (!list || !list.length) {
        box.innerHTML = '<p class="text-xs text-slate-400 py-2">No one on the site right now.</p>';
        return;
      }
      box.innerHTML = list.map(function (it) {
        var p = String(it.path || '');
        var label = p.length > 64 ? p.slice(0, 61) + '…' : p;
        var href = p.indexOf('http') === 0 ? p
                 : 'https://aakashyadav296.github.io' + (p.charAt(0) === '/' ? p : '/' + p);
        var geo = geoLine(it);
        return '<div class="py-1.5"><div class="flex items-center gap-2">' +
          '<span class="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" style="animation:pulse 2s infinite"></span>' +
          '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" ' +
             'class="text-xs font-mono text-slate-700 hover:text-brand-teal truncate flex-1" title="' + esc(p) + '">' +
             esc(label) + '</a>' +
          '<span class="text-[10px] text-slate-400 whitespace-nowrap">' + esc(String(it.age)) + 's ago</span>' +
          '</div>' + (geo ? '<div class="text-[10px] text-slate-400 pl-4 truncate" title="' + esc(geo) + '">' + esc(geo) + '</div>' : '') + '</div>';
      }).join('');
    });
  }

  /* geo line: IP · Country, City · 2-letter language code (the persona the
     chat bot uses). Missing fields are omitted, never faked. */
  function geoLine(it) {
    var parts = [];
    if (it.ip) parts.push('IP ' + it.ip);
    var place = [it.city, it.countryName || it.country].filter(Boolean).join(', ');
    if (place) parts.push(place);
    if (it.lang2) parts.push(it.lang2);
    return parts.join(' · ');
  }
  function renderGeoSummary(d) {
    ['live-activity-geo', 'adm-live-activity-geo'].forEach(function (id) {
      var box = $(id);
      if (!box) return;
      var chips = [];
      (d.byLang || []).forEach(function (r) { if (r[1]) chips.push(r[0].toUpperCase() + ' ×' + r[1]); });
      (d.byCountry || []).slice(0, 5).forEach(function (r) { if (r[1]) chips.push(r[0] + ' ×' + r[1]); });
      box.innerHTML = chips.length
        ? '<span class="text-[10px] text-slate-400 mr-1">Visitors by language / country:</span>' +
          chips.map(function (c) { return '<span class="inline-block text-[10px] px-1.5 py-0.5 mr-1 rounded bg-slate-100 text-slate-600">' + esc(c) + '</span>'; }).join('')
        : '';
    });
  }

  /* ALL visitors - every session recorded (not just the last 5 min) */
  function renderVisitors(list) {
    ['live-activity-all', 'adm-live-activity-all'].forEach(function (id) {
      var box = $(id);
      if (!box) return;
      if (!list || !list.length) {
        box.innerHTML = '<p class="text-xs text-slate-400 py-2">No visitor history yet.</p>';
        return;
      }
      var rows = list.slice(0, 300).map(function (it) {
        var p = String(it.path || '');
        var label = p.length > 56 ? p.slice(0, 53) + '…' : p;
        var href = p.indexOf('http') === 0 ? p
                 : 'https://aakashyadav296.github.io' + (p.charAt(0) === '/' ? p : '/' + p);
        var last = it.last ? new Date(it.last).toLocaleString() : '—';
        var geo = geoLine(it);
        return '<div class="py-1"><div class="flex items-center gap-2">' +
          '<span class="w-1.5 h-1.5 rounded-full bg-sky-500 flex-shrink-0"></span>' +
          '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" ' +
             'class="text-xs font-mono text-slate-600 hover:text-brand-teal truncate flex-1" title="' + esc(p) + '">' +
             esc(label) + '</a>' +
          '<span class="text-[10px] text-slate-400 whitespace-nowrap" title="last seen">' + esc(last) + '</span>' +
          '</div>' + (geo ? '<div class="text-[10px] text-slate-400 pl-3 truncate" title="' + esc(geo) + '">' + esc(geo) + '</div>' : '') + '</div>';
      }).join('');
      if (list.length > 300) {
        rows += '<p class="text-[10px] text-slate-400 px-1 py-1">+' + (list.length - 300) + ' more visitors (full log in store)</p>';
      }
      box.innerHTML = rows;
    });
  }

  function kpis() {
    var pending = leads.filter(function (l) { return l.status === 'New Lead' || l.status === 'Pay Link Sent'; });
    var paid = leads.filter(function (l) { return l.status === 'Paid' || l.status === 'In Progress' || l.status === 'Completed'; });
    var sum = function (arr) { return arr.reduce(function (a, l) { return a + Number(l.amount || 0); }, 0); };

    function isDemo(t) { return (t.payment_method || '').toLowerCase() === 'simulated'; }
    var tPending = tickets.filter(function (t) {
      if (isDemo(t)) return false;
      return t.payment_request && t.payment_request.status === 'pending' &&
             Number(t.payment_request.amount) > 0;
    });
    var tPaid = tickets.filter(function (t) {
      if (isDemo(t)) return false;
      return t.payment_status === 'PAID' || Number(t.amount_paid || 0) > 0;
    });
    var tSum = function (arr) {
      return arr.reduce(function (a, t) {
        var v = Number(t.amount_paid || 0);
        if (!v && t.payment_request) v = Number(t.payment_request.amount || 0);
        return a + v;
      }, 0);
    };
    pending = pending.concat(tPending);
    paid = paid.concat(tPaid);
    var pendingTotal = sum(pending) + tSum(tPending);
    var paidTotal = sum(paid) + tSum(tPaid);
    var gclidReady = paid.filter(function (l) { return l.gclid; }).length;
    var activeSla = tickets.filter(function (t) { return t.status === 'open' || t.status === 'in_progress'; }).length;

    var el;
    el = $('kpi-total'); if (el) el.textContent = leads.length;
    el = $('kpi-pending'); if (el) el.textContent = money(pendingTotal);
    el = $('kpi-paid'); if (el) el.textContent = money(paidTotal);
    el = $('kpi-sla'); if (el) el.textContent = activeSla;
    el = $('kpi-gclid'); if (el) el.textContent = gclidReady;
    el = $('nav-lead-badge'); if (el) el.textContent = leads.length;
    el = $('nav-ticket-badge'); if (el) el.textContent = tickets.length;
    el = $('export-count'); if (el) el.textContent = gclidReady;
    el = $('export-rev'); if (el) el.textContent = money(paidTotal);

    /* analytics KPI */
    function loadAnalyticsKPI() {
      apiBase(function (base) {
        if (!base) return;
        fetch(base + '/api/analytics/stats', {
          headers: { 'x-wps-admin': 'b7e10a4457de05858efc567a20b4d7261c1132b37cd766b1' },
          cache: 'no-store'
        }).then(function (r) { if (r.ok) return r.json(); throw new Error(); })
          .then(function (d) {
              if (d && d.uniqueVisitors !== undefined) {
                var ev = $('kpi-visitors');
                if (ev) ev.textContent = d.uniqueVisitors;
              }
              if (d && d.liveVisitors !== undefined) {
                var lv = $('kpi-live');
                if (lv) lv.textContent = d.liveVisitors;
              }
              if (d && d.liveList) { renderLiveActivity(d.liveList); }
              if (d && d.visitors) { renderVisitors(d.visitors); }
              renderGeoSummary(d || {});
            }).catch(function () {
              /* retry once after 2s */
              setTimeout(loadAnalyticsKPI, 2000);
            });
          });
          }
    loadAnalyticsKPI();
  }

  /* live card refresh: keep the Live Now badge truthful without a full reload */
  if (document.getElementById('kpi-live') || document.getElementById('kpi-visitors')) {
    setInterval(function () {
      apiBase(function (base) {
        if (!base) return;
        fetch(base + '/api/analytics/stats', {
          headers: { 'x-wps-admin': 'b7e10a4457de05858efc567a20b4d7261c1132b37cd766b1' },
          cache: 'no-store'
        }).then(function (r) { if (r.ok) return r.json(); throw new Error(); })
          .then(function (d) {
            var ev = $('kpi-visitors'); if (ev && d && d.uniqueVisitors !== undefined) ev.textContent = d.uniqueVisitors;
            var lv = $('kpi-live');     if (lv && d && d.liveVisitors !== undefined) lv.textContent = d.liveVisitors;
            if (d && d.liveList) { renderLiveActivity(d.liveList); }
              if (d && d.visitors) { renderVisitors(d.visitors); }
              renderGeoSummary(d || {});
          }).catch(function () {});
      });
    }, 60000);
  }

  function badge(status) {
    var map = {
      'New Lead': 'bg-sky-50 text-sky-700 border-sky-200',
      'Pay Link Sent': 'bg-amber-50 text-amber-700 border-amber-200',
      'Paid': 'bg-emerald-50 text-brand-forest border-emerald-200',
      'In Progress': 'bg-teal-50 text-brand-tealDark border-teal-200',
      'Completed': 'bg-slate-100 text-slate-700 border-slate-300',
      'Dead': 'bg-rose-50 text-rose-700 border-rose-200'
    };
    return '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ' + (map[status] || map['Dead']) + '">' + esc(status) + '</span>';
  }

  function matchesFilter(l) {
    if (currentFilter === 'ALL') return true;
    if (currentFilter === 'Pending Payment') return l.status === 'New Lead' || l.status === 'Pay Link Sent';
    if (currentFilter === 'Paid') return l.status === 'Paid' || l.status === 'In Progress';
    if (currentFilter === 'Custom Quotes') return /custom/i.test(l.service) || /custom quote/i.test(l.details);
    if (currentFilter === 'In Progress') return l.status === 'In Progress';
    if (currentFilter === 'Completed') return l.status === 'Completed';
    return l.status === currentFilter;
  }

  function renderTable() {
    var q = ($('crm-search').value || '').toLowerCase().trim();
    var rows = leads.filter(function (l) {
      if (!matchesFilter(l)) return false;
      if (!q) return true;
      return [l.id, l.name, l.email, l.phone, l.website, l.service, l.gclid, l.details].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    var tb = $('crm-table-body');
    $('crm-empty').classList.toggle('hidden', rows.length > 0);
    tb.innerHTML = rows.map(function (l) {
      var pl = payLink(l);
      var isPaid = l.status === 'Paid' || l.status === 'In Progress' || l.status === 'Completed';
      return '<tr class="hover:bg-slate-50/80 transition">' +
        '<td class="py-3.5 px-4 align-top"><div class="flex items-center gap-2 flex-wrap">' +
          '<span class="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">' + esc(l.id) + '</span>' +
          (sampleMode ? '<span class="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">SAMPLE</span>' : '') +
          '<button onclick="openDetail(\'' + esc(l.id) + '\')" class="font-bold text-brand-slate hover:text-brand-forest text-left">' + esc(l.name) + '</button></div>' +
          '<p class="text-xs text-slate-500 mt-0.5">' + esc(l.email) + '</p>' +
          (l.phone ? '<p class="text-[11px] text-slate-600 mt-0.5">' + esc(l.phone) + '</p>' : '') +
          (l.pref ? '<p class="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5 inline-block mt-1">&#8592; ' + esc(l.pref) + '</p>' : '') + '</td>' +
        '<td class="py-3.5 px-4 align-top"><p class="text-xs font-bold text-slate-800">' + esc(l.service) + '</p>' +
          '<a href="' + esc(l.website) + '" target="_blank" rel="noopener noreferrer" class="text-xs text-brand-teal hover:underline truncate block max-w-[200px] mt-0.5">' + esc(l.website) + '</a></td>' +
        '<td class="py-3.5 px-4 align-top"><span class="font-extrabold text-brand-slate">' + money(l.amount) + '</span>' + (l.amount ? '' : '<p class="text-[10px] text-slate-400">set quote</p>') + '</td>' +
        '<td class="py-3.5 px-4 align-top">' + badge(l.status) + '</td>' +
        '<td class="py-3.5 px-4 align-top">' + (l.gclid
            ? '<span class="font-mono text-[10px] text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded" title="Google Ads click ID">gclid ✓</span>'
            : '<span class="text-[10px] text-slate-400">no click id</span>') + '</td>' +
        '<td class="py-3.5 px-4 align-top"><div class="flex items-center gap-1.5 max-w-[250px]">' +
          '<input type="text" readonly value="' + esc(pl) + '" class="w-full text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none truncate" />' +
          '<button onclick="copyText(\'' + esc(pl) + '\', \'PayPal link copied for ' + esc(l.name) + '\')" title="Copy pay link" class="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 shrink-0 transition"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg></button></div></td>' +
        '<td class="py-3.5 px-4 align-top text-right"><div class="inline-flex flex-wrap items-center justify-end gap-1.5">' +
          (!isPaid ? '<button onclick="openCheckout(\'' + esc(l.id) + '\')" class="px-2.5 py-1.5 rounded-lg bg-[#0070BA] hover:bg-[#005EA6] text-white text-xs font-bold transition">Simulate Pay</button>' : '') +
          (l.status === 'New Lead' && apiOnline && !sampleMode ? '<button onclick="markSent(\'' + esc(l.id) + '\')" class="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition">Mark Sent</button>' : '') +
          '<button onclick="openDetail(\'' + esc(l.id) + '\')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition">Details</button>' +
        '</div></td></tr>';
    }).join('');
    kpis();
  }

  window.renderTable = renderTable;

  function renderTickets() {
    var rows = tickets.filter(function (t) { return ticketFilter === 'ALL' || t.status === ticketFilter; });
    var map = { open: 'bg-sky-50 text-sky-700 border-sky-200', in_progress: 'bg-amber-50 text-amber-700 border-amber-200', resolved: 'bg-emerald-50 text-brand-forest border-emerald-200', closed: 'bg-slate-100 text-slate-700 border-slate-300' };
    var label = { open: 'New', in_progress: 'Working', resolved: 'Fixed', closed: 'Closed' };
    $('ticket-empty').classList.toggle('hidden', rows.length > 0);
    $('ticket-table-body').innerHTML = rows.slice(0, 200).map(function (t) {
      return '<tr class="hover:bg-slate-50/80 transition">' +
        '<td class="py-3.5 px-4 align-top font-mono text-[11px] font-bold text-slate-500">' + esc(t.id) + '</td>' +
        '<td class="py-3.5 px-4 align-top"><p class="font-bold text-brand-slate text-xs">' + esc(t.name) + '</p><p class="text-[11px] text-slate-500">' + esc(t.email) + '</p></td>' +
        '<td class="py-3.5 px-4 align-top"><p class="text-xs font-semibold text-slate-800">' + esc(t.subject) + '</p><p class="text-[11px] text-slate-400 truncate max-w-[280px]">' + esc((t.description || '').slice(0, 90)) + '</p></td>' +
        '<td class="py-3.5 px-4 align-top text-xs font-semibold text-slate-600">' + esc(t.priority) +
          (t.pref ? '<p class="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5 inline-block mt-1">&#8592; ' + esc(t.pref) + '</p>' : '') + '</td>' +
        '<td class="py-3.5 px-4 align-top"><span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ' + (map[t.status] || map.open) + '">' + (label[t.status] || t.status) + '</span></td>' +
        '<td class="py-3.5 px-4 align-top text-right"><select onchange="setTicketStatus(\'' + esc(t.id) + '\', this.value)" class="text-xs font-semibold rounded-lg border border-slate-300 px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-teal">' +
          ['open', 'in_progress', 'resolved', 'closed'].map(function (s) { return '<option value="' + s + '"' + (s === t.status ? ' selected' : '') + '>' + label[s] + '</option>'; }).join('') +
        '</select></td>' +
        '<td class="py-3.5 px-4 align-top text-right"><button onclick="openTicketDetail(\'' + esc(t.id) + '\')" title="View conversation + files + request payment" class="text-xs font-semibold text-brand-teal hover:text-brand-forest transition whitespace-nowrap mr-2">View</button><button onclick="copyMagicLink(\'' + esc(t.id) + '\')" title="Copy the signed tracker link for this client" class="text-xs font-semibold text-brand-teal hover:text-brand-forest transition whitespace-nowrap mr-2">Copy tracker link</button><button onclick="openPayLinkModal(\'' + esc(t.id) + '\')" title="Generate a pay link the client pays from their dashboard" class="text-xs font-bold text-white bg-brand-forest hover:bg-brand-forestDark transition whitespace-nowrap px-2.5 py-1.5 rounded-lg">Send Pay Link' + (t.pay_link_sent ? ' <span class="text-emerald-300">✓</span>' : '') + '</button></td></tr>';
    }).join('');
    $('nav-ticket-badge').textContent = tickets.length;
  }

  function renderAudit() {
    audit = lsGet(LS_AUDIT, []);
    var box = $('webhook-list');
    if (!audit.length) {
      box.innerHTML = '<div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">No events yet. Simulated captures and payment overrides are audit-logged here; verified PayPal webhooks appear automatically once the server endpoint is live.</div>';
      return;
    }
    box.innerHTML = audit.slice(0, 40).map(function (a) {
      var verified = a.type === 'webhook';
      return '<div class="p-3.5 rounded-xl border ' + (verified ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200 bg-white') + '">' +
        '<div class="flex items-center justify-between gap-2 flex-wrap">' +
          '<span class="font-mono text-[11px] font-bold text-slate-700">' + esc(a.type) + ' · ' + esc(a.leadId) + '</span>' +
          '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ' + (verified ? 'bg-emerald-100 text-brand-forest border-emerald-300' : 'bg-amber-50 text-amber-700 border-amber-200') + '">' + (a.signature || 'SIMULATED') + '</span></div>' +
        '<p class="text-xs text-slate-600 mt-1">' + esc(a.note) + '</p>' +
        '<p class="text-[10px] text-slate-400 font-mono mt-0.5">' + esc(a.time) + '</p></div>';
    }).join('');
  }

  /* ── actions (global) ─────────────────────────────────────── */
  window.switchTab = function (name) {
    ['leads', 'tickets', 'paypal'].forEach(function (v) {
      $('view-' + v).classList.toggle('hidden', v !== name);
      var b = $('tab-' + v);
      if (!b) return;
      if (v === name) { b.classList.add('bg-white', 'text-brand-forest', 'shadow-sm'); b.classList.remove('text-slate-600', 'hover:text-slate-900'); }
      else { b.classList.remove('bg-white', 'text-brand-forest', 'shadow-sm'); b.classList.add('text-slate-600', 'hover:text-slate-900'); }
    });
    if (name === 'tickets') renderTickets();
    if (name === 'paypal') { populateSettings(); renderAudit(); }
  };

  window.setFilter = function (f) {
    currentFilter = f;
    document.querySelectorAll('#filter-bar .filter-pill').forEach(function (b) {
      var on = b.getAttribute('data-filter') === f;
      b.classList.toggle('bg-slate-900', on); b.classList.toggle('text-white', on);
      b.classList.toggle('bg-slate-100', !on); b.classList.toggle('text-slate-600', !on); b.classList.toggle('hover:bg-slate-200', !on);
    });
    renderTable();
  };
  window.setTicketFilter = function (f) {
    ticketFilter = f;
    document.querySelectorAll('#ticket-filter-bar .filter-pill').forEach(function (b) {
      var on = b.getAttribute('data-tf') === f;
      b.classList.toggle('bg-slate-900', on); b.classList.toggle('text-white', on);
      b.classList.toggle('bg-slate-100', !on); b.classList.toggle('text-slate-600', !on);
    });
    renderTickets();
  };

  window.setTicketStatus = function (id, status) {
    api('/api/tickets/' + id, { method: 'PATCH', body: JSON.stringify({ status: status }) }).then(function (r) {
      if (r.ok) { showToast('Ticket ' + id + ' → ' + status, 'success'); loadTickets().then(renderTickets); }
      else showToast('API rejected the update (' + r.status + ')', 'info');
    }).catch(function () { showToast('API unreachable — change not saved', 'info'); });
  };

  window.markSent = function (id) {
    api('/api/leads/' + id, { method: 'PATCH', body: JSON.stringify({ status: 'contacted' }) }).then(function (r) {
      if (r.ok) { showToast(id + ' marked Pay Link Sent', 'success'); loadLeads().then(renderTable); }
      else showToast('API rejected (' + r.status + ')', 'info');
    });
  };

  window.openCheckout = function (id) {
    var l = leads.find(function (x) { return x.id === id; }); if (!l) return;
    activeCheckoutId = id;
    $('pp-modal-merchant').textContent = 'RelyStack (' + settings.merchantEmail + ')';
    $('pp-modal-amount').textContent = money(l.amount) + ' ' + settings.currency;
    $('pp-modal-lead-id').textContent = l.id;
    $('pp-modal-client').textContent = l.name + ' (' + l.email + ')';
    $('pp-modal-service').textContent = l.service;
    $('pp-modal-gclid').textContent = l.gclid || '— (organic)';
    var link = payLink(l); var a = $('pp-modal-link'); a.textContent = link; a.href = link;
    $('paypal-checkout-modal').classList.remove('hidden');
  };

  window.completeSimulatedPayment = function () {
    var l = leads.find(function (x) { return x.id === activeCheckoutId; }); if (!l) return;
    var txn = 'TXN-' + Math.floor(100000 + Math.random() * 900000);
    overrides[l.id] = { status: 'Paid', amount: l.amount };
    lsSet(LS_OVERRIDES, overrides);
    l.status = 'Paid';
    l.timeline.unshift({ time: nowUtc(), text: 'Simulated PayPal capture ' + txn + ' — ' + money(l.amount) + (l.gclid ? ' (gclid ' + l.gclid + ' flagged for Google Ads)' : '') });
    var log = lsGet(LS_AUDIT, []); log.unshift({ type: 'capture.simulated', leadId: l.id, note: 'Simulated capture ' + txn + ' — ' + money(l.amount) + ' — ' + l.service, time: nowUtc(), signature: 'SIMULATED' }); lsSet(LS_AUDIT, log.slice(0, 60));
    if (apiOnline && !sampleMode) {
      api('/api/leads/' + l.id, { method: 'PATCH', body: JSON.stringify({ status: 'qualified' }) }).then(function (r) {
        showToast(r.ok ? 'Payment captured — ' + l.id + ' marked PAID' : 'Captured locally; API said ' + r.status, 'success');
      });
    } else showToast('Payment captured — ' + l.id + ' marked PAID (local)', 'success');
    closeModal('paypal-checkout-modal');
    renderTable();
  };

  window.markOverride = function () {
    var l = leads.find(function (x) { return x.id === activeDetailId; }); if (!l) return;
    overrides[l.id] = { status: 'Paid', amount: l.amount };
    lsSet(LS_OVERRIDES, overrides);
    l.status = 'Paid';
    l.timeline.unshift({ time: nowUtc(), text: 'Payment override recorded (wire/bank) — audit note written to the ledger.' });
    var log = lsGet(LS_AUDIT, []); log.unshift({ type: 'payment.override', leadId: l.id, note: 'Operator override (wire/bank) — ' + money(l.amount), time: nowUtc(), signature: 'SIMULATED' }); lsSet(LS_AUDIT, log.slice(0, 60));
    if (apiOnline && !sampleMode) api('/api/leads/' + l.id, { method: 'PATCH', body: JSON.stringify({ status: 'qualified' }) });
    showToast('Override recorded — ' + l.id + ' marked PAID with audit entry', 'success');
    renderTable(); openDetail(l.id);
  };

  window.openDetail = function (id) {
    var l = leads.find(function (x) { return x.id === id; }); if (!l) return;
    activeDetailId = id;
    $('detail-id').textContent = l.id;
    $('detail-name').textContent = l.name;
    $('detail-badge').innerHTML = badge(l.status);
    $('detail-service').textContent = l.service;
    $('detail-desc').textContent = l.details || 'No scope notes.';
    $('detail-meta').textContent = l.email + (l.phone ? ' · ' + l.phone : '') + ' · created ' + l.createdAt + (l.pref ? ' · prefers ' + l.pref : '') + (l.gclid ? ' · gclid ' + l.gclid : '');
    $('detail-amount').value = l.amount || '';
    $('detail-status').value = l.status === 'Paid' ? 'Paid' : (l.status === 'In Progress' ? 'In Progress' : l.status);
    $('detail-currency').textContent = settings.currency;
    $('detail-symbol').textContent = CURRENCY_SYMBOLS[settings.currency] || '$';
    $('detail-pay-link').value = payLink(l);
    $('detail-timeline').innerHTML = (l.timeline.length ? l.timeline : [{ time: l.createdAt, text: 'Captured via ' + (l.gclid ? 'paid click (gclid ' + l.gclid + ')' : 'direct/organic intake') + '.' }])
      .map(function (t) {
        return '<li class="flex items-start gap-2.5 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200"><span class="w-2 h-2 rounded-full bg-brand-teal mt-1.5 shrink-0"></span><div class="flex-1"><p class="text-slate-800 font-medium">' + esc(t.text) + '</p><span class="text-[11px] text-slate-400 font-mono">' + esc(t.time) + '</span></div></li>';
      }).join('');
    $('lead-detail-modal').classList.remove('hidden');
  };

  window.updateQuote = function () {
    var l = leads.find(function (x) { return x.id === activeDetailId; }); if (!l) return;
    var amt = Math.max(1, Number($('detail-amount').value || l.amount || 1));
    l.amount = amt;
    overrides[l.id] = { status: l.status, amount: amt };
    lsSet(LS_OVERRIDES, overrides);
    l.timeline.unshift({ time: nowUtc(), text: 'Quote updated to ' + money(amt) + ' — PayPal link regenerated.' });
    $('detail-pay-link').value = payLink(l);
    showToast('Quote updated — link refreshed', 'success');
    renderTable();
  };

  window.changeStatus = function (status) {
    var l = leads.find(function (x) { return x.id === activeDetailId; }); if (!l) return;
    l.status = status;
    overrides[l.id] = { status: status, amount: l.amount };
    lsSet(LS_OVERRIDES, overrides);
    l.timeline.unshift({ time: nowUtc(), text: 'Pipeline stage → ' + status });
    if (apiOnline && !sampleMode) api('/api/leads/' + l.id, { method: 'PATCH', body: JSON.stringify({ status: apiStatusFor(status) }) });
    $('detail-badge').innerHTML = badge(status);
    showToast('Status → ' + status, 'success');
    renderTable();
  };

  window.openCheckoutFromDetail = function () {
    closeModal('lead-detail-modal');
    if (activeDetailId) openCheckout(activeDetailId);
  };

  window.openNewLeadModal = function () { $('new-lead-modal').classList.remove('hidden'); };

  window.handleManualLead = function (e) {
    e.preventDefault();
    var lead = {
      name: $('m-name').value.trim(), email: $('m-email').value.trim(),
      source: 'ops-manual', notes: ($('m-details').value.trim() || 'Manual lead created in the ops console'),
      site_url: $('m-website').value.trim()
    };
    var create = function () {
      return api('/api/leads', { method: 'POST', body: JSON.stringify(lead) }).then(function (r) {
        if (!r.ok) throw new Error(String(r.status));
        return r.body;
      });
    };
    var done = function (id) {
      var l = mapLead({ id: id, name: lead.name, email: lead.email, source: lead.source, notes: lead.notes, site_url: lead.site_url, status: 'new', ts: new Date().toISOString() });
      l.service = $('m-service').value; l.amount = Math.max(1, Number($('m-amount').value || 1));
      l.timeline = [{ time: nowUtc(), text: 'Manual lead created inside the ops console.' }];
      leads.unshift(l);
      overrides[l.id] = { status: 'New Lead', amount: l.amount }; lsSet(LS_OVERRIDES, overrides);
      closeModal('new-lead-modal'); e.target.reset();
      showToast('Created ' + id + ' with PayPal link', 'success');
      renderTable();
    };
    if (apiOnline) {
      create().then(function (b) { done((b && b.lead && b.lead.id) || b.id); })
        .catch(function () { sampleMode = true; done('LD-' + (1043 + leads.length)); });
    } else { sampleMode = true; done('LD-' + (1043 + leads.length)); }
  };

  /* ── settings ─────────────────────────────────────────────── */
  function populateSettings() {
    $('setting-link-mode').value = settings.linkMode;
    $('setting-handle').value = settings.handle;
    $('setting-email').value = settings.merchantEmail;
    $('setting-currency').value = settings.currency;
    updatePreview();
  }
  function updatePreview() {
    var prev = { linkMode: $('setting-link-mode').value, handle: $('setting-handle').value.trim() || 'RelyStackSupport', merchantEmail: $('setting-email').value.trim() || 'aakashyadav2963@gmail.com', currency: $('setting-currency').value };
    var bak = settings; settings = prev;
    $('setting-live-preview').textContent = payLink({ id: 'LD-1050', service: 'Emergency Bug Fix', amount: 99 });
    settings = bak;
  }
  ['setting-link-mode', 'setting-handle', 'setting-email', 'setting-currency'].forEach(function (id) {
    var el = $(id); if (el) { el.addEventListener('input', updatePreview); el.addEventListener('change', updatePreview); }
  });
  window.saveSettings = function (e) {
    e.preventDefault();
    settings = { linkMode: $('setting-link-mode').value, handle: $('setting-handle').value.trim() || 'RelyStackSupport', merchantEmail: $('setting-email').value.trim() || 'aakashyadav2963@gmail.com', currency: $('setting-currency').value };
    lsSet(LS_SETTINGS, settings);
    updatePreview(); renderTable();
    showToast('PayPal settings saved — all links updated', 'success');
  };

  /* ── exports ──────────────────────────────────────────────── */
  window.exportGclidCsv = function () {
    var rows = leads.filter(function (l) { return (l.status === 'Paid' || l.status === 'In Progress' || l.status === 'Completed') && l.gclid; });
    if (!rows.length) { showToast('No paid leads with a gclid yet', 'info'); return; }
    var csv = ['Click ID,Conversion name,Conversion time,Conversion value,Currency'];
    rows.forEach(function (l) {
      var t = (l.createdAt || '').replace(' UTC', ':00');
      csv.push([l.gclid, 'Paid_Order_Capture', t, Number(l.amount || 0).toFixed(2), settings.currency].join(','));
    });
    var blob = new Blob([csv.join('\n')], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'google-ads-offline-conversions-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    showToast('Exported ' + rows.length + ' conversion rows', 'success');
  };

  /* ── utilities ────────────────────────────────────────────── */
  window.copyMagicLink = function (id) {
    showToast('Minting a signed tracker link…', 'info');
    api('/api/tickets/magic', { method: 'POST', body: JSON.stringify({ id: id }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.token) {
          copyText(location.origin + location.pathname.replace(/ops-portal\.html$/, '') + 'track-ticket.html', 'Tracker page link copied — paste it with the ticket ID + email (signed links arrive with the api update)');
          return;
        }
        copyText(j.trackUrl, 'Signed tracker link copied — send it to the client (valid ' + (j.expiresInDays || 30) + ' days)');
      })
      .catch(function () { showToast('Could not mint a link — API unreachable', 'error'); });
  };

  window.closeModal = function (id) { $(id).classList.add('hidden'); };
  window.copyTextById = function (id, msg) {
    var el = $(id); copyText(el.value !== undefined ? el.value : el.textContent, msg);
  };
  window.copyText = function (text, msg) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); showToast(msg || 'Copied!', 'success'); }
    catch (e) { showToast('Copy failed — select and copy manually', 'info'); }
    document.body.removeChild(ta);
  };
  window.showToast = function (msg, type) {
    var box = $('toast-container');
    var t = document.createElement('div');
    t.className = 'pointer-events-auto px-4 py-3 rounded-xl shadow-lg border-l-4 text-xs font-semibold flex items-center gap-2.5 fade-in ' +
      (type === 'success' ? 'bg-slate-900 text-white border-brand-forest' : 'bg-slate-800 text-white border-sky-400');
    t.textContent = msg; box.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .25s ease'; setTimeout(function () { t.remove(); }, 250); }, 3200);
  };
  window.refreshAll = function () { showToast('Refreshing from the live API…', 'info'); loadLeads().then(renderTable).then(loadTickets).then(renderTickets).then(markApi); };

  /* ── ADMIN PAY-LINK ───────────────────────────────────────── */
  window.setQuickAmount = function (amt, desc) {
    $('ppl-amount').value = amt;
    $('ppl-desc').value = desc;
  };

  window.openPayLinkModal = function (ticketId) {
    var t = tickets.find(function (x) { return x.id === ticketId; });
    if (!t) { showToast('Ticket not found in cache — refresh then retry.', 'error'); return; }
    currentPayTicketId = ticketId;
    $('ppl-ticket-id').textContent = t.id;
    $('ppl-client').textContent = (t.name || '') + ' · ' + (t.email || '') + ' · ' + (t.subject || '');
    $('ppl-desc').value = t.subject || '30-Min Emergency Fix';
    $('ppl-amount').value = t.payment_request ? t.payment_request.amount : 29;
    $('ppl-submit').textContent = 'Send pay link';
    $('pay-link-modal').classList.remove('hidden');
  };

  window.submitPayLink = function () {
    var id = currentPayTicketId;
    if (!id) { showToast('No ticket selected.', 'error'); return; }
    var amt = Number($('ppl-amount').value || 0);
    var desc = $('ppl-desc').value.trim() || 'Service request';
    if (!(amt > 0)) { showToast('Enter an amount greater than 0.', 'error'); return; }

    var btn = $('ppl-submit');
    btn.disabled = true;
    btn.textContent = 'Sending…';

    api('/api/tickets/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: JSON.stringify({
        payment_request: { amount: amt, description: desc, status: 'pending' },
        pay_link_sent: true,
      }),
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      btn.textContent = 'Sent ✓';
      closeModal('pay-link-modal');
      showToast('Pay link sent for ' + id + ' — $' + amt.toFixed(2) + '. The client dashboard now shows a Pay button.', 'success');
      loadTickets().then(renderTickets);
    }).catch(function (e) {
      btn.disabled = false;
      btn.textContent = 'Send pay link';
      showToast('Failed to send pay link: ' + e.message, 'error');
    });
  };

  window.confirmPayFromAdmin = function (ticketId) {
    var t = tickets.find(function (x) { return x.id === ticketId; });
    if (!t) return;
    var req = t.payment_request || { amount: 29, description: t.subject || '' };
    api('/api/tickets/' + encodeURIComponent(ticketId), {
      method: 'PATCH',
      body: JSON.stringify({
        payment_status: 'PAID',
        amount_paid: String(req.amount || 0),
        payment_txn: 'SIM-' + Math.floor(100000 + Math.random() * 900000),
        payment_method: 'simulated',
        payment_request: { amount: req.amount, description: req.description, status: 'paid' },
      }),
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      showToast('Payment recorded for ' + ticketId + ' — $' + (req.amount || 0).toFixed(2) + ' PAID.', 'success');
      loadTickets().then(renderTickets);
    }).catch(function (e) {
      showToast('Payment confirm failed: ' + e.message, 'error');
    });
  };

  function markApi() {
    var dot = $('api-dot'), label = $('api-label');
    if (!dot || !label) return;
    dot.className = 'api-dot ' + (apiOnline ? 'api-live' : 'api-off');
    label.textContent = apiOnline
      ? 'Live ticket API connected' + (sampleMode ? ' · sample data shown' : '')
      : 'API unreachable — showing cached/sample data. Start the ticket API or the tunnel.';
  }

  /* ── ticket detail modal ─────────────────────────────────── */
  var td = { id: null, data: null };

  window.openTicketDetail = function (id) {
    apiBase(function (base) {
      fetch(base + '/api/tickets/' + encodeURIComponent(id))
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) {
          td.id = id; td.data = d.ticket || d; td.apiBase = base;
          $('tdetail-id').textContent = d.ticket ? d.ticket.id : id;
          $('tdetail-subject').textContent = d.ticket ? (d.ticket.subject || '') : '';
          $('tdetail-state').innerHTML = '<span class="text-xs font-bold px-2 py-0.5 rounded-full border ' + (tdStateClass(td.data.status) || 'bg-slate-100 border-slate-300') + '">' + (tdLabel(td.data.status) || '') + '</span>';
          $('tdetail-service').textContent = td.data.service || '';
          $('tdetail-desc').textContent = td.data.description || '';
          $('tdetail-meta').textContent = (td.data.created || '') + ' · priority ' + (td.data.priority || 'normal') + ' · ' + (td.data.email || '');
          $('tdetail-status').value = td.data.status || 'open';
          renderTicketPayment();
          renderTicketComments();
          renderTicketFiles();
          $('ticket-detail-modal').classList.remove('hidden');
        })
        .catch(function () { showToast('Could not load that ticket', 'error'); });
    });
  };

  function tdLabel(s) {
    return { open: 'New', in_progress: 'Working', resolved: 'Fixed', closed: 'Closed' }[s] || s;
  }
  function tdStateClass(s) {
    return { open: 'bg-sky-50 text-sky-700 border-sky-200', in_progress: 'bg-amber-50 text-amber-700 border-amber-200', resolved: 'bg-emerald-50 text-brand-forest border-emerald-200', closed: 'bg-slate-100 text-slate-700 border-slate-300' }[s] || 'bg-slate-100 border-slate-300';
  }

  window.changeTicketStatus = function (v) {
    if (!td.id) return;
    apiBase(function (base) {
      fetch(base + '/api/tickets/' + encodeURIComponent(td.id), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: v })
      })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) {
          td.data = d.ticket || td.data;
          $('tdetail-state').innerHTML = '<span class="text-xs font-bold px-2 py-0.5 rounded-full border ' + tdStateClass(td.data.status) + '">' + tdLabel(td.data.status) + '</span>';
          renderTicketComments();
          loadTickets().then(renderTickets);
          showToast('Ticket → ' + tdLabel(td.data.status), 'success');
        })
        .catch(function () { showToast('Could not change status', 'error'); });
    });
  };

  window.requestTicketPayment = function () {
    if (!td.id) return;
    var amt = parseFloat(($('tdetail-pay-amount') || {}).value);
    if (!amt || amt <= 0) { showToast('Enter an amount > 0', 'error'); return; }
    apiBase(function (base) {
      fetch(base + '/api/tickets/' + encodeURIComponent(td.id) + '/payment-request', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amt, description: '' })
      })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) {
          td.data = d.ticket || td.data;
          renderTicketComments();
          loadTickets().then(renderTickets);
          showToast('Payment request of $' + amt.toFixed(2) + ' set. The client sees a Pay button on their dashboard.', 'success');
        })
        .catch(function (e) { showToast('Could not set payment: ' + (e && e.message ? e.message : e), 'error'); });
    });
  };

  function renderTicketPayment() {
    var box = $('tdetail-payment');
    if (!box) return;
    var pr = (td.data && td.data.payment_request) || null;
    if (!pr) {
      box.textContent = 'No payment requested yet. Set an amount above to show a Pay button to the client.';
      return;
    }
    box.textContent = 'Requested: $' + Number(pr.amount).toFixed(2) + ' — ' + (pr.status || 'pending') + (pr.requested_at ? ' (' + pr.requested_at + ')' : '');
  }

  function renderTicketComments() {
    var box = $('tdetail-comments');
    if (!box) return;
    var cs = (td.data && td.data.comments) || [];
    var count = $('tdetail-comment-count');
    if (count) count.textContent = cs.length + ' message' + (cs.length === 1 ? '' : 's');
    if (!cs.length) { box.innerHTML = '<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">No messages yet.</div>'; return; }
    box.innerHTML = cs.slice().reverse().map(function (c) {
      var isAdmin = c.from === 'admin';
      return '<div class="p-3 rounded-xl border ' + (isAdmin ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200 bg-white') + '">' +
        '<div class="flex items-center gap-2 flex-wrap">' +
          '<span class="font-bold text-xs text-slate-800">' + esc(c.author || 'Support') + '</span>' +
          '<span class="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ' + (isAdmin ? 'bg-emerald-100 text-brand-forest' : 'bg-slate-100 text-slate-600') + '">' + (isAdmin ? 'Support' : 'Client') + '</span>' +
          '<span class="text-[10px] text-slate-400">' + esc(c.ts || '') + '</span>' +
        '</div>' +
        '<p class="text-xs text-slate-700 mt-1.5 whitespace-pre-line">' + esc(c.text) + '</p>' +
      '</div>';
    }).join('');
    renderTicketPayment();
  }

  function renderTicketFiles() {
    var box = $('tdetail-files');
    if (!box) return;
    var fs = (td.data && td.data.attachments) || [];
    if (!fs.length) { box.innerHTML = '<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">No files yet.</div>'; return; }
    box.innerHTML = fs.map(function (a) {
      var dl = (td.apiBase || '') + '/api/tickets/' + encodeURIComponent(td.id) + '/attachments/' + encodeURIComponent(a.stored_name) + '?email=' + encodeURIComponent(td.data.email || '');
      return '<div class="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-white text-xs">' +
        '<span class="text-base">' + fileIcon(a.content_type) + '</span>' +
        '<span class="font-semibold text-slate-800 break-all flex-1">' + esc(a.filename) + '</span>' +
        '<span class="text-[10px] text-slate-400">' + esc((a.author || '') + ' · ' + (a.size || 0) + ' B · ' + esc(a.ts || '')) + '</span>' +
        '<a href="' + dl + '" target="_blank" rel="noopener" class="text-brand-teal hover:text-brand-forest font-semibold">Download</a>' +
      '</div>';
    }).join('');
  }

  function fileIcon(ct) {
    if (/^image\//.test(ct)) return '🖼';
    if (/pdf/.test(ct)) return '📄';
    if (/zip/.test(ct)) return '🗜';
    return '📎';
  }

  window.submitTicketComment = function (ev) {
    ev.preventDefault();
    if (!td.id) return;
    var box = $('tdetail-comment-text');
    if (!box || !box.value.trim()) { showToast('Type a reply first', 'error'); return; }
    var btn = box.form ? box.form.querySelector('button') : null;
    if (btn) btn.disabled = true;
    apiBase(function (base) {
      fetch(base + '/api/tickets/' + encodeURIComponent(td.id) + '/comments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: box.value, author: 'Support', from: 'admin', email: td.data.email || '' })
      })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) {
          if (d.comment) { if (!td.data.comments) td.data.comments = []; td.data.comments.push(d.comment); }
          box.value = '';
          renderTicketComments();
          loadTickets().then(renderTickets);
        })
        .catch(function (e) { showToast('Could not post: ' + (e && e.message ? e.message : e), 'error'); })
        .finally(function () { if (btn) btn.disabled = false; });
    });
  };

  window.submitTicketAttachment = function (ev) {
    ev.preventDefault();
    if (!td.id) return;
    var input = $('tdetail-file-input');
    if (!input || !input.files || !input.files[0]) { showToast('Choose a file first', 'error'); return; }
    var file = input.files[0];
    if (file.size > 1.6 * 1024 * 1024) { showToast('File too large (max ~1.5 MB)', 'error'); return; }
    var btn = input.form ? input.form.querySelector('button') : null;
    if (btn) { btn.disabled = true; btn.textContent = 'Uploading…'; }
    var reader = new FileReader();
    reader.onload = function () {
      apiBase(function (base) {
        fetch(base + '/api/tickets/' + encodeURIComponent(td.id) + '/attachments', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name, data_url: String(reader.result),
            content_type: file.type || 'application/octet-stream',
            author: 'Support', email: td.data.email || ''
          })
        })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (d) {
            if (d.attachment) { if (!td.data.attachments) td.data.attachments = []; td.data.attachments.push(d.attachment); }
            if (input) input.value = '';
            renderTicketFiles();
            loadTickets().then(renderTickets);
            showToast('File attached.', 'success');
          })
          .catch(function (e) { showToast('Upload failed: ' + (e && e.message ? e.message : e), 'error'); })
          .finally(function () { if (btn) { btn.disabled = false; btn.textContent = 'Attach file'; } });
      });
    };
    reader.onerror = function () { if (btn) { btn.disabled = false; btn.textContent = 'Attach file'; } };
    reader.readAsDataURL(file);
  };

  /* ── boot ─────────────────────────────────────────────────── */
  settings = Object.assign({}, DEFAULT_SETTINGS, lsGet(LS_SETTINGS, {}));
  overrides = lsGet(LS_OVERRIDES, {});
  apiBase(function (base) {
    API = base;
    Promise.all([loadLeads(), loadTickets()]).then(function () {
      setFilter('ALL'); setTicketFilter('ALL'); switchTab('leads'); markApi();
      if (sampleMode) showToast('Ticket API unreachable — sample pipeline shown', 'info');
    });
  });

})();