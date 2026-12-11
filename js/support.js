/* RelyStack — live chat + ticketing UI.
   Dual-mode: on the Docker origin it talks to wp-support-api; on static
   GitHub Pages (no backend) it degrades to real Microsoft Teams handoff with
   a locally saved transcript. There is NO dead-end error message. */
(function () {
  'use strict';

  var BASE = (function () {
      var s = document.currentScript;
      if (!s) { for (var a = document.getElementsByTagName('script'), i = a.length - 1; i >= 0; i--) { if (/support\.js/.test(a[i].src)) { s = a[i]; break; } } }
      return s ? s.src.replace(/\/js\/support\.js.*$/, '') : '';
    })();
    /* Public-origin API routing: the ticket desk API lives on the private Docker
       host. On static origins (GitHub Pages) api-base.json points at the public
       tunnel; local origins (:8088/:8090/localhost) keep the same-origin API. */
    var API = null, apiResolving = null;
    function isLocalOrigin() {
      return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ||
             location.port === '8088' || location.port === '8090';
    }
    function resolveApi() {
      if (API) return Promise.resolve(API);
      if (apiResolving) return apiResolving;
      if (isLocalOrigin()) { API = BASE + '/api'; return Promise.resolve(API); }
      var seg = location.pathname.match(/^\/[^/]+\//);
      apiResolving = (function () {
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var t = ctl ? setTimeout(function () { ctl.abort(); }, 3000) : null;
      return fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .finally(function () { if (t) clearTimeout(t); });
    })()
        .then(function (r) { if (!r.ok) throw new Error('no api-base.json'); return r.json(); })
        .then(function (j) {
          if (!j || !j.api_base) throw new Error('api_base missing');
          API = String(j.api_base).replace(/\/+$/, '') + '/api';
          return API;
        })
        .catch(function () { API = BASE + '/api'; return API; });
      return apiResolving;
    }
    function api(path, opts, ms) {
      return resolveApi().then(function (base) {
        var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 3500) : null;
        return fetch(base + path, Object.assign({ headers: { 'Content-Type': 'application/json' },
          signal: ctl ? ctl.signal : undefined }, opts || {}))
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .finally(function () { if (timer) clearTimeout(timer); });
      });
    }
  var TEAMS_CHAT = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
  var TEAMS_CALL = 'https://teams.microsoft.com/l/call/0/0?users=aakashyadav2963@gmail.com';
  var EMAIL = 'aakashyadav2963@gmail.com';
  var mode = 'checking';
  var transcriptKey = 'wps_transcript';

  function $(s, root) { return (root || document).querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  /* ONE identity across analytics + chat: the durable a_vid (localStorage),
     falling back to the wps_vid cookie the API sets — the same keys the
     analytics tracker uses. The server therefore joins the visitor's page
     trail (every page this cookie has read) to the chat conversation. */
  function session() {
    var s = null;
    try { s = localStorage.getItem('a_vid') || null; } catch (e) {}
    if (!s) {
      try {
        var m = document.cookie.match(/(?:^|; )wps_vid=([^;]*)/);
        s = m ? decodeURIComponent(m[1]) : null;
      } catch (e2) {}
    }
    if (!s) {
      s = 'v_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem('a_vid', s); } catch (e3) {}
      try { document.cookie = 'wps_vid=' + s + ';path=/;max-age=31536000;samesite=Lax'; } catch (e4) {}
    }
    return s;
  }
  function localPush(rec) {
    try {
      var all = JSON.parse(localStorage.getItem(transcriptKey) || '[]');
      all.push(rec); if (all.length > 60) all = all.slice(-60);
      localStorage.setItem(transcriptKey, JSON.stringify(all));
    } catch (e) {}
  }
  function localAll() {
    try { return JSON.parse(localStorage.getItem(transcriptKey) || '[]'); } catch (e) { return []; }
  }
  function teamsWith(text) {
    return TEAMS_CHAT + '&message=' + encodeURIComponent(String(text || '').slice(0, 900));
  }
  function copy(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        var p = navigator.clipboard.writeText(text);
        if (p && p.catch) p.catch(function () {});
      }
      else {
        var ta = document.createElement('textarea'); ta.value = text;
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      }
    } catch (e) {}
  }
  function detectMode() {
    /* Probe the real API instead of hard-coding handoff on static hosts:
       resolveApi() handles local origins (same-origin) AND static/Pages
       origins (api-base.json -> Cloudflare tunnel). Only an actual failure
       falls back to Teams handoff. (file:// has no API by definition.) */
    if (location.protocol === 'file:') {
      mode = 'handoff';
      return Promise.resolve(null);
    }
    return api('/config', {}, 4000)
      .then(function (c) { mode = 'live'; return c || {}; })
      .catch(function () { mode = 'handoff'; return null; });
  }

  function buildWidget(cfg) {
    if ($('#wps-chat')) return;
    var root = el('div'); root.id = 'wps-chat';

    var launch = el('button', 'wps-launch');
    launch.type = 'button'; launch.id = 'wps-launch';
    launch.setAttribute('aria-label', 'Open live chat');
    launch.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.7 9.7 0 0 1-4-.8L3 21l1.9-4.5A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/></svg>';
    var dot = el('span', 'wps-dot'); launch.appendChild(dot);

    var panel = el('div', 'wps-panel'); panel.id = 'wps-panel';
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Live support chat');
    var head = el('div', 'wps-head');
    var title = el('div', 'wps-title');
    title.innerHTML = '<strong>Live Support</strong><small id="wps-presence">Connecting…</small>';
    var close = el('button', 'wps-close', '\u00d7'); close.type = 'button';
    close.setAttribute('aria-label', 'Close chat');
    head.appendChild(title); head.appendChild(close);

    var banner = el('div', 'wps-mode wps-mode-hidden'); banner.id = 'wps-mode';
    var body = el('div', 'wps-messages'); body.id = 'wps-messages';
    var sys = el('div', 'wps-bubble wps-bubble-bot');
    sys.textContent = 'Hi! Tell us what is happening with your WordPress site. A specialist replies here or on Microsoft Teams.';
    body.appendChild(sys);

    var teams = el('div', 'wps-teams');
    var aChat = el('a', 'wps-teams-btn', 'Chat on Teams');
    aChat.href = (cfg && cfg.teams_chat) || TEAMS_CHAT; aChat.target = '_blank'; aChat.rel = 'noopener';
    var aCall = el('a', 'wps-teams-btn wps-teams-btn-alt', 'Call on Teams');
    aCall.href = (cfg && cfg.teams_call) || TEAMS_CALL; aCall.target = '_blank'; aCall.rel = 'noopener';
    teams.appendChild(aChat); teams.appendChild(aCall);

    var form = el('form', 'wps-form');
    var input = el('input', 'wps-input'); input.type = 'text';
    input.placeholder = 'Type your message...'; input.maxLength = 1500; input.required = true;
    input.setAttribute('aria-label', 'Your message');
    var send = el('button', 'wps-send', 'Send'); send.type = 'submit';
    form.appendChild(input); form.appendChild(send);

    var foot = el('div', 'wps-foot');
    var tLink = el('a', '', 'Open a support ticket'); tLink.href = '#wps-ticket-form';
    foot.appendChild(tLink);

    panel.appendChild(head); panel.appendChild(banner); panel.appendChild(body);
    panel.appendChild(teams); panel.appendChild(form); panel.appendChild(foot);
    root.appendChild(panel); root.appendChild(launch);
    document.body.appendChild(root);

    /* ── proactive Sales God invite (the bot speaks FIRST) ─────────────────
       A visitor who never opens the widget is still worth engaging: after
       INVITE_DELAY_MS on the page (or 55% scroll, whichever comes first), we
       ask the server for an opener built from THIS visitor's page + language
       persona and show it as a dismissible bubble. "Yes" opens the panel and
       seeds the first visitor message, so the normal 3-minute ladder takes
       over from there. Once per visitor (server-side 12h gate + local flag). */
    var INVITE_DELAY_MS = 45000;
    var inviteBubble = el('div', 'wps-invite');
    inviteBubble.style.display = 'none';
    inviteBubble.setAttribute('role', 'status');
    root.appendChild(inviteBubble);
    var inviteDone = false;
    function dismissInvite() {
      inviteBubble.style.display = 'none';
      try { localStorage.setItem('wps_invite_dismissed_' + session(), '1'); } catch (e) {}
    }
    function showInvite(opener) {
      if (inviteDone) return;
      inviteDone = true;
      inviteBubble.innerHTML = '';
      inviteBubble.appendChild(el('p', 'wps-invite-text', opener));
      var row = el('div', 'wps-invite-actions');
      var yes = el('button', 'wps-invite-yes', 'Yes, I need help');
      var no = el('button', 'wps-invite-no', 'No thanks');
      yes.type = 'button'; no.type = 'button';
      yes.addEventListener('click', function () {
        var q = input; /* the panel's message input */
        inviteBubble.style.display = 'none';
        open(true);
        if (q && !q.value) {
          q.value = 'Yes please — I could use a hand.';
          q.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (form.requestSubmit) form.requestSubmit();
      });
      no.addEventListener('click', dismissInvite);
      row.appendChild(yes); row.appendChild(no);
      inviteBubble.appendChild(row);
      inviteBubble.style.display = 'block';
    }
    function requestInvite() {
      if (inviteDone) return;
      try { if (localStorage.getItem('wps_invite_dismissed_' + session())) { inviteDone = true; return; } } catch (e) {}
      var t0 = Date.now();
      api('/chat/invite', { method: 'POST', body: JSON.stringify({
        session: session(), page: location.href,
        lang: navigator.language || '', tz: (Intl && Intl.DateTimeFormat) ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''
      }) }, 8000)
        .then(function (d) { if (d && d.text) showInvite(d.text); })
        .catch(function () {});
    }
    /* only in live mode: an invite the API cannot answer would be a lie */
    if (mode === 'live') {
      setTimeout(function () { if (!panel.classList.contains('wps-open') && !inviteDone) requestInvite(); }, INVITE_DELAY_MS);
      var scrolled = false;
      window.addEventListener('scroll', function () {
        if (scrolled || inviteDone || panel.classList.contains('wps-open')) return;
        var h = document.documentElement;
        if ((window.scrollY || 0) / Math.max(1, (h.scrollHeight - h.clientHeight)) > 0.55) {
          scrolled = true;
          if (!panel.classList.contains('wps-open')) requestInvite();
        }
      }, { passive: true });
    }

    function setMode() {
      var p = $('#wps-presence');
      if (mode === 'live') {
        if (p) p.textContent = (cfg && cfg.agent_online) ? 'Online now · typical reply ' + (cfg && cfg.response_minutes ? cfg.response_minutes : 3) + ' min' : 'Typical reply: ' + (cfg && cfg.response_minutes ? cfg.response_minutes : 3) + ' min';
        dot.classList.add('wps-online'); banner.classList.add('wps-mode-hidden');
      } else {
        if (p) p.textContent = 'Teams handoff · 24/7';
        dot.classList.add('wps-online');
        banner.className = 'wps-mode';
        banner.innerHTML = '<strong>Public site — Teams handoff.</strong> Messages are saved here and opened in Microsoft Teams so a real engineer replies instantly.';
      }
    }
    setMode();

    var poll = null;
    function open(on) {
      panel.classList.toggle('wps-open', !!on);
      launch.classList.toggle('wps-hidden', !!on);
      if (on) { input.focus(); loadMessages(); if (!poll && mode === 'live') poll = setInterval(loadMessages, 4000); }
      else if (poll) { clearInterval(poll); poll = null; }
    }
    launch.addEventListener('click', function () { open(true); });
    document.querySelectorAll('.wps-open-chat').forEach(function (b) { b.addEventListener('click', function () { open(true); }); });
    close.addEventListener('click', function () { open(false); });
    tLink.addEventListener('click', function () { open(false); });

    function bubble(msg) {
      var b = el('div', 'wps-bubble ' + (msg.from === 'visitor' ? 'wps-bubble-me' : 'wps-bubble-bot'));
      b.textContent = msg.text;
      var t = el('small', 'wps-time', new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      b.appendChild(t); body.appendChild(b); body.scrollTop = body.scrollHeight;
    }
    function handoff(text) {
      copy(text);
      var b = el('div', 'wps-bubble wps-bubble-bot');
      b.appendChild(el('strong', '', 'Message saved.'));
      b.appendChild(el('br'));
      b.appendChild(document.createTextNode('Your message was copied. Continue in Microsoft Teams so an engineer can reply right now.'));
      var row = el('div', 'wps-handoff');
      var go = el('a', 'wps-handoff-btn', 'Open in Teams →');
      go.href = teamsWith(text); go.target = '_blank'; go.rel = 'noopener';
      var call = el('a', 'wps-handoff-btn alt', 'Call instead');
      call.href = TEAMS_CALL; call.target = '_blank'; call.rel = 'noopener';
      row.appendChild(go); row.appendChild(call); b.appendChild(row);
      body.appendChild(b); body.scrollTop = body.scrollHeight;
      localPush({ from: 'visitor', text: text, ts: new Date().toISOString(), mode: 'handoff' });
    }
    function loadMessages() {
      if (mode === 'handoff') {
        var saved = localAll().filter(function (m) { return m.from === 'visitor'; });
        if (saved.length) {
          body.innerHTML = ''; body.appendChild(sys);
          saved.slice(-12).forEach(function (m) { bubble({ from: 'visitor', text: m.text, ts: m.ts }); });
        }
        return;
      }
      api('/chat?session=' + encodeURIComponent(session()))
        .then(function (d) { if (!d.messages || !d.messages.length) return; body.innerHTML = ''; d.messages.forEach(bubble); })
        .catch(function () {});
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      bubble({ from: 'visitor', text: text, ts: new Date().toISOString() });
      if (mode === 'handoff') { handoff(text); return; }
      api('/chat', { method: 'POST', body: JSON.stringify({ session: session(), name: 'Website visitor', message: text, page: location.href, lang: navigator.language || '', tz: (Intl && Intl.DateTimeFormat) ? Intl.DateTimeFormat().resolvedOptions().timeZone : '' }) })
        .then(function (d) { if (d.messages && d.messages.length) { body.innerHTML = ''; d.messages.forEach(bubble); } })
        .catch(function () { mode = 'handoff'; setMode(); handoff(text); });
    });
  }

  function wireTicketForm() {
    var form = $('#wps-ticket-form');
    if (!form || form.dataset.wired) return;
    form.dataset.wired = '1';
    var out = $('#wps-ticket-result');
    function localTicket(data) {
      var n = 1;
      try {
        var prev = JSON.parse(localStorage.getItem('wps_tickets') || '[]');
        n = prev.length + 1; prev.push(data); localStorage.setItem('wps_tickets', JSON.stringify(prev));
      } catch (e) {}
      var d = new Date();
      return 'WPS-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-L' + String(n).padStart(3, '0');
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (out) { out.textContent = 'Submitting...'; out.className = 'wps-result pending'; }
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
      /* one-field forms: the issue textarea IS the request — derive the
         subject line from it so the API and Teams handoff keep working */
      if (!data.subject) data.subject = (data.description || data.message || 'Support request').slice(0, 80);
      if (!data.description) data.description = data.subject;
      var summary = 'Support request: ' + (data.subject || '') + '\nPriority: ' + (data.priority || 'normal') +
        '\nFrom: ' + (data.name || '') + ' <' + (data.email || '') + '>\nSite: ' + (data.site_url || '-') +
        '\n\n' + (data.description || '');
      function handoffResult(id) {
        if (!out) return;
        out.className = 'wps-result ok'; out.innerHTML = '';
        out.appendChild(el('strong', '', 'Ticket ' + id + ' saved.'));
        out.appendChild(el('br'));
        out.appendChild(document.createTextNode('Public site mode — send it to an engineer on Teams or by email. '));
        var a = el('a', '', 'Open Teams'); a.href = teamsWith(summary); a.target = '_blank'; a.rel = 'noopener';
        out.appendChild(a); out.appendChild(document.createTextNode(' · '));
        var m = el('a', '', 'Email'); m.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Ticket ' + id + ': ' + (data.subject || '')) + '&body=' + encodeURIComponent(summary);
        out.appendChild(m);
        form.reset(); copy(summary);
      }
      api('/tickets', { method: 'POST', body: JSON.stringify(data) })
        .then(function (d) {
          if (!d.ticket) throw new Error('no ticket');
          if (out) {
            out.className = 'wps-result ok'; out.innerHTML = '';
            out.appendChild(el('strong', '', 'Ticket ' + d.ticket.id + ' created.'));
            out.appendChild(el('br'));
            out.appendChild(document.createTextNode('We will email ' + d.ticket.email + '. Need help now? '));
            var a = el('a', '', 'Chat on Teams'); a.href = d.teams_chat || TEAMS_CHAT; a.target = '_blank'; a.rel = 'noopener';
            out.appendChild(a);
          }
          form.reset();
        })
        .catch(function () { mode = 'handoff'; handoffResult(localTicket(data)); });
    });
  }

  function wireAdmin() {
    var list = $('#wps-ticket-list');
    if (!list) return;
    function render() {
      api('/tickets').then(function (d) {
        list.innerHTML = '';
        if (!d.tickets || !d.tickets.length) { list.appendChild(el('p', '', 'No tickets yet.')); return; }
        d.tickets.forEach(function (t) {
          var card = el('div', 'wps-ticket');
          var h = el('div', 'wps-ticket-head');
          h.appendChild(el('strong', '', t.id + ' - ' + t.subject));
          h.appendChild(el('span', 'wps-badge wps-' + t.status, t.status.replace('_', ' ')));
          var meta = el('div', 'wps-ticket-meta', t.name + ' <' + t.email + '> \u00b7 ' + t.priority + ' \u00b7 ' + new Date(t.ts).toLocaleString());
          var desc = el('div', 'wps-ticket-desc', t.description);
          var sel = el('select', 'wps-status');
          ['open', 'in_progress', 'resolved', 'closed'].forEach(function (s) {
            var o = el('option', '', s.replace('_', ' ')); o.value = s;
            if (s === t.status) o.selected = true; sel.appendChild(o);
          });
          sel.addEventListener('change', function () {
            api('/tickets/' + encodeURIComponent(t.id), { method: 'PATCH', body: JSON.stringify({ status: sel.value }) })
              .then(render).catch(function () {});
          });
          card.appendChild(h); card.appendChild(meta); card.appendChild(desc); card.appendChild(sel);
          list.appendChild(card);
        });
      }).catch(function () {
        list.textContent = 'Public site mode: the live ticket queue lives in the Docker console. Open the local site for the live queue.';
      });
    }
    render(); setInterval(render, 30000);
  }

  function init() {
    detectMode().then(function (c) {
      buildWidget(c); wireTicketForm(); wireAdmin();
      document.documentElement.setAttribute('data-wps-mode', mode);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
