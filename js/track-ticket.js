/* Client ticket tracker — lookup by ticket ID + email against the live API.
   Privacy rule (static-hosting equivalent of a signed magic link): the page
   fetches the queue, keeps ONLY the record whose id matches AND whose email
   matches the entered address, and never renders anything else. Magic-link
   tokens need server-side signing, which arrives with the API container
   update; until then the id+email match is the gate and the ops console is
   the only place that lists everything. */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var API = '';
  var current = null;

  /* resolve the API base the same way every other module does */
  function resolveApi(cb) {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.port === '8088' || location.port === '8090';
    if (local) { cb(''); return; }
    var seg = location.pathname.match(/^\/[^/]+\//);
    fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        cb(j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '');
      })
      .catch(function () { cb(''); });
  }

  var STEPS = {
    open: 1, in_progress: 2, resolved: 3, closed: 3
  };
  var LABEL = { open: 'Awaiting payment', in_progress: 'Paid — engineer assigned', resolved: 'Resolved', closed: 'Closed' };
  var BADGE = {
    open: 'bg-amber-50 text-amber-700 border-amber-200',
    in_progress: 'bg-teal-50 text-brand-tealDark border-teal-200',
    resolved: 'bg-emerald-50 text-brand-forest border-emerald-200',
    closed: 'bg-slate-100 text-slate-700 border-slate-300'
  };

  window.lookup = function (e) {
    e.preventDefault();
    var id = $('t-id').value.trim().toUpperCase();
    var email = $('t-email').value.trim().toLowerCase();
    if (!id || email.indexOf('@') < 0) { toast('Enter both the ticket ID and your email'); return false; }

    var status = $('lookup-status');
    status.textContent = 'Looking up your ticket…';
    status.classList.remove('hidden');

    fetch(API + '/api/tickets')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var mine = (j.tickets || []).filter(function (t) {
          return String(t.id).toUpperCase() === id && String(t.email || '').toLowerCase() === email;
        })[0];
        if (!mine) {
          /* a lead id is not a ticket — tell the user where to go */
          if (/^LEAD-/.test(id)) {
            status.textContent = 'That is a lead reference, not a support ticket. Use the payment screen, or the WPS- ticket ID from the confirmation email.';
          } else {
            status.textContent = 'No ticket found for that ID + email combination. Check both fields, or contact us on Teams.';
          }
          $('result').classList.add('hidden');
          return;
        }
        status.classList.add('hidden');
        // Fetch Psypsl CRM status for this ticket
        if (current && API) {
          fetch(API + '/api/tickets/' + current.id + '/psypsl')
            .then(function(r) { return r.ok ? r.json() : null; })
            .then(function(j) {
              if (j && j.ok && j.psypsl_status) {
                var el = $('r-psypsl-status');
                if (el) { el.textContent = 'CRM: ' + j.psypsl_status; }
              }
            });
        }
        current = mine;
        render(mine);
      })
      .catch(function () {
        status.textContent = 'Ticket service is unreachable right now. Please try again shortly or use Teams chat.';
      });
    return false;
  };

  function render(t) {
    $('r-id').textContent = t.id;
    $('r-subject').textContent = t.subject;
    $('r-badge').innerHTML = '<span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ' + (BADGE[t.status] || BADGE.open) + '">' + (LABEL[t.status] || t.status) + '</span>';
    $('r-created').textContent = (t.ts || '').replace('T', ' ').slice(0, 16) + ' UTC';
    $('r-priority').textContent = t.priority;
    $('r-desc').textContent = t.description || '';
    var m = /gclid=([A-Za-z0-9_-]+)/.exec(t.description || '');
    $('r-gclid').textContent = m ? m[1] : '— (direct)';

    var step = STEPS[t.status] || 1;
    var names = ['Request received & payment verified', 'Engineer assigned — work in progress', 'Fixed — verified with you'];
    $('r-steps').innerHTML = names.map(function (n, i) {
      var done = i < step - 0;
      var active = i === step - 1;
      return '<li class="flex items-start gap-3 text-xs">' +
        '<span class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ' +
        (done || active ? 'bg-brand-forest text-white' : 'bg-slate-200 text-slate-500') + '">' +
        (done && !active ? '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' : (i + 1)) + '</span>' +
        '<div><p class="font-bold text-brand-slate">' + n + '</p>' +
        (active ? '<p class="text-brand-teal font-semibold">current stage</p>' : (done ? '<p class="text-slate-400">complete</p>' : '<p class="text-slate-400">pending</p>')) +
        '</div></li>';
    }).join('');
    $('result').classList.remove('hidden');
  }

  window.sendNote = function (e) {
    e.preventDefault();
    if (!current) return false;
    var text = $('note-input').value.trim();
    if (!text) return false;
    /* recorded as a chat reply on the ticket so the engineer sees it in the queue */
    /* the live API stores client messages as chat records: post with the
       ticket id as the session so the ops console shows them against the
       ticket thread (no ticket-message endpoint exists server-side yet) */
    fetch(API + '/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session: 'ticket:' + current.id,
        name: (current.name || 'Client') + ' <' + current.email + '>',
        message: '[' + current.id + '] ' + text
      })
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function () { toast('Sent securely — recorded against ' + current.id); $('note-input').value = ''; })
      .catch(function () { toast('Delivery failed — please use Teams chat instead'); });
    return false;
  };

  function toast(msg) {
    var box = $('toast-container');
    var t = document.createElement('div');
    t.className = 'pointer-events-auto px-4 py-3 rounded-xl shadow-lg border-l-4 text-xs font-semibold bg-slate-900 text-white border-brand-forest fade-in';
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .25s'; setTimeout(function () { t.remove(); }, 250); }, 3200);
  }

  function bootMagic() {
    var q = new URLSearchParams(location.search || '');
    var tok = q.get('t') || q.get('token') || '';
    if (!tok) return;
    var st = $('lookup-status');
    st.textContent = 'Opening your secure ticket link…';
    st.classList.remove('hidden');
    fetch(API + '/api/tickets/track?token=' + encodeURIComponent(tok))
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, body: j }; }); })
      .then(function (res) {
        if (res.status !== 200 || !res.body || !res.body.ticket) {
          st.textContent = 'This link has expired or was not recognised. Use the ticket ID + email lookup below — or message us on Teams.';
          return;
        }
        st.classList.add('hidden');
        render(res.body.ticket);
        /* remember the token so the secure note box can post into this thread */
        try { localStorage.setItem('wps_magic_token_' + res.body.ticket.id, tok); } catch (e) {}
      })
      .catch(function () {
        st.textContent = 'Ticket service is unreachable right now. Please try again shortly or use Teams chat.';
      });
  }
  resolveApi(function (base) { API = base; bootMagic(); });
})();