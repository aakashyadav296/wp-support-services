/* js/services-contact-forms.js — v20261227b
   Injects the same contact-page form into every /services/ page:
   - form 1 right after .page-header (the text + CTA button area)
   - form 2 just above the page's FAQ section (or below form 1 if no FAQ)
   Excludes admin.html and track-ticket.html. */
(function () {
  "use strict";

  if (!location.pathname.startsWith("/services/")) return;
  if (/admin|track-ticket/i.test(location.pathname)) return;

  // unique suffix per page load so two copies never share an ID
  var suffix = Date.now().toString(36) + Math.random().toString(36).slice(2);
  function uid (base) { return base + "-" + suffix; }

  var formHtml =
    '<form class="m2f-form services-contact-form" novalidate="">' +
      '<div class="m2f-grid g1">' +
        '<div class="m2f-field"><label for="' + uid('m2f-name') + '">Your name</label>' +
          '<input id="' + uid('m2f-name') + '" name="name" type="text" autocomplete="name" required=""></div>' +
        '<div class="m2f-field"><label for="' + uid('m2f-email') + '">Email address *</label>' +
          '<input id="' + uid('m2f-email') + '" name="email" type="email" autocomplete="email" required="" placeholder="you@example.com"></div>' +
        '<div class="m2f-field"><label for="' + uid('m2f-phone') + '">Phone (optional)</label>' +
          '<input id="' + uid('m2f-phone') + '" name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+91 98765 43210"></div>' +
        '<div class="m2f-field"><label for="' + uid('m2f-need') + '">What do you need?</label>' +
          '<select id="' + uid('m2f-need') + '" name="subject">' +
            '<option value="">Select one…</option>' +
            '<option value="migration">Migration / hosting</option>' +
            '<option value="wordpress-fix">WordPress fix / emergency</option>' +
            '<option value="wordpress-maintenance">Ongoing maintenance</option>' +
            '<option value="speed">Speed / Core Web Vitals</option>' +
            '<option value="security">Security / malware</option>' +
            '<option value="woocommerce">WooCommerce</option>' +
            '<option value="ai-automation">AI / marketing automation</option>' +
            '<option value="other">Something else</option>' +
          '</select></div>' +
        '<div class="m2f-field"><label for="' + uid('m2f-message') + '">Message</label>' +
          '<textarea id="' + uid('m2f-message') + '" name="message" rows="3" placeholder="Briefly describe the issue or what you need."></textarea></div>' +
        '<button type="submit" class="m2f-btn m2f-primary">Send my request</button>' +
      '</div>' +
      '<p class="m2f-error" role="alert" hidden></p>' +
      '<p class="m2f-note">No spam. We use your details only to reply to this request.</p>' +
    '</form>';

  // ---------- helpers ----------
  function getForm (container) {
    var d = document.createElement('div');
    d.innerHTML = formHtml;
    var form = d.querySelector('form');
    if (!form) return null;
    // attach submit handler
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        name: form.querySelector('#' + uid('m2f-name')).value.trim(),
        email: form.querySelector('#' + uid('m2f-email')).value.trim(),
        phone: form.querySelector('#' + uid('m2f-phone')).value.trim(),
        subject: form.querySelector('#' + uid('m2f-need')).value,
        message: form.querySelector('#' + uid('m2f-message')).value.trim()
      };
      // resolve base from api-base.json (same pattern as multi-step-form.js)
      function loadBase () {
        return fetch('/api-base.json', { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) { return j && j.api_base ? String(j.api_base).replace(/\/+$/, '') : ''; })
          .catch(function () { return ''; });
      }
      loadBase().then(function (base) {
        var url = base ? base + '/api/leads' : 'api/leads';
        return fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }).then(function (r) { return r.json().catch(function () { return {}; }); });
      }).then(function (res) {
        var ok = res && res.ok;
        var msg = ok ? 'Thanks — we will reply within 30 minutes.' : 'Something went wrong — please try again.';
        var out = document.createElement('div');
        out.className = ok ? 'm2f-success' : 'm2f-error';
        out.setAttribute('role', 'status');
        out.textContent = msg;
        form.parentNode.replaceChild(out, form);
      }).catch(function () {
        var out = document.createElement('div');
        out.className = 'm2f-error';
        out.setAttribute('role', 'alert');
        out.textContent = 'Network error — please try again.';
        form.parentNode.replaceChild(out, form);
      });
    });
    return form;
  }

  // ---------- mount 1: after .page-header ----------
  function mountHero () {
    var header = document.querySelector('.page-header');
    if (header) {
      var wrap = document.createElement('div');
      wrap.className = 'services-contact-wrap';
      wrap.innerHTML = '<strong>Get in touch</strong>';
      header.insertAdjacentElement('afterend', wrap);
      wrap.appendChild(getForm(wrap));
      return wrap;
    }
    // fallback: after the first section
    var first = document.querySelector('section.section');
    if (first) {
      first.parentNode.insertBefore(getForm(first), first);
    }
    return null;
  }

  // ---------- mount 2: above FAQ ----------
  function mountFaq (heroWrap) {
    var faqTarget = null;
    var els = document.querySelectorAll('section#faq, div.faq, article.faq');
    for (var i = 0; i < els.length; i++) { faqTarget = els[i]; break; }

    if (!faqTarget) {
      var h = document.querySelector('h2:contains("FAQ")');
      if (h) {
        // :contains is not a standard CSS selector, so walk manually
        var all = document.querySelectorAll('h2');
        for (var j = 0; j < all.length; j++) {
          if (all[j].textContent.toLowerCase().indexOf('faq') !== -1) {
            var next = all[j].nextElementSibling;
            if (next) { faqTarget = next; break; }
          }
        }
      }
    }

    if (!faqTarget) {
      // fallback: after the hero form
      faqTarget = heroWrap || document.querySelector('section.section');
    }
    if (!faqTarget) return;

    var placeholder = document.createElement('div');
    placeholder.className = 'services-contact-wrap';
    placeholder.innerHTML = '<strong>Contact us</strong>';
    faqTarget.parentNode.insertBefore(placeholder, faqTarget);
    placeholder.appendChild(getForm(placeholder));
  }

  // ---------- init ----------
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      var heroWrap = mountHero();
      mountFaq(heroWrap);
    });
  } else {
    var heroWrap2 = mountHero();
    mountFaq(heroWrap2);
  }
})();