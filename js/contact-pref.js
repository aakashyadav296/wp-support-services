/* ==========================================================================
   RelyStack — Preferred Contact Control
   Injects one "How should we reach you?" panel into the footer of every page,
   persists the choice, and syncs it to any existing preference field on the
   page. Self-bootstrapping: injects its own stylesheet, so one <script> tag
   is all a page needs.

   Storage key: rp_contact_pref  (value = one of the channel keys below)
   Event: 'rpcontactchange' on document.detail = { channel, label }
   ========================================================================== */
(function () {
  'use strict';
  if (window.__rpContactPrefLoaded) return;
  window.__rpContactPrefLoaded = true;

  var KEY = 'rp_contact_pref';

  var CHANNELS = [
    { key: 'telegram', label: 'Telegram', ico: telegramIco() },
    { key: 'email',   label: 'Email',     ico: emailIco() },
    { key: 'whatsapp',label: 'WhatsApp',  ico: whatsappIco() },
    { key: 'sms',     label: 'SMS',       ico: smsIco() },
    { key: 'call',    label: 'Phone call',ico: callIco() },
    { key: 'chat',    label: 'Live website chat', ico: chatIco() },
    { key: 'teams',   label: 'Microsoft Teams', ico: teamsIco() }
  ];

  /* --- inline SVG icons (24x24, stroke currentColor, no emoji) --- */
  function ico(inner) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
           'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }
  function telegramIco() { return ico('<path d="M21 4 3 11l5.5 2.5L12 18l3.5-6.5L21 4z"/><path d="M11 13.5 21 4"/>'); }
  function emailIco()   { return ico('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'); }
  function whatsappIco(){ return ico('<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L4 20l1.4-4.6A8.5 8.5 0 1 1 21 11.5z"/><path d="M9 10h6M9 13h4"/>'); }
  function smsIco()     { return ico('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h10M7 12.5h6"/>'); }
  function callIco()    { return ico('<path d="M6.5 3.5 4 6c-.6 1.2-.4 2.7.9 3.6l1.6 1.4a12 12 0 0 0 5.9 5.9l1.4-1.6c.9 1.3 2.4 1.5 3.6.9l2.5-2.5a1.8 1.8 0 0 0-2.5-2.5l-3.1 1.2a8 8 0 0 1-3.9-3.9l1.2-3.1a1.8 1.8 0 0 0-2.5-2.5z"/>'); }
  function chatIco()    { return ico('<path d="M21 12a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 15-4z"/><circle cx="9" cy="11" r="1"/><circle cx="13" cy="11" r="1"/><circle cx="17" cy="11" r="1"/>'); }
  function teamsIco()   { return ico('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 9v6M12 9v6M16 9v6"/>'); }

  /* --- stylesheet, resolved from this script's own URL (depth-safe) --- */
  function baseOf() {
    var s = document.currentScript;
    if (!s || !s.src) return '';
    return s.src.replace(/\/js\/contact-pref\.js.*$/, '');
  }
  (function addCss() {
    if (document.querySelector('link[rel="stylesheet"][href*="contact-pref.css"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = baseOf() + '/css/contact-pref.css';
    document.head.appendChild(link);
  })();

  function storageGet() {
    try { return window.localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function storageSet(v) {
    try { window.localStorage.setItem(KEY, v); } catch (e) { /* private mode */ }
  }

  /* --- theme detection: is the footer dark? --- */
  function effectiveBg(el) {
    /* walk up until an opaque background is found (footers are often transparent) */
    var node = el;
    for (var i = 0; node && i < 8; i++) {
      try {
        var bg = getComputedStyle(node).backgroundColor || '';
        var m = bg.match(/rgba?\(([^)]+)\)/);
        if (m) {
          var p = m[1].split(',').map(Number);
          var a = p.length > 3 ? p[3] : 1;
          if (a > 0.5) return { r: p[0] || 0, g: p[1] || 0, b: p[2] || 0 };
        }
      } catch (e) { /* ignore */ }
      node = node.parentElement;
    }
    return null;
  }

  function footerIsDark(el) {
    try {
      var bg = el ? effectiveBg(el) : null;
      if (!bg) {
        var body = document.body;
        bg = body ? effectiveBg(body) : null;
      }
      if (!bg) return false;
      var lum = (0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b) / 255;
      return lum < 0.45;
    } catch (e) { return false; }
  }

  function build() {
    if (document.getElementById('cp-widget')) return;
    var footerEl = document.querySelector('footer');
    var host = footerEl || document.body;
    if (!host) return;

    var wrap = document.createElement('div');
    wrap.className = 'cp-widget';
    wrap.id = 'cp-widget';
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Preferred contact method');

    var inner = document.createElement('div');
    inner.className = 'cp-inner';

    var head = document.createElement('div');
    head.className = 'cp-head';
    var title = document.createElement('h2');
    title.className = 'cp-title';
    title.textContent = 'How should we reach you?';
    var sub = document.createElement('p');
    sub.className = 'cp-sub';
    sub.textContent = 'Choose one and we will use it for your enquiries and support replies.';
    head.appendChild(title);
    head.appendChild(sub);
    inner.appendChild(head);

    var fs = document.createElement('fieldset');
    fs.className = 'cp-fieldset';
    var legend = document.createElement('legend');
    legend.className = 'cp-legend';
    legend.textContent = 'Preferred contact method';
    fs.appendChild(legend);

    var grid = document.createElement('div');
    grid.className = 'cp-grid';

    CHANNELS.forEach(function (c) {
      var lab = document.createElement('label');
      lab.className = 'cp-opt';
      var input = document.createElement('input');
      input.type = 'radio';
      input.name = 'rp_contact_pref';
      input.value = c.key;
      var icoEl = document.createElement('span');
      icoEl.className = 'cp-ico';
      icoEl.innerHTML = c.ico;
      var text = document.createElement('span');
      text.className = 'cp-text';
      text.textContent = c.label;
      var check = document.createElement('span');
      check.className = 'cp-check';
      check.setAttribute('aria-hidden', 'true');
      lab.appendChild(input);
      lab.appendChild(icoEl);
      lab.appendChild(text);
      lab.appendChild(check);
      grid.appendChild(lab);
    });
    fs.appendChild(grid);
    inner.appendChild(fs);

    var foot = document.createElement('div');
    foot.className = 'cp-foot';
    var status = document.createElement('span');
    status.className = 'cp-status';
    status.setAttribute('aria-live', 'polite');
    var reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'cp-reset';
    reset.textContent = 'Use any channel';
    reset.addEventListener('click', function () {
      CHANNELS.forEach(function (c) {
        var i = grid.querySelector('input[value="' + c.key + '"]');
        if (i) i.checked = false;
      });
      storageSet('');
      syncForms('');
      status.textContent = 'Selection cleared. You can pick any channel.';
      document.dispatchEvent(new CustomEvent('rpcontactchange', { detail: { channel: '', label: '' } }));
    });
    foot.appendChild(status);
    foot.appendChild(reset);
    inner.appendChild(foot);
    wrap.appendChild(inner);

    if (footerIsDark(footerEl)) wrap.classList.add('cp-on-dark');

    /* if the footer is inside a transformed/portaled host, still attach to body */
    host.appendChild(wrap);

    /* --- selection logic --- */
    function current() {
      var checked = grid.querySelector('input:checked');
      return checked ? checked.value : '';
    }

    function apply(label) {
      var ch = CHANNELS.filter(function (c) { return c.key === label; })[0];
      return ch ? ch.label : '';
    }

    function syncForms(value) {
      var sel = '[data-pref], input[name="preferred_channel"], input[name="contact_pref"], ' +
                'select[name="preferred_channel"], #contactPref, #preferred_channel';
      var nodes = document.querySelectorAll(sel);
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (!n) continue;
        if (n.tagName === 'SELECT') {
          for (var o = 0; o < n.options.length; o++) {
            if (n.options[o].value === value || n.options[o].textContent.toLowerCase() === apply(value).toLowerCase()) {
              n.value = n.options[o].value; break;
            }
          }
        } else if (n.type === 'radio' || n.type === 'checkbox') {
          n.checked = (n.value === value);
        } else {
          n.value = value;
        }
      }
      if (value) {
        document.documentElement.setAttribute('data-rp-contact', value);
      } else {
        document.documentElement.removeAttribute('data-rp-contact');
      }
    }

    grid.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || t.name !== 'rp_contact_pref') return;
      var v = t.value;
      storageSet(v);
      syncForms(v);
      var status = wrap.querySelector('.cp-status');
      if (status) status.textContent = 'Saved — we will reach you by ' + apply(v) + '.';
      document.dispatchEvent(new CustomEvent('rpcontactchange', { detail: { channel: v, label: apply(v) } }));
    });

    var saved = storageGet();
    if (saved && CHANNELS.some(function (c) { return c.key === saved; })) {
      var pre = grid.querySelector('input[value="' + saved + '"]');
      if (pre) pre.checked = true;
      syncForms(saved);
    }

    /* expose for the lead/ticket pipeline and other scripts */
    window.RelyStackContact = {
      get: function () { return current(); },
      label: function () { return apply(current()); },
      set: function (k) {
        var i = grid.querySelector('input[value="' + k + '"]');
        if (!i) return false;
        i.checked = true;
        storageSet(k);
        syncForms(k);
        var status = wrap.querySelector('.cp-status');
        if (status) status.textContent = 'Saved — we will reach you by ' + apply(k) + '.';
        document.dispatchEvent(new CustomEvent('rpcontactchange', { detail: { channel: k, label: apply(k) } }));
        return true;
      },
      clear: function () {
        CHANNELS.forEach(function (c) { var i = grid.querySelector('input[value="' + c.key + '"]'); if (i) i.checked = false; });
        storageSet('');
        syncForms('');
      },
      channels: CHANNELS.map(function (c) { return { key: c.key, label: c.label }; })
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();