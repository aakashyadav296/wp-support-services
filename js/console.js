/* Support desk console — binds to the real wp-support-api.
   Live on the Docker origin (:8088). Static hosts degrade to Teams/email + local save. */
(function () {
  'use strict';
  var BASE = (function () {
    var s = document.currentScript;
    if (!s) { for (var a = document.getElementsByTagName('script'), i = a.length - 1; i >= 0; i--) { if (/console\.js/.test(a[i].src)) { s = a[i]; break; } } }
    return s ? s.src.replace(/\/js\/console\.js.*$/, '') : '';
  })();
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
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 6000) : null;
      return fetch(base + path, Object.assign({ headers: { 'Content-Type': 'application/json' },
        signal: ctl ? ctl.signal : undefined }, opts || {}))
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .finally(function () { if (timer) clearTimeout(timer); });
    });
  }
  var TEAMS_CHAT = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
  var TEAMS_CALL = 'https://teams.microsoft.com/l/call/0/0?users=aakashyadav2963@gmail.com';
  var EMAIL = 'aakashyadav2963@gmail.com';
  var STATIC = /github\.io$/.test(location.hostname) || location.protocol === 'file:' ||
               (location.port && location.port !== '8088');

  var state = { tickets: [], sessions: [], stats: null, cfg: null, filter: 'all', query: '', claimEmail: '', claimed: false, claimAttempted: false,
                drafts: {}, live: false, busy: false };
  var STATUS_LABEL = { open: 'New', in_progress: 'Working on it', resolved: 'Fixed', closed: 'Closed' };
  var PRIORITY_LABEL = { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text; // textContent everywhere: user input is never HTML
    return n;
  }
  function fmt(ts) {
    try { return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ts || ''; }
  }
  function teamsWith(text) { return TEAMS_CHAT + '&message=' + encodeURIComponent(String(text || '').slice(0, 900)); }
  function toast(msg, kind) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.className = 'toast show' + (kind === 'err' ? ' err' : (kind === 'ok' ? ' ok' : ''));
    clearTimeout(t._timer); t._timer = setTimeout(function () { t.className = 'toast'; }, 3600);
  }
  function localSave(key, rec) {
    try { var a = JSON.parse(localStorage.getItem(key) || '[]'); a.push(rec); localStorage.setItem(key, JSON.stringify(a)); } catch (e) {}
  }
  function summaryOf(d) {
    return 'Support request: ' + (d.subject || '') + '\nPriority: ' + (d.priority || 'normal') +
      '\nFrom: ' + (d.name || '') + ' <' + (d.email || '') + '>\nSite: ' + (d.site_url || '-') +
      '\n\n' + (d.description || '');
  }

  function setStatus(kind, text) {
      var s = $('desk-status'); if (!s) return;
      s.className = 'desk-status ' + kind; s.innerHTML = '';
      s.appendChild(el('span', 'dot')); s.appendChild(document.createTextNode(text));
    }
    /* ensureNodes: the form/banner/toast hooks must exist or submit feedback dies
       silently (msg.className on null = TypeError, user sees nothing happen).
       Self-heal: create any missing node once, before any handler runs. */
    function ensureNodes() {
      if (!$('toast')) { var t = el('div', 'toast'); t.id = 'toast'; document.body.appendChild(t); }
      var form = $('console-ticket-form');
      if (form && !$('form-msg')) {
        var m = el('div', 'form-msg'); m.id = 'form-msg'; form.appendChild(m);
      }
      if (!$('mode-banner')) {
        var b = el('div', 'banner hidden'); b.id = 'mode-banner';
        var main = document.querySelector('main') || document.body;
        main.insertBefore(b, main.firstChild);
      }
    }
  function setBanner(kind, title, body, links) {
    var b = $('mode-banner'); if (!b) return;
    b.className = 'banner'; b.innerHTML = '';
    b.appendChild(el('span', 'tag', kind));
    var d = el('div'); d.appendChild(el('b', '', title)); d.appendChild(document.createTextNode(body + ' '));
    (links || []).forEach(function (l, i) {
      if (i) d.appendChild(document.createTextNode(' · '));
      var a = el('a', '', l[0]); a.href = l[1];
      if (l[1].indexOf('http') === 0) { a.target = '_blank'; a.rel = 'noopener'; }
      d.appendChild(a);
    });
    b.appendChild(d);
  }

  function renderStats() {
    if (!$('stat-open')) return;   // client portal: site-wide stats are admin-only
    var s = state.stats || {}; var by = s.by_status || {};
    var vals = [by.open || 0, by.in_progress || 0, by.resolved || 0, s.tickets || 0];
    ['stat-open', 'stat-progress', 'stat-resolved', 'stat-total'].forEach(function (id, i) {
      var n = $(id); if (n) { n.textContent = String(vals[i]); n.setAttribute('data-count', vals[i]); }
    });
    var sub = $('queue-sub');
    if (sub) sub.textContent = (s.tickets || 0) + ' request' + ((s.tickets || 0) === 1 ? '' : 's') + ' in total. Newest first.';
  }

  function renderTickets() {
    var box = $('console-tickets'); if (!box) return;
    var q = state.query.trim().toLowerCase();
    var claim = state.claimEmail.trim().toLowerCase();
    if (!claim) {
      box.innerHTML = '';
      if (state.claimAttempted) {
        var g = el('div', 'empty empty--compact');
        g.appendChild(el('strong', '', 'Enter your email above'));
        g.appendChild(document.createTextNode('Your requests appear here once we match the address you used.'));
        box.appendChild(g);
      }
      return;
    }
    var list = state.tickets.filter(function (t) {
      if ((t.email || '').trim().toLowerCase() !== claim) return false;
      if (state.filter !== 'all' && t.status !== state.filter) return false;
      if (!q) return true;
      return (t.subject + ' ' + t.name + ' ' + t.email + ' ' + (t.description || '') + ' ' + t.id)
        .toLowerCase().indexOf(q) >= 0;
    });
    box.innerHTML = '';
    if (!list.length) {
      var e = el('div', 'empty empty--compact');
      e.appendChild(el('strong', '', state.tickets.length ? 'No requests match.' : 'No requests here yet.'));
      e.appendChild(document.createTextNode(state.tickets.length
        ? ' Try a different word or choose "All" above.'
        : ' When you file a request with this email address it appears here.'));
      box.appendChild(e); return;
    }
    list.forEach(function (t) {
      var card = el('div', 'ticket-card');
      var top = el('div', 'tc-top');
      var left = el('div');
      left.appendChild(el('div', 'tc-id', t.id + ' · ' + fmt(t.ts)));
      left.appendChild(el('div', 'tc-subject', t.subject));
      var chips = el('div', 'chips');
      chips.appendChild(el('span', 'chip ' + t.status, STATUS_LABEL[t.status] || t.status));
      chips.appendChild(el('span', 'chip ' + t.priority, PRIORITY_LABEL[t.priority] || t.priority));
      left.appendChild(chips);
      top.appendChild(left);
      var meta = el('div', 'tc-meta');
      meta.appendChild(document.createTextNode((t.name || 'Visitor') + ' · '));
      var mail = el('a', '', t.email); mail.href = 'mailto:' + t.email; meta.appendChild(mail);
      if (t.site_url) { meta.appendChild(el('br')); meta.appendChild(document.createTextNode('Site: '));
        var sl = el('a', '', t.site_url); sl.href = /^https?:/.test(t.site_url) ? t.site_url : 'https://' + t.site_url;
        sl.target = '_blank'; sl.rel = 'noopener'; meta.appendChild(sl); }
      top.appendChild(meta);
      card.appendChild(top);
      var desc = el('div', 'tc-desc clamp', t.description || '(no details)');
      card.appendChild(desc);
      if ((t.description || '').length > 110) {
        var more = el('button', 'tc-more', 'Show all'); more.type = 'button';
        more.addEventListener('click', function () {
          var clamped = desc.classList.toggle('clamp'); more.textContent = clamped ? 'Show all' : 'Show less';
        });
        card.appendChild(more);
      }
      var actions = el('div', 'tc-actions');

      /* PAY ACTION: when an admin has set a payment request on this ticket,
         show a Pay button that opens the locked checkout page. */
      if (t.payment_request && t.payment_request.status === 'pending') {
        var payBtn = el('a', '', 'Pay $' + Number(t.payment_request.amount).toFixed(2) + ' →');
        payBtn.className = 'cta btn-pay';
        payBtn.href = 'checkout/ticket.html?ticket=' + encodeURIComponent(t.id) + '&amount=' + encodeURIComponent(t.payment_request.amount) + '&desc=' + encodeURIComponent(t.payment_request.description || t.subject || '');
        payBtn.title = 'Pay the exact amount the administrator requested';
        actions.appendChild(payBtn);
        if (t.pay_link_sent) {
          var sentNote = el('span', 'tc-pay-note', 'Pay link sent ' + fmt(t.payment_request.requested_at || t.payment_request.ts || ''));
          actions.appendChild(sentNote);
        }
      }

      actions.appendChild(el('label', '', 'Mark as:'));
      var sel = el('select'); sel.setAttribute('aria-label', 'Change status for ' + t.id);
      ['open', 'in_progress', 'resolved', 'closed'].forEach(function (s) {
        var o = el('option', '', STATUS_LABEL[s]); o.value = s; if (s === t.status) o.selected = true; sel.appendChild(o);
      });
      sel.addEventListener('change', function () { changeStatus(t, sel); });
      actions.appendChild(sel);
      var em = el('a', '', 'Email them'); em.href = 'mailto:' + t.email + '?subject=' + encodeURIComponent('Re: ' + t.id + ' ' + t.subject);
      actions.appendChild(em);
      var tm = el('a', '', 'Reply on Teams');
      tm.href = teamsWith('Ticket ' + t.id + ': ' + t.subject + '\nFrom ' + t.email + '\n\n' + (t.description || ''));
      tm.target = '_blank'; tm.rel = 'noopener'; actions.appendChild(tm);
      card.appendChild(actions);
      box.appendChild(card);
    });
  }

  function changeStatus(t, sel) {
    var want = sel.value;
    api('/tickets/' + encodeURIComponent(t.id), { method: 'PATCH', body: JSON.stringify({ status: want }) })
      .then(function (d) {
        if (d.ticket) { t.status = d.ticket.status; t.updated = d.ticket.updated; }
        toast('Saved: ' + (STATUS_LABEL[t.status] || t.status)); loadAll();
      })
      .catch(function () {
        sel.value = t.status;
        toast('Could not save that change. Nothing was lost, try again.', 'err');
      });
  }

  function renderChats() {
    var box = $('console-chats'); if (!box) return;
    box.innerHTML = '';
    if (!state.sessions.length) {
      var e = el('div', 'empty');
      e.appendChild(el('strong', '', 'No conversations yet.'));
      e.appendChild(document.createTextNode(' When someone uses the blue chat button on the website, their messages show up here.'));
      box.appendChild(e); return;
    }
    state.sessions.slice().reverse().forEach(function (s) {
      var msgs = s.messages || []; var last = msgs[msgs.length - 1] || {};
      var card = el('div', 'chat-card');
      var head = el('div', 'chat-head');
      head.appendChild(el('b', '', 'Visitor ' + String(s.session).slice(-8)));
      head.appendChild(el('span', '', msgs.length + ' message' + (msgs.length === 1 ? '' : 's') + ' · ' + fmt(last.ts)));
      card.appendChild(head);
      msgs.forEach(function (m) {
        var b = el('div', 'bubble ' + (m.from === 'visitor' ? 'visitor' : (m.from === 'agent' ? 'agent' : 'bot')));
        b.appendChild(el('span', 'who', (m.name || m.from) + ' · ' + fmt(m.ts)));
        b.appendChild(document.createTextNode(m.text || ''));
        card.appendChild(b);
      });
      var row = el('div', 'reply-row');
      var input = el('input', 'reply-input'); input.type = 'text';
      input.placeholder = 'Type your reply…'; input.maxLength = 1500;
      input.setAttribute('aria-label', 'Reply to visitor ' + s.session);
      input.value = state.drafts[s.session] || '';
      input.addEventListener('input', function () { state.drafts[s.session] = input.value; });
      var btn = el('button', 'cta blue', 'Send reply'); btn.type = 'button';
      function send() {
        var text = input.value.trim();
        if (!text) { toast('Type a reply first.', 'err'); input.focus(); return; }
        btn.disabled = true; input.disabled = true;
        api('/chat/reply', { method: 'POST', body: JSON.stringify({ session: s.session, message: text }) })
          .then(function () {
            state.drafts[s.session] = ''; toast('Reply sent.');
            return loadAll();
          })
          .catch(function () {
            toast('Could not send the reply. Say it on Teams instead.', 'err');
            input.disabled = false; btn.disabled = false;
            window.open(teamsWith('Reply to ' + s.session + ': ' + text), '_blank', 'noopener');
          });
      }
      btn.addEventListener('click', send);
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); } });
      row.appendChild(input); row.appendChild(btn); card.appendChild(row);
      box.appendChild(card);
    });
  }

  function loadTickets() {
    if (!state.claimEmail) return Promise.resolve();
    return api('/tickets').then(function (d) { state.tickets = d.tickets || []; renderTickets(); }).catch(function () {});
  }

  function loadAll() {
    return Promise.all([
      api('/tickets').then(function (d) { state.tickets = d.tickets || []; }).catch(function () {}),
      api('/config').then(function (d) { state.cfg = d; }).catch(function () {})
    ]).then(function () {
      var ok = !!state.stats;
      state.live = ok;
      if (ok) {
        setStatus('ok', 'Connected · desk is live · replies show up here automatically');
        $('mode-banner').className = 'banner hidden';
      } else {
        setStatus('bad', STATIC ? 'Public copy · use Teams or email' : 'Desk not reachable · your work is saved here');
        setBanner(STATIC ? 'PUBLIC SITE' : 'OFFLINE', STATIC
          ? 'This is the public copy of the page.'
          : 'We cannot reach the desk just now.',
          STATIC
            ? 'The live desk runs on the private server. You can still write a request here and send it to an engineer on Teams or by email.'
            : 'Nothing you type is lost. Send it on Teams or by email and we will pick it up.',
          [['Chat on Teams', TEAMS_CHAT], ['Call on Teams', TEAMS_CALL], ['Email us', 'mailto:' + EMAIL]]);
      }
      renderStats(); renderTickets();
      if (!document.activeElement || !document.activeElement.classList.contains('reply-input')) renderChats();
    });
  }

  function validate(d) {
    var bad = false;
    [['f-email', 'email'], ['f-subject', 'subject'], ['f-desc', 'description']].forEach(function (pair) {
      var f = $(pair[0]); var wrap = f.closest('.field');
      var miss = pair[1] === 'email' ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '') : !String(d[pair[1]] || '').trim();
      wrap.classList.toggle('invalid', miss);
      if (miss) bad = true;
    });
    return !bad;
  }

  function wireClaim() {
    var form = $('claim-form'); if (!form) return;
    var input = $('claim-email');
    var saved = '';
    try { saved = localStorage.getItem('wps_claim_email') || ''; } catch (e) {}
    if (saved && input) { input.value = saved; state.claimEmail = saved; state.claimed = true;
      var head = $('queue-head'); if (head) head.classList.remove('hidden');
      var cf = $('claim-form'); if (cf) cf.classList.add('hidden'); }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = (input.value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        var err = form.querySelector('.err'); if (err) err.classList.add('show');
        state.claimAttempted = true;
        var b = $('console-tickets'); if (b) { b.innerHTML = ''; renderTickets(); }
        return;
      }
      state.claimEmail = v; state.claimed = true;
      try { localStorage.setItem('wps_claim_email', v); } catch (e2) {}
      form.classList.add('hidden');
      var head = $('queue-head'); if (head) head.classList.remove('hidden');
      var box = $('console-tickets'); if (box) box.innerHTML = '<div class="empty"><strong>Loading…</strong>Fetching your requests.</div>';
      loadTickets();
    });
  }

  function wireForm() {
    var form = $('console-ticket-form'); if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = {}; new FormData(form).forEach(function (v, k) { d[k] = String(v).trim(); });
      if (!validate(d)) { toast('Please fill in the three required boxes.', 'err'); return; }
      var btn = $('submit-ticket'); btn.disabled = true;
      var msg = $('form-msg');
      api('/tickets', { method: 'POST', body: JSON.stringify(d) })
        .then(function (r) {
          if (!r.ticket) throw new Error('no ticket');
          msg.className = 'form-msg ok show'; msg.innerHTML = '';
          msg.appendChild(el('strong', '', 'Got it. Your request is ' + r.ticket.id + '.'));
          msg.appendChild(el('br'));
          msg.appendChild(document.createTextNode('It is in the list below. We will email ' + r.ticket.email + '. Need us right now? '));
          var a = el('a', '', 'Chat on Teams'); a.href = r.teams_chat || TEAMS_CHAT; a.target = '_blank'; a.rel = 'noopener';
          msg.appendChild(a);
          form.reset(); Object.keys(state.drafts).forEach(function (k) { delete state.drafts[k]; });
          try { msg.scrollIntoView({ behavior:'smooth', block:'center' }); } catch (e) {}
          toast('Request sent.', 'ok'); return loadAll();
        })
        .catch(function () {
          var id = 'WPS-LOCAL-' + Date.now().toString(36).toUpperCase();
          localSave('wps_console_tickets', Object.assign({ id: id, ts: new Date().toISOString() }, d));
          var text = summaryOf(d);
          msg.className = 'form-msg warn show'; msg.innerHTML = '';
          msg.appendChild(el('strong', '', 'Saved as ' + id + ' on this device.'));
          msg.appendChild(el('br'));
          msg.appendChild(document.createTextNode('We could not reach the desk just now, but nothing was lost. Send it to us here and an engineer will pick it up: '));
          var a = el('a', '', 'Open Teams'); a.href = teamsWith(text); a.target = '_blank'; a.rel = 'noopener';
          msg.appendChild(a); msg.appendChild(document.createTextNode(' · '));
          var m = el('a', '', 'Email'); m.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent(id + ': ' + d.subject) + '&body=' + encodeURIComponent(text);
          msg.appendChild(m);
          try { if (navigator.clipboard && navigator.clipboard.writeText) {
            var cp = navigator.clipboard.writeText(text);
            if (cp && cp.catch) cp.catch(function () {});
          } } catch (err) {}
          try { msg.scrollIntoView({ behavior:'smooth', block:'center' }); } catch (e) {}
          toast('Saved on this device. Send it on Teams.', 'err');
        })
        .finally(function () { btn.disabled = false; });
    });
  }

  function wireControls() {
    var f = $('ticket-filter'); if (f) f.addEventListener('change', function () { state.filter = f.value; renderTickets(); });
    var q = $('ticket-search'); if (q) q.addEventListener('input', function () { state.query = q.value; renderTickets(); });
    var r = $('refresh-btn'); if (r) r.addEventListener('click', function () { toast('Refreshing…'); loadAll(); });
  }

  function refreshChats() {
    if (document.activeElement && document.activeElement.classList.contains('reply-input')) return;
    api('/chats').then(function (d) { state.sessions = d.sessions || []; renderChats(); }).catch(function () {});
  }

  function wireChatOpener() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('#open-visitor-chat');
      if (!b) return;
      var l = document.querySelector('#wps-launch');
      if (l) { l.click(); return; }
      setTimeout(function () { var x = document.querySelector('#wps-launch'); if (x) x.click(); }, 500);
    });
  }

  function init() {
      ensureNodes(); wireForm(); wireClaim(); wireControls(); wireChatOpener(); loadAll();
    // A new visitor message must appear within a few seconds, not on the slow full refresh.
    setInterval(refreshChats, 4000);
    setInterval(function () { if (!document.hidden) loadAll(); }, 12000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) loadAll(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();


/* connectionWatchdog: never leave the desk stuck on "Checking connection".
   Static hosts have no backend; after 3s flip to the offline banner with Teams/email. */
(function(){var started=Date.now();
 var iv=setInterval(function(){
   var el=document.querySelector('[data-desk-status],[data-connect-status],#desk-status,.desk-status,.wps-mode');
   var t=document.body?document.body.innerText:'';
   if(el&&/connected online live/i.test(el.textContent)){clearInterval(iv);return;}
   if(t&&/checking connection/i.test(t)&&Date.now()-started>3000){
     clearInterval(iv);
     var node=document.querySelector('.wps-mode');var offline=document.createElement('div');
     offline.className='wps-mode';
     offline.innerHTML='This host has no live chat backend. Your request is still deliverable: '
      +'<a href="https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com" target="_blank" rel="noopener">Chat on Teams</a>'
      +' or <a href="mailto:aakashyadav2963@gmail.com">email us</a>, or submit the form below.';
     if(node)node.replaceWith(offline);else document.body.prepend(offline);
   }
   if(Date.now()-started>9000){clearInterval(iv);}
 },500);
})();
})();
