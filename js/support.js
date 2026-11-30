/* WP Support Pro — live chat + ticketing UI.
   Talks to the wp-support-api container through nginx at /wp-support/api/.
   If the API is unreachable (e.g. static GitHub Pages), every action falls
   back to the real Microsoft Teams chat/call links — no dead buttons. */
(function () {
  'use strict';

  var API = (function(){var s=document.currentScript;if(!s){for(var a=document.getElementsByTagName('script'),i=a.length-1;i>=0;i--){if(/support\.js/.test(a[i].src)){s=a[i];break;}}}var b=s?s.src.replace(/\/js\/support\.js.*$/,''):'';return b+'/api';})();
  var TEAMS_CHAT = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
  var TEAMS_CALL = 'https://teams.microsoft.com/l/call/0/0?users=aakashyadav2963@gmail.com';
  var EMAIL = 'aakashyadav2963@gmail.com';
  var cfg = { teams_chat: TEAMS_CHAT, teams_call: TEAMS_CALL, email: EMAIL, agent_online: true };

  function $(s, root) { return (root || document).querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function session() {
    var s = null;
    try { s = localStorage.getItem('wps_session'); } catch (e) {}
    if (!s) {
      s = 'site-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      try { localStorage.setItem('wps_session', s); } catch (e) {}
    }
    return s;
  }
  function api(path, opts) {
    return fetch(API + path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }

  function buildWidget() {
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
    title.innerHTML = '<strong>Live Support</strong><small id="wps-presence">Typical reply: 12 min</small>';
    var close = el('button', 'wps-close', '\u00d7'); close.type = 'button';
    close.setAttribute('aria-label', 'Close chat');
    head.appendChild(title); head.appendChild(close);

    var body = el('div', 'wps-messages'); body.id = 'wps-messages';
    var sys = el('div', 'wps-bubble wps-bubble-bot');
    sys.textContent = 'Hi! Tell us what is happening with your WordPress site. ' +
      'For an instant human reply, you can also chat or call us on Microsoft Teams.';
    body.appendChild(sys);

    var teams = el('div', 'wps-teams');
    var aChat = el('a', 'wps-teams-btn', 'Chat on Teams');
    aChat.href = TEAMS_CHAT; aChat.target = '_blank'; aChat.rel = 'noopener';
    var aCall = el('a', 'wps-teams-btn wps-teams-btn-alt', 'Call on Teams');
    aCall.href = TEAMS_CALL; aCall.target = '_blank'; aCall.rel = 'noopener';
    teams.appendChild(aChat); teams.appendChild(aCall);

    var form = el('form', 'wps-form');
    var input = el('input', 'wps-input'); input.type = 'text';
    input.placeholder = 'Type your message...'; input.maxLength = 1500; input.required = true;
    input.setAttribute('aria-label', 'Your message');
    var send = el('button', 'wps-send', 'Send'); send.type = 'submit';
    form.appendChild(input); form.appendChild(send);

    var foot = el('div', 'wps-foot');
    var tLink = el('a', '', 'Open a support ticket');
    tLink.href = '#wps-ticket-form';
    foot.appendChild(tLink);

    panel.appendChild(head); panel.appendChild(body); panel.appendChild(teams);
    panel.appendChild(form); panel.appendChild(foot);
    root.appendChild(panel); root.appendChild(launch);
    document.body.appendChild(root);

    var poll = null;
    function open(on) {
      panel.classList.toggle('wps-open', !!on);
      launch.classList.toggle('wps-hidden', !!on);
      if (on) {
        input.focus(); loadMessages();
        if (!poll) poll = setInterval(loadMessages, 4000);
      } else if (poll) { clearInterval(poll); poll = null; }
    }
    launch.addEventListener('click', function () { open(true); });
    document.querySelectorAll('.wps-open-chat').forEach(function (b) {
      b.addEventListener('click', function () { open(true); });
    });
    close.addEventListener('click', function () { open(false); });
    tLink.addEventListener('click', function () { open(false); });

    function bubble(msg) {
      var b = el('div', 'wps-bubble ' + (msg.from === 'visitor' ? 'wps-bubble-me' : 'wps-bubble-bot'));
      b.textContent = msg.text;
      var t = el('small', 'wps-time', new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      b.appendChild(t);
      body.appendChild(b);
      body.scrollTop = body.scrollHeight;
    }
    function loadMessages() {
      api('/chat?session=' + encodeURIComponent(session()))
        .then(function (d) {
          if (!d.messages || !d.messages.length) return;
          body.innerHTML = '';
          d.messages.forEach(bubble);
        })
        .catch(function () { /* offline: Teams links above remain usable */ });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      bubble({ from: 'visitor', text: text, ts: new Date().toISOString() });
      api('/chat', {
        method: 'POST',
        body: JSON.stringify({ session: session(), name: 'Website visitor', message: text }),
      }).then(function (d) {
        if (d.messages && d.messages.length) {
          body.innerHTML = '';
          d.messages.forEach(bubble);
        }
      }).catch(function () {
        bubble({ from: 'bot', text: 'Could not reach the chat service. Please use the Teams buttons above or email ' + EMAIL + '.', ts: new Date().toISOString() });
      });
    });

    api('/config').then(function (c) {
      cfg = Object.assign(cfg, c);
      aChat.href = c.teams_chat || TEAMS_CHAT;
      aCall.href = c.teams_call || TEAMS_CALL;
      dot.classList.toggle('wps-online', !!c.agent_online);
      var p = $('#wps-presence');
      if (p) p.textContent = c.agent_online ? 'Online now \u00b7 typical reply 12 min' : 'Typical reply: 12 min';
    }).catch(function () {});
  }

  function wireTicketForm() {
    var form = $('#wps-ticket-form');
    if (!form || form.dataset.wired) return;
    form.dataset.wired = '1';
    var out = $('#wps-ticket-result');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (out) { out.textContent = 'Submitting...'; out.className = 'wps-result pending'; }
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
      api('/tickets', { method: 'POST', body: JSON.stringify(data) })
        .then(function (d) {
          if (!d.ticket) throw new Error('no ticket returned');
          if (out) {
            out.className = 'wps-result ok';
            out.innerHTML = '';
            out.appendChild(el('strong', '', 'Ticket ' + d.ticket.id + ' created.'));
            out.appendChild(el('br'));
            out.appendChild(document.createTextNode('We will email ' + d.ticket.email + '. Need help now? '));
            var a = el('a', '', 'Chat on Teams');
            a.href = d.tickets_chat || d.teams_chat || TEAMS_CHAT; a.target = '_blank'; a.rel = 'noopener';
            out.appendChild(a);
          }
          form.reset();
        })
        .catch(function (err) {
          if (out) {
            out.className = 'wps-result err';
            out.textContent = 'Could not submit (' + err.message + '). Email ' + EMAIL + ' or use the Teams chat button.';
          }
        });
    });
  }

  function wireAdmin() {
    var list = $('#wps-ticket-list');
    if (!list) return;
    function render() {
      api('/tickets').then(function (d) {
        list.innerHTML = '';
        if (!d.tickets || !d.tickets.length) {
          list.appendChild(el('p', '', 'No tickets yet.'));
          return;
        }
        d.tickets.forEach(function (t) {
          var card = el('div', 'wps-ticket');
          var h = el('div', 'wps-ticket-head');
          h.appendChild(el('strong', '', t.id + ' \u2014 ' + t.subject));
          h.appendChild(el('span', 'wps-badge wps-' + t.status, t.status.replace('_', ' ')));
          var meta = el('div', 'wps-ticket-meta', t.name + ' <' + t.email + '> \u00b7 ' + t.priority + ' \u00b7 ' + new Date(t.ts).toLocaleString());
          var desc = el('div', 'wps-ticket-desc', t.description);
          var sel = el('select', 'wps-status');
          ['open', 'in_progress', 'resolved', 'closed'].forEach(function (s) {
            var o = el('option', '', s.replace('_', ' ')); o.value = s;
            if (s === t.status) o.selected = true;
            sel.appendChild(o);
          });
          sel.addEventListener('change', function () {
            api('/tickets/' + encodeURIComponent(t.id), { method: 'PATCH', body: JSON.stringify({ status: sel.value }) })
              .then(render).catch(function () {});
          });
          card.appendChild(h); card.appendChild(meta); card.appendChild(desc); card.appendChild(sel);
          list.appendChild(card);
        });
      }).catch(function () {
        list.textContent = 'Ticket service unavailable. The site is likely running on static hosting without the API container.';
      });
    }
    render();
    setInterval(render, 30000);
  }

  function init() { buildWidget(); wireTicketForm(); wireAdmin(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
