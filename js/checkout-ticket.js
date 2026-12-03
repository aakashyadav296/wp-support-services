/* Checkout ticket page — tier picker, price-locked pay card, simulate capture.
   The ticket/lead ID and click attribution arrive from the LP form flow:
     ?ticket=LEAD-20261203-0064  (or WPS- ticket id)
   Attribution comes from lp-attribution.js (URL capture + localStorage), so a
   returning visitor keeps the ORIGINAL paid click. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  /* ---- fix the copy typos + tidy the PayPal icon on first paint ---- */
  function tidyCopy() {
    var p = document.querySelector('main p.text-\\[11px\\]');
    var nodes = Array.from(document.querySelectorAll('p')).filter(function (el) {
      return /Teams chatAnswers/.test(el.textContent || '');
    });
    nodes.forEach(function (el) {
      el.textContent = 'Questions before paying? Teams chat answers are free — the engineer replies before you spend anything.';
    });
    var pp = document.querySelector('#paypal-link svg');
    if (pp) {
      pp.outerHTML = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m8 0V9a2 2 0 00-2-2h-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2m8 0V9a2 2 0 00-2-2h-2"/></svg>';
    }
  }

  /* ---- ticket id from the URL: ?ticket=… ---- */
  var TICKET = '';
  var GCLID = '';
  function readParams() {
    var q = new URLSearchParams(location.search || '');
    TICKET = q.get('ticket') || q.get('lead') || q.get('id') || '';
    /* the LP form stashes the generated ticket id in localStorage */
    try {
      if (!TICKET) TICKET = localStorage.getItem('wps_last_ticket_id') || '';
      GCLID = q.get('gclid') || localStorage.getItem('wps_lp_click_ids_v1') || '';
      var m = /gclid":"([^"]+)"/.exec(GCLID);
      GCLID = m ? m[1] : (GCLID.indexOf('{') === 0 ? '' : GCLID);
    } catch (e) {}
  }

  var selected = { tier: 29, label: 'Emergency Fix' };

  function paintTicket() {
    if (TICKET) {
      $('ticket-id').textContent = TICKET;
      try { localStorage.setItem('wps_last_ticket_id', TICKET); } catch (e) {}
    } else {
      $('ticket-id').textContent = 'RS-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-DEMO';
    }
    $('gclid-ref').textContent = GCLID ? GCLID : 'none (direct visit)';
  }

  function paintAmount() {
    var amt = '$' + Number(selected.tier).toFixed(2);
    $('amount-due').textContent = amt;
    $('amount-label').textContent = selected.label + ' · ' + amt;
    var link = 'https://www.paypal.com/paypalme/RelyStackSupport/' + Number(selected.tier).toFixed(2) + 'USD';
    $('paypal-link').href = link;
  }

  window.pickTier = function (btn) {
    selected.tier = Number(btn.getAttribute('data-tier'));
    selected.label = btn.getAttribute('data-label');
    document.querySelectorAll('.tier-card').forEach(function (c) {
      var on = c === btn;
      c.classList.toggle('border-brand-forest', on);
      c.classList.toggle('bg-emerald-50/40', on);
      c.classList.toggle('border-slate-200', !on);
    });
    paintAmount();
  };

  window.simulatePayment = function () {
    /* records the capture locally + marks the lead PAID in the API when we
       can reach it, so the ops console shows the transition end-to-end. */
    var txn = 'TXN-' + Math.floor(100000 + Math.random() * 900000);
    $('receipt-txn').textContent = txn + ' · ' + TICKET + ($('amount-due').textContent) + (GCLID ? ' · gclid ' + GCLID : '');
    $('receipt').classList.remove('hidden');
    $('receipt').scrollIntoView({ behavior: 'smooth', block: 'center' });

    var base = '';
    var seg = location.pathname.match(/^\/[^/]+\//);
    fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
        if (TICKET && /^LEAD-/.test(TICKET)) {
          return fetch(base + '/api/leads/' + TICKET, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'qualified' })
          });
        }
      })
      .catch(function () { /* silent: receipt already shown */ });
  };

  function showToast(msg) {
    var box = $('toast-container');
    var t = document.createElement('div');
    t.className = 'pointer-events-auto px-4 py-3 rounded-xl shadow-lg border-l-4 text-xs font-semibold bg-slate-900 text-white border-brand-forest fade-in';
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .25s'; setTimeout(function () { t.remove(); }, 250); }, 3200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }

  function boot() {
    tidyCopy();
    readParams();
    paintTicket();
    paintAmount();
    /* default-select the $29 card */
    var first = document.querySelector('.tier-card');
    if (first) window.pickTier(first);
    showToast(TICKET ? 'Ticket ' + TICKET + ' loaded' : 'Ticket reference generated');
  }
})();