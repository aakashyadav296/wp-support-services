/* ==========================================================================
   LP lead delivery — every paid-traffic form submission reaches the desk.

   Before this existed, the LP forms were client-side only: the visitor saw a
   ticket ID and "we will email you back", and the lead died in their browser.
   Nothing was sent anywhere, so a paid conversion was a lost lead AND an
   unmeasurable conversion.

   This module hooks the submit (non-blocking, never breaks the UX) and POSTs
   the lead to the live ticket API — the same endpoint the ticket desk uses
   (POST /api/leads), resolved through api-base.json the same way js/main.js
   resolves it. The click ID captured by lp-attribution.js rides along in the
   notes field, so every lead is traceable to the ad click that produced it.

   Contract: POST {api_base}/api/leads
     { name, email, source, notes, site_url }
   Server requires a valid email + name; rate-limits per IP.
   ========================================================================== */
(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else { fn(); }
  }

  /* Resolve the API base exactly like js/main.js: local Docker origins use
     same-origin; live pages read api-base.json (the Cloudflare tunnel the
     watchdog keeps fresh). Falls back to the relative path. */
  function resolveApi(cb) {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ||
                location.port === '8088' || location.port === '8090';
    if (local) { cb('api/leads'); return; }
    var seg = location.pathname.match(/^\/[^/]+\//);
    /* Try the site root first: on a domain-root custom domain '/api-base.json'
       is correct, and the old first-segment guess produced /lp/api-base.json
       (404) on /lp/ and /ads/ pages. Fall back to the subpath guess, then the
       legacy github.io project path, then a relative path. */
    var cands = ['/api-base.json', (seg ? seg[0] : '/') + 'api-base.json', '/wp-support-services/api-base.json'];
    var ci = 0;
    function nextBase() {
      if (ci >= cands.length) { cb('api/leads'); return; }
      var u = cands[ci++];
      fetch(u, { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var base = j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : '';
          if (base) { cb(base + '/api/leads'); return; }
          nextBase();
        })
        .catch(function () { nextBase(); });
    }
    nextBase();
  }

  function val(form, sel) {
    var el = form.querySelector(sel);
    return el ? String(el.value || '').trim() : '';
  }

  /* Click-ID attribution context from the hidden inputs lp-attribution.js
     injected into the form (it also mirrors them into #wps-ticket-form). */
  function attribution(form) {
    var parts = [];
    var pick = function (sel) {
      var el = form.querySelector('input[name="' + sel + '"]') ||
               document.querySelector('#wps-ticket-form input[name="' + sel + '"]');
      return el ? String(el.value || '').trim() : '';
    };
    var pickId = function (id) {
      var el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    };
    var label = pick('click_id_label') || (window.lpClickLabel && window.lpClickLabel()) || '';
    ['gclid', 'gbraid', 'wbraid'].forEach(function (k) {
      var v = pick(k) || pickId('ads-' + k);
      if (v) parts.push(k + '=' + v);
    });
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (k) {
      var short = k.replace('utm_', '');
      var v = pick(k) || pickId('ads-utm-' + short);
      if (v) parts.push(k + '=' + v);
    });
    var landing = pick('landing_url') || (window.lpLanding && window.lpLanding.url) || '';
    var head = label || (parts.length ? parts[0] : 'direct (no ad click ID)');
    var notes = 'Ad click ref: ' + head + (parts.length ? ' | ' + parts.join(', ') : '');
    if (landing) notes += ' | landing: ' + landing;
    return notes;
  }

  function pageSlug() {
    return String(location.pathname).split('/').pop().replace(/\.html?$/, '') || 'index';
  }

  /* Mount a Cloudflare Turnstile widget into each lead form on this page.
     The widget is loaded from the site root so it works from any depth. */
  function mountCaptcha(form) {
    if (!form || form.dataset.captchaMounted) return;
    form.dataset.captchaMounted = '1';
    var box = form.querySelector('[data-lp-turnstile]');
    if (!box) {
      box = document.createElement('div');
      box.className = 'lp-turnstile';
      box.setAttribute('data-lp-turnstile', '1');
      var actions = form.querySelector('button[type="submit"], .lp-actions, .lp-submit');
      if (actions && actions.parentNode) actions.parentNode.insertBefore(box, actions);
      else form.appendChild(box);
    }
    if (window.TurnstileGate && window.TurnstileGate.isEnabled()) {
      window.TurnstileGate.mount(box);
    } else {
      var tags = document.querySelectorAll('script[src*="lp-lead.js"]');
      var base = (tags && tags.length) ? tags[0].src.replace(/\/js\/lp-lead\.js.*$/, '') : '';
      if (!base) return;
      var sc = document.createElement('script');
      sc.src = base + '/js/turnstile-gate.js';
      sc.async = true;
      sc.onload = function () {
        if (window.TurnstileGate && window.TurnstileGate.isEnabled()) window.TurnstileGate.mount(box);
      };
      document.head.appendChild(sc);
    }
  }

  function deliver(form) {
    var email = val(form, '#lp-email') || val(form, 'input[name="email"]') ||
                val(form, '#contact-email') ||
                (function () {
                  var m = document.querySelector('#wps-ticket-form input[type=hidden]');
                  return m ? '' : '';
                })();
    var name = val(form, '#lp-name') || val(form, 'input[name="name"]') ||
               val(form, '#contact-name') || 'Landing page visitor';
    var site = val(form, '#lp-url') || val(form, 'input[name="site_url"]') ||
               val(form, '#contact-site') || '';
    var what = val(form, '#lp-broke') || val(form, 'textarea[name="what_broke"]') ||
               val(form, 'textarea[name="description"]') || '';
    /* Optional phone: this page's form may not carry the field, so an
       absent input simply sends an empty string. */
    var phone = val(form, '#lp-phone') || val(form, 'input[name="phone"]');
    var pref = (function () {
      var s = form.querySelector('#lp-pref') || form.querySelector('select[name="pref"]');
      if (s && s.selectedOptions && s.selectedOptions[0]) return s.selectedOptions[0].text.trim();
      return '';
    })();
    var urgency = (function () {
      var s = form.querySelector('#lp-urgency') || form.querySelector('select[name="urgency"]');
      return s && s.selectedOptions && s.selectedOptions[0] ? s.selectedOptions[0].text.trim() : '';
    })();
    var notes = attribution(form);
    if (what) notes = 'Issue: ' + what + (urgency ? ' [' + urgency + ']' : '') + ' | ' + notes;
    if (pref) notes = (notes ? notes + ' | ' : '') + 'Preferred contact: ' + pref;

    if (!email || email.indexOf('@') < 0) return; /* nothing to deliver */

    resolveApi(function (url) {
      var body = JSON.stringify({
        name: name, email: email, phone: phone, source: 'lp:' + pageSlug(),
        notes: notes.slice(0, 1900), site_url: site, pref: pref,
        /* Cloudflare Turnstile token (empty when the widget did not load). */
        captchaToken: (window.TurnstileGate && window.TurnstileGate.isEnabled())
          ? window.TurnstileGate.token() : '',
        __noCaptcha: !((window.TurnstileGate && window.TurnstileGate.isEnabled())
          ? window.TurnstileGate.token() : '')
      });
      var ctl = ('AbortController' in window) ? new AbortController() : null;
            /* The page's own success-to-ticket redirect used to fire at 2.5s,
               which cancelled this POST whenever the API answered slower than
               that (Cloudflare tunnel latency) — the lead was silently lost.
               Hold the redirect by keeping this delay comfortably longer than
               any sane navigation timer; the page now waits on the sentinel
               below instead of racing it. */
            var t = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;

            function finish(ok, detail) {
              if (t) clearTimeout(t);
              /* Delivery sentinel: B7/B8. The page waits for this before showing
                 a CRM ticket id or redirecting, so a fabricated client-side id is
                 never presented as a real CRM record and no navigation cancels
                 the request. */
              window.__wpsLeadDelivered = { ok: ok, at: Date.now(), detail: detail || null };
              document.dispatchEvent(new CustomEvent('wps:lead-delivered',
                { detail: window.__wpsLeadDelivered }));
              try { console.log('[lp-lead] delivered', detail); } catch (e) {}
            }

            fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: body,
              signal: ctl ? ctl.signal : undefined
            }).then(function (r) {
              if (!r.ok) { finish(false, r.status); return r.text().catch(function () { return ''; }); }
              return r.text().then(function (txt) {
                var lead = null;
                try { lead = txt ? JSON.parse(txt) : null; } catch (e) {}
                /* Set the ticket/lead id from the SERVER once we have it, so the
                   page never shows a client-fabricated id as a CRM record. */
                if (lead) {
                  var realId = lead.ticket_id || lead.id || lead.lead_id || null;
                  var box = document.querySelector('#lp-ticket-id, #ads-ticket-id, [data-wps-ticket-id]');
                  if (realId && box) box.textContent = String(realId);
                  window.__wpsLeadId = String(realId || '');
                }
                finish(true, r.status);
              });
            }).catch(function (e) {
              finish(false, String((e && e.message) || e));
              /* Never surface this to the visitor: the success panel is already
                 shown and the Teams/email fallbacks are on the page. Log only. */
              try { console.warn('[lp-lead] delivery failed', String(e && e.message || e)); } catch (e2) {}
            });
    });
  }

  ready(function () {
    var forms = [];
    ['#lp-form', '#wps-form', '#ads-form', '.lp-form'].forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (f) {
        if (forms.indexOf(f) < 0) forms.push(f);
      });
    });
    forms.forEach(function (f) {
      if (f.dataset && f.dataset.leadWired) return;
      if (f.dataset) f.dataset.leadWired = '1';
      mountCaptcha(f);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        /* after the page's own handler shows the success panel */
        setTimeout(function () { deliver(f); }, 50);
      });
    });
    /* /ads/ pages submit through a plain form with the mirror hidden form;
       catch those too via the mirror's own submit if present. */
    var mirror = document.querySelector('#wps-ticket-form');
    if (mirror && mirror.tagName === 'FORM' && !mirror.dataset.leadWired) {
      mirror.dataset.leadWired = '1';
      mountCaptcha(mirror);
      mirror.addEventListener('submit', function (e) {
        e.preventDefault();
        setTimeout(function () { deliver(mirror); }, 50);
      });
    }
  });
})();