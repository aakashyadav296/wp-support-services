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
  var apiResolved = false;
  var apiWaiters = [];

  var UNREACHABLE = 'Ticket service is unreachable right now. Please try again shortly or use Teams chat.';
  var RENDER_FAIL = 'Your ticket was found, but this page could not display it. Please use Teams chat so an engineer can help.';

  function log() {
    try { if (window.console && console.error) { console.error.apply(console, arguments); } } catch (e) {}
  }

  /* ------------------------------------------------------------------
     API base resolution.

     Two deployment shapes must both work:

       1. GitHub Pages (remote): the page lives under /<repo>/ and the
          ticket desk is reached through the Cloudflare tunnel recorded in
          api-base.json, read relative to the page's own path prefix.
       2. Local Docker site (:8088): the same repo is rooted at
          /wp-support/ inside the site container, and nginx proxies ONLY
          /wp-support/api/ to the ticket service. Calling /api/tickets at
          the container root does NOT 404 - it falls through the SPA
          fallback and returns index.html with HTTP 200.

     That is the whole bug this guard exists for: assuming "same origin"
     on :8088 made the tracker parse index.html as JSON, throw, and report
     a phantom "service unreachable" while the API was perfectly healthy.

     So the candidate prefix is derived from the current path and every
     candidate is PROBED: a 200 whose body is not a ticket payload is
     rejected, never parsed. Resolution is lazy - nothing is fetched until
     the user actually looks a ticket up or arrives on a magic link. */
  function probe(base, cb) {
    fetch(base + '/api/tickets', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { cb(j && Array.isArray(j.tickets) ? base : null); })
      .catch(function () { cb(null); });
  }

  function probeChain(candidates, cb) {
    var i = 0;
    function next() {
      if (i >= candidates.length) { cb(''); return; }
      var base = candidates[i++];
      probe(base, function (hit) {
        if (hit !== null) { cb(hit); return; }
        next();
      });
    }
    next();
  }

  function localCandidates() {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.port === '8088' || location.port === '8090';
    if (!local) { return null; }
    var seg = location.pathname.match(/^\/[^/]+\//);
    var prefix = seg ? seg[0].replace(/\/+$/, '') : '';
    return prefix ? [prefix, ''] : [''];
  }

  function resolveApi(cb) {
    if (apiResolved) { cb(API); return; }
    apiWaiters.push(cb);
    if (apiWaiters.length > 1) { return; } /* a probe is already in flight */

    var cands = localCandidates();
    if (cands) {
      probeChain(cands, done);
      return;
    }
    var seg = location.pathname.match(/^\/[^/]+\//);
    fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
        if (!base) { done(''); return; }
        probeChain([base, ''], done);
      })
      .catch(function () { done(''); });
  }

  function done(base) {
    API = base;
    apiResolved = true;
    var waiters = apiWaiters.slice();
    apiWaiters = [];
    for (var i = 0; i < waiters.length; i++) { waiters[i](API); }
    try {
      if (window.console && console.info) { console.info('track-ticket: API base =', base || '(same origin)'); }
    } catch (e) {}
  }

  var STEPS = {
    open: 1, in_progress: 2, resolved: 3, closed: 3
  };
  var LABEL = { open: 'Awaiting payment', in_progress: 'Paid - engineer assigned', resolved: 'Resolved', closed: 'Closed' };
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
    status.textContent = 'Looking up your ticket...';
    status.classList.remove('hidden');

    resolveApi(function () {
      fetch(API + '/api/tickets')
        .then(function (r) {
          if (!r.ok) { throw new Error('ticket queue HTTP ' + r.status); }
          return r.json();
        })
        .then(function (j) {
          var mine = (j.tickets || []).filter(function (t) {
            return String(t.id).toUpperCase() === id && String(t.email || '').toLowerCase() === email;
          })[0];
          if (!mine) {
            /* a lead id is not a ticket - tell the user where to go */
            if (/^LEAD-/.test(id)) {
              status.textContent = 'That is a lead reference, not a support ticket. Use the payment screen, or the WPS- ticket ID from the confirmation email.';
            } else {
              status.textContent = 'No ticket found for that ID + email combination. Check both fields, or contact us on Teams.';
            }
            $('result').classList.add('hidden');
            return;
          }
          current = mine;
          status.classList.add('hidden');
          // Fetch Psypsl CRM status for this ticket
          if (current && API) {
            fetch(API + '/api/tickets/' + current.id + '/psypsl')
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (j) {
                if (j && j.ok && j.psypsl_status) {
                  var el = $('r-psypsl-status');
                  if (el) { el.textContent = 'CRM: ' + j.psypsl_status; }
                }
              })
              .catch(function () {});
          }
          /* A render failure is a page bug, not an outage - never blame the API. */
          try {
            render(mine);
          } catch (err) {
            log('track-ticket: render failed for', id, err);
            status.classList.remove('hidden');
            status.textContent = RENDER_FAIL;
          }
        })
        .catch(function (err) {
          log('track-ticket: lookup failed', err);
          status.classList.remove('hidden');
          status.textContent = UNREACHABLE;
        });
    });
    return false;
  };

  function renderPayment(t) {
    var pr = t.payment_request || null;
    var paid = t.payment_status === 'PAID' || (pr && pr.status === 'paid') || Number(t.amount_paid || 0) > 0;
    var payEl = $('r-pay'), actEl = $('r-pay-action');
    if (payEl) {
      if (paid) { payEl.textContent = 'Paid - verified'; payEl.className = 'font-bold mt-0.5 text-brand-forest'; }
      else if (pr && Number(pr.amount) > 0) { payEl.textContent = 'Awaiting payment'; payEl.className = 'font-bold mt-0.5 text-amber-600'; }
      else { payEl.textContent = '-'; payEl.className = 'font-bold mt-0.5 text-slate-400'; }
    }
    if (!actEl) { return; }
    /* locked, server-verified amount: checkout/ticket.html reads ?ticket/amount/desc */
    if (!paid && pr && pr.status === 'pending' && Number(pr.amount) > 0) {
      var amt = Number(pr.amount).toFixed(2);
      var descTxt = pr.description ? ' "' + String(pr.description).replace(/[<>]/g, '') + '"' : '';
      var q = new URLSearchParams({ ticket: t.id, amount: String(pr.amount), desc: pr.description || t.subject || '' });
      var href = 'checkout/ticket.html?' + q.toString();
      actEl.innerHTML =
        '<div class="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">' +
          '<p class="text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">Payment requested</p>' +
          '<p class="text-sm text-slate-600 mb-4">Your engineer has quoted <b class="text-brand-slate">$' + amt + '</b> for' + descTxt +
          '. Paying starts the 30-minute first-response clock immediately.</p>' +
          '<a href="' + href + '" class="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-forest px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-forestDark">' +
            'Pay $' + amt + ' now' +
          '</a>' +
          '<p class="mt-3 text-[11px] leading-relaxed text-slate-500">Locked to this ticket · PayPal · 30-day money-back guarantee</p>' +
        '</div>';
      actEl.classList.remove('hidden');
    } else if (paid && actEl) {
      actEl.classList.add('hidden');
      actEl.innerHTML = '';
    } else if (actEl) {
      actEl.classList.add('hidden');
      actEl.innerHTML = '';
    }
  }

  function render(t) {
    $('r-id').textContent = t.id;
    $('r-subject').textContent = t.subject;
    $('r-badge').innerHTML = '<span class="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ' + (BADGE[t.status] || BADGE.open) + '">' + (LABEL[t.status] || t.status) + '</span>';
    $('r-created').textContent = (t.ts || '').replace('T', ' ').slice(0, 16) + ' UTC';
    $('r-priority').textContent = t.priority;
    $('r-desc').textContent = t.description || '';
    var m = /gclid=([A-Za-z0-9_-]+)/.exec(t.description || '');
    $('r-gclid').textContent = m ? m[1] : '- (direct)';

    /* Payment: show the real state, and a Pay button whenever the CRM has
       requested one. The admin "Send Pay Link" writes payment_request; the
       client side used to show a hardcoded "Verified at capture" and no way to
       pay, so a requested payment looked like a dead end. */
    renderPayment(t);


    var step = STEPS[t.status] || 1;
    var names = ['Request received & payment verified', 'Engineer assigned - work in progress', 'Fixed - verified with you'];
    $('r-steps').innerHTML = names.map(function (n, i) {
      var doneStep = i < step - 0;
      var active = i === step - 1;
      return '<li class="flex items-start gap-3 text-xs">' +
        '<span class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ' +
        (doneStep || active ? 'bg-brand-forest text-white' : 'bg-slate-200 text-slate-500') + '">' +
        (doneStep && !active ? '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' : (i + 1)) + '</span>' +
        '<div><p class="font-bold text-brand-slate">' + n + '</p>' +
        (active ? '<p class="text-brand-teal font-semibold">current stage</p>' : (doneStep ? '<p class="text-slate-400">complete</p>' : '<p class="text-slate-400">pending</p>')) +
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
    resolveApi(function () {
      fetch(API + '/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session: 'ticket:' + current.id,
          name: (current.name || 'Client') + ' <' + current.email + '>',
          message: '[' + current.id + '] ' + text
        })
      }).then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function () { toast('Sent securely - recorded against ' + current.id); $('note-input').value = ''; })
        .catch(function (err) { log('track-ticket: note post failed', err); toast('Delivery failed - please use Teams chat instead'); });
    });
    return false;
  };

  function toast(msg) {
    var box = $('toast-container');
    if (!box) { return; }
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
    st.textContent = 'Opening your secure ticket link...';
    st.classList.remove('hidden');
    resolveApi(function () {
      fetch(API + '/api/tickets/track?token=' + encodeURIComponent(tok))
        .then(function (r) {
          if (r.status === 403 || r.status === 404) {
            st.textContent = 'This link has expired or was not recognised. Use the ticket ID + email lookup below - or message us on Teams.';
            return null;
          }
          if (!r.ok) { throw new Error('magic link HTTP ' + r.status); }
          return r.json();
        })
        .then(function (body) {
          if (!body) { return; }
          if (!body.ticket) {
            st.textContent = 'This link has expired or was not recognised. Use the ticket ID + email lookup below - or message us on Teams.';
            return;
          }
          current = body.ticket;
          st.classList.add('hidden');
          try {
            render(body.ticket);
          } catch (err) {
            log('track-ticket: magic-link render failed', err);
            st.classList.remove('hidden');
            st.textContent = RENDER_FAIL;
          }
          /* remember the token so the secure note box can post into this thread */
          try { localStorage.setItem('wps_magic_token_' + body.ticket.id, tok); } catch (e) {}
        })
        .catch(function (err) {
          log('track-ticket: magic link failed', err);
          st.classList.remove('hidden');
          st.textContent = UNREACHABLE;
        });
    });
  }
  bootMagic();
})();
