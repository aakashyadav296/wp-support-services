/* Static-crypto checkout — manual verification flow.
   No Coinbase Commerce, no webhooks. You paste your wallet addresses
   into TPM_CRYPTO_CONFIG, we show QR codes + exact crypto amounts.
   Customer sends, you manually confirm in Coinbase app / block explorer. */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- config */
  var cfg = window.TPM_CRYPTO_CONFIG || {};
  var ADDRESSES = cfg.addresses || {};   // { BTC: '...', ETH: '...', USDC: '...', etc. }
  var RATES_API = cfg.ratesApi || 'https://api.coingecko.com/api/v3/simple/price?vs_currencies=usd&include_24hr_change=false';
  var TOLERANCE_PCT = cfg.tolerancePct || 2; /* % tolerance on amount */
  var BASE = (function () {
    var s = document.currentScript;
    if (!s) { for (var a = document.getElementsByTagName('script'), i = a.length - 1; i >= 0; i--) { if (/crypto-static\.js/.test(a[i].src)) { s = a[i]; break; } } }
    return s ? s.src.replace(/\/js\/crypto-static\.js.*$/, '') : '';
  })();
  var CURRENCY = cfg.currency || 'USD';

  /* Tier registry — same keys as PayPal/Coinbase Commerce */
  var TIERS = {
    emergency_29: { amount: '29.00', label: 'Emergency Fix — 30 min', description: '30-minute triage, one focused fix.' },
    audit_50:     { amount: '50.00', label: 'Speed & Security Audit', description: 'Core Web Vitals + hardening report.' },
    rescue_100:   { amount: '100.00', label: 'Priority Rescue / Care Setup', description: 'Full recovery + care plan setup.' },
    custom_quote: { amount: null, label: 'Custom Scope — Quote First', description: 'Enterprise, WooCommerce, SFMC/HubSpot/Braze, MCP/Agentic AI.' }
  };
  Object.keys(cfg.tiers || {}).forEach(function (k) { TIERS[k] = Object.assign(TIERS[k] || {}, cfg.tiers[k]); });

  /* ------------------------------------------------------------ utils */
  function $(s, root) { return (root || document).querySelector(s); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function fmtNum(n) { return Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 }); }

  /* QR code via free google chart API (no deps). Size 256px. */
  function qrUrl(data) { return 'https://chart.googleapis.com/chart?chs=256x256&cht=qr&chl=' + encodeURIComponent(data) + '&choe=UTF-8'; }

  /* Fetch live USD->crypto rates (CoinGecko, no key, generous free tier). */
  var ratesCache = null, ratesTs = 0;
  function fetchRates() {
    var now = Date.now();
    if (ratesCache && now - ratesCache.ts < 5 * 60 * 1000) return Promise.resolve(ratesCache.rates);
    return fetch(RATES_API).then(function (r) { return r.json(); }).then(function (j) {
      var rates = {};
      Object.keys(j).forEach(function (k) { if (j[k] && j[k].usd) rates[k.toUpperCase()] = j[k].usd; });
      ratesCache = { rates: rates, ts: now };
      return rates;
    }).catch(function () { return ratesCache ? ratesCache.rates : {}; });
  }

  /* Convert USD -> crypto with tolerance. */
  function convertUsd(usd, rates) {
    var out = {};
    Object.keys(ADDRESSES).forEach(function (sym) {
      var rate = rates[sym];
      if (!rate) return;
      var raw = usd / rate;
      /* Round to sensible precision per asset */
      var prec = (sym === 'BTC') ? 8 : (sym === 'ETH') ? 6 : (sym === 'USDC' || sym === 'USDT') ? 2 : 4;
      var rounded = Math.round(raw * Math.pow(10, prec)) / Math.pow(10, prec);
      var min = Math.round(usd * (100 - TOLERANCE_PCT) / 100 / rate * Math.pow(10, prec)) / Math.pow(10, prec);
      var max = Math.round(usd * (100 + TOLERANCE_PCT) / 100 / rate * Math.pow(10, prec)) / Math.pow(10, prec);
      out[sym] = { address: ADDRESSES[sym], amount: rounded, min: min, max: max, usd: usd, qr: qrUrl(ADDRESSES[sym] + '?amount=' + rounded) };
    });
    return out;
  }

  /* ------------------------------------------------------------ mount */
  function mount(element) {
    var tier = element.dataset.tier || 'emergency_29';
    var def = TIERS[tier] || TIERS.emergency_29;
    var amount = element.dataset.amount || def.amount;
    var label = element.dataset.label || def.name;
    if (element.dataset.ready) return;
    element.dataset.ready = '1';

    if (!amount || def.mode === 'quote') {
      element.appendChild(el('p', 'tpm-cs-note', 'Custom scope — request a quote.'));
      return;
    }
    if (Object.keys(ADDRESSES).length === 0) {
      element.appendChild(el('p', 'tpm-cs-note', 'Crypto addresses not configured. Contact support.'));
      return;
    }

    var box = el('div', 'tpm-cs-mount');
    var cap = el('div', 'tpm-cs-cap');
    cap.appendChild(el('strong', null, label));
    var guard = el('span', 'tpm-cs-guard');
    guard.textContent = 'Send exact crypto amount · Manual verification · 30-day money-back';
    cap.appendChild(guard);
    box.appendChild(cap);

    var holder = el('div', 'tpm-cs-holder');
    box.appendChild(holder);

    var note = el('p', 'tpm-cs-fineprint');
    note.textContent = def.description || '';
    box.appendChild(note);

    var status = el('div', 'tpm-cs-status');
    box.appendChild(status);
    element.appendChild(box);

    /* Fetch rates and render */
    status.textContent = 'Loading live rates…';
    fetchRates().then(function (rates) {
      var converted = convertUsd(Number(amount), rates);
      if (Object.keys(converted).length === 0) {
        status.textContent = 'No rates available for configured assets.';
        return;
      }
      status.textContent = '';
      var grid = el('div', 'tpm-cs-grid');
      Object.keys(converted).sort().forEach(function (sym) {
        var c = converted[sym];
        var card = el('div', 'tpm-cs-card');
        var qr = el('img', 'tpm-cs-qr');
        qr.src = c.qr; qr.alt = sym + ' QR'; qr.loading = 'lazy';
        card.appendChild(qr);
        var addr = el('div', 'tpm-cs-addr');
        addr.innerHTML = '<span class="tpm-cs-sym">' + sym + '</span> ' +
          '<code class="tpm-cs-code">' + c.address.slice(0, 12) + '…' + c.address.slice(-8) + '</code>' +
          '<button class="tpm-cs-copy" data-full="' + c.address + '" title="Copy full address">Copy</button>';
        card.appendChild(addr);
        var amt = el('div', 'tpm-cs-amt');
        amt.innerHTML = 'Send <strong>' + fmtNum(c.amount) + ' ' + sym + '</strong> ' +
          '(≈ $' + c.usd.toFixed(2) + ' USD)';
        card.appendChild(amt);
        var range = el('div', 'tpm-cs-range');
        range.textContent = 'Acceptable: ' + fmtNum(c.min) + ' – ' + fmtNum(c.max) + ' ' + sym + ' (±' + TOLERANCE_PCT + '%)';
        card.appendChild(range);
        var hint = el('p', 'tpm-cs-hint');
        hint.textContent = 'After sending, reply to the confirmation email or chat on Teams with the TXID. We verify manually and open your ticket.';
        card.appendChild(hint);
        grid.appendChild(card);
      });
      holder.appendChild(grid);

      /* Copy button handler */
      holder.addEventListener('click', function (e) {
        var btn = e.target.closest('.tpm-cs-copy');
        if (!btn) return;
        var full = btn.getAttribute('data-full');
        navigator.clipboard.writeText(full).then(function () {
          var old = btn.textContent; btn.textContent = 'Copied!'; btn.disabled = true;
          setTimeout(function () { btn.textContent = old; btn.disabled = false; }, 1500);
        });
      });
    });
  }

  /* ------------------------------------------- self-contained UI styling */
  function injectStyle() {
    if (document.getElementById('tpm-cs-css')) return;
    var css = document.createElement('style');
    css.id = 'tpm-cs-css';
    css.textContent =
      '.tpm-cs-mount{display:flex;flex-direction:column;gap:12px;max-width:520px;padding:16px 18px;border-radius:16px;' +
      'border:1px solid rgba(11,18,32,.12);background:linear-gradient(180deg,#fff,#f6f7f9);box-shadow:0 1px 2px rgba(2,6,23,.05),0 10px 30px rgba(2,6,23,.08);font:inherit;color:#0b1220}' +
      '.tpm-cs-cap{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}' +
      '.tpm-cs-cap strong{font-size:15px;font-variation-settings:"wght" 620}' +
      '.tpm-cs-guard{font-size:11.5px;color:#64748b}' +
      '.tpm-cs-holder{min-height:60px}' +
      '.tpm-cs-fineprint{margin:0;font-size:12.5px;color:#475569}' +
      '.tpm-cs-status{font-size:13px;color:#475569;min-height:1.2em}' +
      '.tpm-cs-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}' +
      '.tpm-cs-card{border:1px solid rgba(11,18,32,.12);border-radius:12px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:8px}' +
      '.tpm-cs-qr{width:120px;height:120px;margin:0 auto;border:1px solid rgba(11,18,32,.1);border-radius:8px;background:#fff}' +
      '.tpm-cs-addr{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;color:#334155}' +
      '.tpm-cs-sym{font-weight:700;color:#0D9488;text-transform:uppercase;font-size:11px}' +
      '.tpm-cs-code{font-size:11px;background:#f1f5f9;padding:2px 6px;border-radius:4px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}' +
      '.tpm-cs-copy{font-size:11px;padding:4px 8px;border-radius:6px;border:1px solid rgba(11,18,32,.18);background:#fff;color:#0D9488;cursor:pointer}' +
      '.tpm-cs-copy:hover{background:#f0fdf4}' +
      '.tpm-cs-amt{font-size:13px;color:#0b1220}' +
      '.tpm-cs-range{font-size:11px;color:#64748b}' +
      '.tpm-cs-hint{margin:0;font-size:11px;color:#64748b}' +
      '.tpm-cs-note{margin:0;padding:12px;border-radius:8px;background:#fff3cd;border:1px solid #ffeeba;color:#856404;font-size:12px}';
    document.head.appendChild(css);
  }

  injectStyle();
  window.TPMCryptoStatic = { TIERS: TIERS, mount: mount };

  function boot() {
    var nodes = document.querySelectorAll('[data-tpm-crypto-static]');
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();