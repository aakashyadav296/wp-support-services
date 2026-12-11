// RelyStack — Main JS
document.addEventListener('DOMContentLoaded', () => {
  // Mobile nav toggle
  const burger = document.querySelector('.nav-burger');
  const navLinks = document.querySelector('.nav-links');
  if (burger) burger.addEventListener('click', () => navLinks.classList.toggle('open'));

  // FAQ accordion
  document.querySelectorAll('.faq-q').forEach(q => {
    q.addEventListener('click', () => q.parentElement.classList.toggle('open'));
  });

  // Contact form handler — creates a REAL support ticket (offline -> Teams/email).
  const form = document.getElementById('intake-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = document.getElementById('form-msg');
      const btn = form.querySelector('button[type="submit"]');
      const origText = btn.textContent;
      btn.textContent = 'Submitting…';
      btn.disabled = true;
      const payload = Object.fromEntries(new FormData(form).entries());
      const pick = (id) => {
        const s = form.querySelector(id);
        return s && s.selectedOptions && s.selectedOptions[0] ? s.selectedOptions[0].text.trim() : '';
      };
      const ticket = {
        name: payload.name || '',
        email: payload.email || '',
        subject: (payload.description || '').split('\n')[0].slice(0, 80) || 'Support request',
        description: (payload.description || '') +
          (pick('#plan') ? '\nPreferred plan: ' + pick('#plan') : '') +
          (payload.phone ? '\nPhone: ' + payload.phone : '') +
          (payload.pref ? '\nPreferred contact: ' + payload.pref : ''),
        pref: payload.pref || '',
        priority: 'normal',
        site_url: payload.website || ''
      };
      try {
              // Resolve the API base: local Docker origin (same-origin) or the public
              // tunnel from api-base.json. Falls back to the relative path (local only).
              let apiUrl = 'api/tickets';
              const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ||
                            location.port === '8088' || location.port === '8090';
              if (!local) {
                try {
                  const seg = location.pathname.match(/^\/[^/]+\//);
                  const cfg = await fetch((seg ? seg[0] : '/') + 'api-base.json', { cache: 'no-store' });
                  if (cfg.ok) {
                    const j = await cfg.json();
                    if (j && j.api_base) apiUrl = String(j.api_base).replace(/\/+$/, '') + '/api/tickets';
                  }
                } catch (_) {}
              }
              const r = await fetch(apiUrl, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ticket)
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const out = await r.json();
        if (!out.ticket) throw new Error('no ticket');
        try {
          const subs = JSON.parse(localStorage.getItem('wp_intake_submissions') || '[]');
          subs.push({ ...payload, ticket: out.ticket.id, ts: new Date().toISOString() });
          localStorage.setItem('wp_intake_submissions', JSON.stringify(subs));
        } catch (_) {}
        msg.className = 'form-msg success';
        msg.textContent = '✓ Thank you! Your request is ' + out.ticket.id +
          '. We will email ' + out.ticket.email + ' shortly. Need us right now? Use the Teams button above.';
        form.reset();
        setTimeout(() => { msg.className = 'form-msg'; }, 8000);
      } catch (err) {
        const summary = 'Support request: ' + ticket.subject + '\nFrom: ' + ticket.name +
          ' <' + ticket.email + '>\nSite: ' + (ticket.site_url || '-') + '\n\n' + ticket.description;
        const teams = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com&message=' +
          encodeURIComponent(summary.slice(0, 900));
        const mail = 'mailto:aakashyadav2963@gmail.com?subject=' +
          encodeURIComponent('Support request: ' + ticket.subject) + '&body=' + encodeURIComponent(summary);
        try {
          const subs = JSON.parse(localStorage.getItem('wp_intake_submissions') || '[]');
          subs.push({ ...payload, ts: new Date().toISOString(), offline: true });
          localStorage.setItem('wp_intake_submissions', JSON.stringify(subs));
        } catch (_) {}
        msg.className = 'form-msg success';
        msg.textContent = '';
        msg.appendChild(document.createTextNode('Saved on this device. The desk is offline right now, but nothing was lost. Send it to an engineer: '));
        const a = document.createElement('a'); a.href = teams; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Chat on Teams';
        const b = document.createElement('a'); b.href = mail; b.textContent = 'Email us';
        msg.appendChild(a); msg.appendChild(document.createTextNode(' · ')); msg.appendChild(b);
      } finally {
        btn.textContent = origText;
        btn.disabled = false;
      }
    });
  }

  // Animate stats counting
  document.querySelectorAll('.stat-num[data-count]').forEach(el => {
    const target = parseInt(el.dataset.count.replace(/\+/g, ''));
    if (isNaN(target)) return;
    let current = 0;
    const step = Math.ceil(target / 60);
    const timer = setInterval(() => {
      current += step;
      if (current >= target) { current = target; clearInterval(timer); }
      el.textContent = current.toLocaleString() + '+';
    }, 25);
  });

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const target = document.querySelector(a.getAttribute('href'));
      if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); }
    });
  });
});
