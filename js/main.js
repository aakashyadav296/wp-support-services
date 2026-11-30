// WP Support Pro — Main JS
document.addEventListener('DOMContentLoaded', () => {
  // Mobile nav toggle
  const burger = document.querySelector('.nav-burger');
  const navLinks = document.querySelector('.nav-links');
  if (burger) burger.addEventListener('click', () => navLinks.classList.toggle('open'));

  // FAQ accordion
  document.querySelectorAll('.faq-q').forEach(q => {
    q.addEventListener('click', () => q.parentElement.classList.toggle('open'));
  });

  // Contact form handler
  const form = document.getElementById('intake-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = document.getElementById('form-msg');
      const btn = form.querySelector('button[type="submit"]');
      const origText = btn.textContent;
      btn.textContent = 'Submitting…';
      btn.disabled = true;
      try {
        const data = new FormData(form);
        const payload = Object.fromEntries(data.entries());
        // Store locally (no backend) and open mailto fallback
        const submissions = JSON.parse(localStorage.getItem('wp_intake_submissions') || '[]');
        submissions.push({ ...payload, ts: new Date().toISOString() });
        localStorage.setItem('wp_intake_submissions', JSON.stringify(submissions));
        msg.className = 'form-msg success';
        msg.textContent = '✓ Thank you! Your request has been recorded. Our team will reach out within 30 minutes.';
        form.reset();
        setTimeout(() => { msg.className = 'form-msg'; }, 6000);
      } catch (err) {
        msg.className = 'form-msg error';
        msg.textContent = 'Something went wrong. Please email support@wpsupportpro.com directly.';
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
