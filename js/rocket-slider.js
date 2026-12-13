/* RelyStack — Rocket launcher animation slider (zero-dependency, no framework).
   Hero slider with an ascending rocket + flame + smoke on slide 1,
   then service slides. Auto-plays, pauses on hover, reduced-motion safe. */
(function () {
  'use strict';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var slider = document.querySelector('.rocket-slider');
  if (!slider) return;

  var track = slider.querySelector('.rocket-track');
  var slides = slider.querySelectorAll('.rocket-slide');
  var dots = slider.querySelectorAll('.rocket-dot');
  var prevBtn = slider.querySelector('.rocket-prev');
  var nextBtn = slider.querySelector('.rocket-next');
  var rocket = slider.querySelector('.rocket');
  var flame = slider.querySelector('.rocket-flame');

  var index = 0;
  var total = slides.length;
  var timer = null;
  var interval = 5000;

  // Show slide n (0-based). Only slide 0 gets the rocket animation.
  function show(n) {
    if (n < 0) n = total - 1;
    if (n >= total) n = 0;
    index = n;

    slides.forEach(function (s, i) {
      s.classList.toggle('active', i === index);
      if (i === index) {
        s.setAttribute('aria-hidden', 'false');
      } else {
        s.setAttribute('aria-hidden', 'true');
      }
    });
    dots.forEach(function (d, i) {
      d.classList.toggle('active', i === index);
      d.setAttribute('aria-current', i === index ? 'true' : 'false');
    });

    // Rocket animation only on slide 0; reset & re-trigger
    if (rocket && flame) {
      if (index === 0 && !reduce) {
        rocket.classList.remove('launching');
        flame.classList.remove('firing');
        // force reflow
        void rocket.offsetWidth;
        rocket.classList.add('launching');
        flame.classList.add('firing');
      } else {
        rocket.classList.remove('launching');
        flame.classList.remove('firing');
      }
    }
  }

  function next() { show((index + 1) % total); }
  function prev() { show((index - 1 + total) % total); }

  function start() {
    if (timer) return;
    timer = setInterval(next, interval);
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  // dot clicks
  dots.forEach(function (d) {
    d.addEventListener('click', function () {
      stop();
      show(parseInt(d.getAttribute('data-slide'), 10));
      start();
    });
  });
  if (prevBtn) prevBtn.addEventListener('click', function () { stop(); prev(); start(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { stop(); next(); start(); });

  // pause on hover
  slider.addEventListener('mouseenter', stop);
  slider.addEventListener('mouseleave', start);

  // keyboard
  slider.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { stop(); prev(); start(); }
    if (e.key === 'ArrowRight') { stop(); next(); start(); }
  });

  // init
  show(0);
  if (!reduce) start();
})();
