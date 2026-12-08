/* Checkout ticket page — tier picker, price-locked pay card, simulate capture.
   Ticket id + admin amount + description arrive from the client dashboard:
     ?ticket=WPS-20261204-0012&amount=50&desc=Speed+%26+Security+Audit
   An admin-set amount locks the tier picker (single locked pay row).

   Dual payment: PayPal + Coinbase Commerce. Tier selection updates both mount points. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  function tidyCopy() {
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

  var TICKET = '';
  var GCLID = '';
  var ADMIN_AMOUNT = 0;
  var ADMIN_DESC = '';
  var LOCKED = false;
  var selected = { tier: 29, label: 'Emergency Fix' };

  /* Tier mapping for both payment providers.
     Server-side price maps (wp_support_api/server.js):
       PayPal TIER_PRICES:  emergency_29=29.00, audit_50=50.00, care_100=100.00
       Coinbase CB_TIERS:   emergency_29=29.00, audit_50=50.00, rescue_100=100.00
       Crypto-static uses same tier keys as Coinbase for amount display.
     The server IGNORES the client amount and prices by tier key, so a wrong key
     here silently charges the wrong price. (An earlier draft mapped every tier
     to emergency_49 = $49 for every selection — caught in live verification.) */
  var TIER_MAP = {
    29: { paypal: 'emergency_29', coinbase: 'emergency_29', crypto: 'emergency_29', label: 'Emergency Fix' },
    50: { paypal: 'audit_50', coinbase: 'audit_50', crypto: 'audit_50', label: 'Speed & Security Audit' },
    100: { paypal: 'care_100', coinbase: 'rescue_100', crypto: 'rescue_100', label: 'Priority Rescue' }
  };

  function readParams() {
    var q = new URLSearchParams(location.search || '');
    TICKET = q.get('ticket') || q.get('lead') || q.get('id') || '';
    ADMIN_AMOUNT = Number(q.get('amount') || 0);
    ADMIN_DESC = q.get('desc') || '';
    try {
      if (!TICKET) TICKET = localStorage.getItem('wps_last_ticket_id') || '';
      GCLID = q.get('gclid') || localStorage.getItem('wps_lp_click_ids_v1') || '';
      var m = /gclid":"([^"]+)"/.exec(GCLID);
      GCLID = m ? m[1] : (GCLID.indexOf('{') === 0 ? '' : GCLID);
    } catch (e) {}
  }

  function paintTicket() {
    if (TICKET) {
      $('ticket-id').textContent = TICKET;
      try { localStorage.setItem('wps_last_ticket_id', TICKET); } catch (e) {}
    } else {
      $('ticket-id').textContent = 'RS-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-DEMO';
    }
    $('gclid-ref').textContent = GCLID ? GCLID : 'none (direct visit)';
    if (ADMIN_DESC) {
      var descRow = $('ticket-desc-row');
      if (descRow) {
        descRow.classList.remove('hidden');
        $('ticket-desc').textContent = ADMIN_DESC;
      }
    }
  }

  function updatePaymentMounts(amount, label) {
    var tierInfo = TIER_MAP[amount] || { paypal: 'emergency_29', coinbase: 'emergency_29', crypto: 'emergency_29', label: label };

    var ppMount = document.querySelector('[data-tpm-paypal]');
    if (ppMount) {
      ppMount.dataset.tier = tierInfo.paypal;
      ppMount.dataset.amount = String(amount);
      ppMount.dataset.label = tierInfo.label;
      ppMount.innerHTML = '';
      ppMount.dataset.ready = '';
      if (window.TPMPayPal && window.TPMPayPal.mount) window.TPMPayPal.mount(ppMount);
    }

    var cbMount = document.querySelector('[data-tpm-coinbase]');
    if (cbMount) {
      cbMount.dataset.tier = tierInfo.coinbase;
      cbMount.dataset.amount = String(amount);
      cbMount.dataset.currency = 'USD';
      cbMount.dataset.label = tierInfo.label;
      cbMount.innerHTML = '';
      cbMount.dataset.ready = '';
      if (window.TPMCoinbase && window.TPMCoinbase.mount) window.TPMCoinbase.mount(cbMount);
    }

    var csMount = document.querySelector('[data-tpm-crypto-static]');
    if (csMount) {
      csMount.dataset.tier = tierInfo.crypto;
      csMount.dataset.amount = String(amount);
      csMount.dataset.label = tierInfo.label;
      csMount.innerHTML = '';
      csMount.dataset.ready = '';
      if (window.TPMCryptoStatic && window.TPMCryptoStatic.mount) window.TPMCryptoStatic.mount(csMount);
    }

    var ppLink = $('paypal-link');
    if (ppLink) {
      ppLink.href = 'https://www.paypal.com/paypalme/RelyStackSupport/' + amount.toFixed(2) + 'USD';
    }
  }

  function paintAmount() {
    var amount = ADMIN_AMOUNT > 0 ? ADMIN_AMOUNT : Number(selected.tier);
    var label = ADMIN_AMOUNT > 0 ? (ADMIN_DESC || 'Requested by support') : selected.label;
    $('amount-due').textContent = '$' + amount.toFixed(2);
    $('amount-label').textContent = label + ' · $' + amount.toFixed(2);
    updatePaymentMounts(amount, label);
    if (LOCKED) {
      var tc = document.getElementById('tier-cards');
      if (tc) tc.style.display = 'none';
      if (!document.getElementById('admin-locked-note')) {
        var note = document.createElement('p');
        note.id = 'admin-locked-note';
        note.className = 'mt-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800';
        note.textContent = 'Amount locked by support (' + label + '). This is the only charge on this payment.';
        var holder = document.getElementById('amount-due');
        if (holder && holder.parentNode) holder.parentNode.insertBefore(note, holder.nextSibling);
      }
    }
  }

  window.pickTier = function (btn) {
    if (LOCKED) return;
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

  window.switchPaymentTab = function (method) {
    var paypalTab = $('tab-paypal');
    var coinbaseTab = $('tab-coinbase');
    var cryptoTab = $('tab-crypto');
    var paypalPanel = $('panel-paypal');
    var coinbasePanel = $('panel-coinbase');
    var cryptoPanel = $('panel-crypto');

    // reset all
    [paypalTab, coinbaseTab, cryptoTab].forEach(function (t) {
      if (!t) return;
      t.classList.remove('bg-[#FFC439]', 'bg-slate-100', 'text-slate-700');
      t.setAttribute('aria-selected', 'false');
    });
    [paypalPanel, coinbasePanel, cryptoPanel].forEach(function (p) { if (p) p.classList.add('hidden'); });

    if (method === 'paypal') {
      if (paypalTab) { paypalTab.classList.add('bg-[#FFC439]'); paypalTab.setAttribute('aria-selected', 'true'); }
      if (paypalPanel) paypalPanel.classList.remove('hidden');
    } else if (method === 'coinbase') {
      if (coinbaseTab) { coinbaseTab.classList.add('text-slate-700'); coinbaseTab.setAttribute('aria-selected', 'true'); }
      if (coinbasePanel) coinbasePanel.classList.remove('hidden');
    } else { // crypto
      if (cryptoTab) { cryptoTab.classList.add('bg-slate-100'); cryptoTab.setAttribute('aria-selected', 'true'); }
      if (cryptoPanel) cryptoPanel.classList.remove('hidden');
    }
  };

  window.simulatePayment = function () {
    var demoRef = 'DEMO-' + Math.floor(100000 + Math.random() * 900000);
    var amount = ADMIN_AMOUNT > 0 ? ADMIN_AMOUNT : Number(selected.tier);
    $('receipt-txn').textContent = demoRef + ' · ' + TICKET + ' · $' + amount.toFixed(2) +
      (GCLID ? ' · gclid ' + GCLID : '') + ' · DEMO, NOT PAID';
    $('receipt').classList.remove('hidden');
    $('receipt').scrollIntoView({ behavior: 'smooth', block: 'center' });
    showToast('Demo only — no money moved and the ticket is NOT marked paid.');

    var base = '';
    var seg = location.pathname.match(/^\/[^/]+\//);
    fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
        if (TICKET && /^WPS-/.test(TICKET)) {
          return fetch(base + '/api/tickets/' + encodeURIComponent(TICKET), {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              payment_method: 'simulated',
              demo_payment_ref: demoRef,
              demo_amount: String(amount),
              payment_request: { amount: amount, description: ADMIN_DESC || 'Requested by support', status: 'pending' },
            })
          });
        }
        if (TICKET && /^LEAD-/.test(TICKET)) {
          return fetch(base + '/api/leads/' + encodeURIComponent(TICKET), {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'qualified' })
          });
        }
      })
      .catch(function () {});
  };

  function showToast(msg) {
    var box = $('toast-container');
    var t = document.createElement('div');
    t.className = 'pointer-events-auto px-4 py-3 rounded-xl shadow-lg border-l-4 text-xs font-semibold bg-slate-900 text-white border-brand-forest fade-in';
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .25s'; setTimeout(function () { t.remove(); }, 250); }, 3200);
  }

  function boot() {
    tidyCopy();
    readParams();
    if (ADMIN_AMOUNT > 0) {
      LOCKED = true;
      selected = { tier: ADMIN_AMOUNT, label: ADMIN_DESC || 'Requested by support' };
    }
    paintTicket();
    paintAmount();
    if (!LOCKED) {
      var first = document.querySelector('.tier-card');
      if (first) window.pickTier(first);
    }
    window.switchPaymentTab('paypal');
    showToast(TICKET ? 'Ticket ' + TICKET + ' loaded' : 'Ticket reference generated');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();