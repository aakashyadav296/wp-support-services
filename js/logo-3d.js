/* RelyStack — 3D emblem (deliverable: js/logo-3d.js)
   Three.js (local build, no CDN) + GSAP ScrollTrigger (CDN, graceful fallback
   to a rAF-throttled scroll handler when the CDN is blocked).

   Choreography: hero float → Y/Z rotate + morph on scroll → docks as the
   sticky navbar badge. Performance: rAF-throttled, IntersectionObserver pause,
   visibility gating, capped DPR. Low-power (`prefers-reduced-motion`,
   save-data, low memory, no WebGL) falls back to a CSS 3D / SVG emblem.

   Also registers window.TPM2026.magnetic() for the magnetic CTA treatment
   defined in css/modern-2026.css. */
(function () {
  'use strict';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var s = document.currentScript;
  var BASE = s ? s.src.replace(/\/js\/logo-3d\.js.*$/, '') : '';
  /* permanent click target: the floating emblem + its headline pill lead to
     the AI tools directory on every page */
  var AI_LINK = BASE ? BASE + '/ai-directory/index.html' : 'ai-directory/index.html';
  /* opt-out for pages that must not run the hero-header fade */
  var noHeaderFade = false;
  var AI_PILL_HTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg><span class="tpm-logo-cta-t">AI Tools &#8594;</span>';
  var CHAT_PILL_HTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.7 9.7 0 0 1-4-.8L3 21l1.9-4.5A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/></svg><span class="tpm-logo-cta-t">Live Chat</span>';

  /* ------------------------------------------------------------ capability */
  function lowPower() {
    try {
      var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (reduce) return 'reduced-motion';
      if (conn && conn.saveData) return 'save-data';
      if (navigator.deviceMemory && navigator.deviceMemory <= 2) return 'low-memory';
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2 && innerWidth < 900) return 'low-cpu';
      var test = document.createElement('canvas');
      var ok = !!(test.getContext('webgl2') || test.getContext('webgl') || test.getContext('experimental-webgl'));
      if (!ok) return 'no-webgl';
    } catch (e) { return 'error'; }
    return null;
  }

  /* ------------------------------------------------------------ tiny style */
  function injectStyle() {
    if (document.getElementById('tpm-logo3d-css')) return;
    var css = document.createElement('style');
    css.id = 'tpm-logo3d-css';
    css.textContent =
      '#tpm-logo-3d{position:fixed;left:0;top:0;width:133px;height:133px;z-index:60;pointer-events:auto;cursor:pointer;' +
      'will-change:transform;contain:layout style;opacity:0;transition:opacity .4s ease}' +
      '#tpm-logo-3d.ready{opacity:1}' +
      '#tpm-logo-3d canvas{display:block;width:100%;height:100%}' +
      '.tpm-logo-pills{position:absolute;right:0;top:100%;display:flex;flex-direction:column;align-items:flex-end;gap:6px;margin-top:6px}' + '#tpm-logo-3d .tpm-logo-cta,.tpm-logo-fallback .tpm-logo-cta{display:flex;flex-direction:row;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(11,17,20,.86);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.16);text-decoration:none;white-space:nowrap;pointer-events:auto;transition:opacity .25s ease;cursor:pointer;font-family:inherit;font-size:inherit;color:inherit;text-align:left}' +
      '#tpm-logo-3d .tpm-logo-cta:hover,.tpm-logo-fallback .tpm-logo-cta:hover{background:rgba(33,134,130,.92);border-color:rgba(125,211,200,.5)}' +
      '#tpm-logo-3d .tpm-logo-cta:focus-visible,.tpm-logo-fallback .tpm-logo-cta:focus-visible{outline:2px solid #5EEAD4;outline-offset:2px}' +
      
      '#tpm-logo-3d .tpm-logo-cta-t,.tpm-logo-fallback .tpm-logo-cta-t{font-size:10px;font-weight:600;color:#fff;line-height:1.25}' +
      '@media (max-width:900px){#tpm-logo-3d{width:76px;height:76px}}' +
      '@media (max-width:900px){#tpm-logo-3d .tpm-logo-cta,.tpm-logo-fallback .tpm-logo-cta{padding:4px 9px;margin-top:2px}}' +
      
      '@media (max-width:900px){#tpm-logo-3d .tpm-logo-cta-t,.tpm-logo-fallback .tpm-logo-cta-t{font-size:9px}}' +
      '@media (max-width:900px){.tpm-logo-fallback{width:84px;height:84px}}' +
      '.tpm-logo-fallback{position:fixed;right:16px;top:80px;width:76px;height:76px;z-index:60;pointer-events:auto;cursor:pointer}' +
      '@media (max-width:900px){.tpm-logo-fallback{right:10px;top:72px;width:56px;height:56px}}' +
      '.tpm-logo-fallback .ring{transform-origin:50% 50%;animation:tpm-spin 26s linear infinite}' +
      '.tpm-logo-fallback .ring2{animation-duration:38s;animation-direction:reverse}' +
      '.tpm-logo-fallback .core{animation:tpm-float 5.5s ease-in-out infinite;transform-origin:50% 50%}' +
      '@keyframes tpm-spin{to{transform:rotate(360deg)}}' +
      '@keyframes tpm-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}' +
      '@media (prefers-reduced-motion: reduce){' +
      '.tpm-logo-fallback .ring,.tpm-logo-fallback .core{animation:none}}' +
      /* the badge floats top-right, so the logo ticker fades out beneath it
         instead of scrolling its logos through the emblem */
      '.marquee{position:relative}' +
      '.marquee::after{content:"";position:absolute;top:0;right:0;bottom:0;width:200px;' +
      'background:linear-gradient(to right,transparent 0,var(--ground-alt,#FAFAF7) 40px);' +
      'pointer-events:none;z-index:2}' +
      '@media (max-width:900px){.marquee::after{width:120px;background:linear-gradient(to right,transparent 0,var(--ground-alt,#FAFAF7) 30px)}}';
    document.head.appendChild(css);
  }

  /* ------------------------------------------------------------ svg emblem */
  var FALLBACK_SVG =
    '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
    '<g class="ring" fill="none" stroke="#0D9488" stroke-width="1.6" opacity=".9">' +
    '<ellipse cx="50" cy="50" rx="44" ry="16"/></g>' +
    '<g class="ring ring2" fill="none" stroke="#0F5132" stroke-width="1.4" opacity=".8">' +
    '<ellipse cx="50" cy="50" rx="16" ry="44"/></g>' +
    '<g class="core">' +
    '<polygon points="50,18 78,34 78,66 50,82 22,66 22,34" fill="url(#lg)" stroke="#5eead4" stroke-width="1"/>' +
    '<text x="50" y="58" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="20" ' +
    'font-weight="700" fill="#e0fbf5">R</text></g>' +
    '<defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#0D9488"/><stop offset="1" stop-color="#0F5132"/></linearGradient></defs></svg>';

  /* The emblem is a permanent click target to the AI tools directory.
     Both the WebGL host and the SVG fallback get the same pill + handlers. */
  function attachPill(hostEl) {
    if (!hostEl || hostEl.querySelector('.tpm-logo-cta')) return;
    var pillsWrap = document.createElement('div');
    pillsWrap.className = 'tpm-logo-pills';
    var pill = document.createElement('a');
    pill.className = 'tpm-logo-cta';
    pill.href = AI_LINK;
    pill.innerHTML = AI_PILL_HTML;
    pill.setAttribute('aria-label', 'AI tools directory: 90+ free tools');
    pillsWrap.appendChild(pill);
    /* Live Chat pill — opens the live chat widget via the shared .wps-open-chat
       class that support.js wires up. Distinct class so the AI Tools pill keeps
       its own delegation. */
    var chatPill = document.createElement('button');
    chatPill.type = 'button';
    chatPill.className = 'tpm-logo-cta tpm-logo-cta-chat wps-open-chat';
    chatPill.innerHTML = CHAT_PILL_HTML;
    chatPill.setAttribute('aria-label', 'Open live chat');
    /* The pill is added after support.js wires .wps-open-chat at build time,
       so we wire the click here. Trigger the real launch button (its listener
       calls open(true)) — no duplicate panel logic. Falls back to the
       .wps-open-chat delegation if support.js re-runs on load. */
    chatPill.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var launch = document.getElementById('wps-launch');
      if (launch) { launch.click(); return; }
      var open = document.querySelector('.wps-open-chat:not(.tpm-logo-cta-chat)');
      if (open) { open.click(); return; }
    });
    pillsWrap.appendChild(chatPill);
    hostEl.appendChild(pillsWrap);
    /* RC-3: no role=link/tabindex on the host — it WRAPS interactive controls,
       and nested interactive controls are an a11y defect. The anchors/buttons
       are the controls; the host keeps only its click delegation. */
    hostEl.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.tpm-logo-cta')) return; // native anchor
      window.location.href = AI_LINK;
    });
    hostEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.location.href = AI_LINK; }
    });
  }

  function renderFallback() {
    injectStyle();
    var host = document.createElement('div');
    host.className = 'tpm-logo-fallback';
    host.setAttribute('aria-hidden', 'true');
    host.innerHTML = FALLBACK_SVG;
    document.body.appendChild(host);
    attachPill(host);
  }

  /* ------------------------------------------------------------ three boot */
  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise(function (resolve, reject) {
      var el = document.createElement('script');
      el.src = BASE + '/js/three.min.js';
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error('three timeout')); } }, 8000);
      el.onload = function () { if (!done) { done = true; clearTimeout(t); window.THREE ? resolve(window.THREE) : reject(new Error('three missing')); } };
      el.onerror = function () { if (!done) { done = true; clearTimeout(t); reject(new Error('three blocked')); } };
      document.head.appendChild(el);
    });
  }

  function loadGsap() {
    /* Optional: spec asks for GSAP ScrollTrigger; without it we use the
       built-in rAF scroll driver with identical setProgress() semantics. */
    if (window.gsap && window.ScrollTrigger) return Promise.resolve();
    return new Promise(function (resolve) {
      var pending = 2, done = false;
      function ok() { if (--pending <= 0 && !done) { done = true; resolve(); } }
      function fail() { if (!done) { done = true; resolve(); } }
      var timer = setTimeout(fail, 6000);
      var s1 = document.createElement('script');
      s1.src = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js';
      s1.onload = function () { ok(); };
      s1.onerror = fail;
      var s2 = document.createElement('script');
      s2.src = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js';
      s2.onload = function () {
        if (window.gsap && window.ScrollTrigger) { window.gsap.registerPlugin(window.ScrollTrigger); }
        clearTimeout(timer); ok();
      };
      s2.onerror = function () { clearTimeout(timer); fail(); };
      document.head.appendChild(s1); document.head.appendChild(s2);
    });
  }

  /* ------------------------------------------------------------ the scene */
  function createScene(THREE, host) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || 133, host.clientHeight || 133, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
    camera.position.set(0, 0.2, 4.6);
    camera.lookAt(0, 0, 0);

    var group = new THREE.Group();
    scene.add(group);

    /* PBR emblem: faceted core + orbit rings + node network */
    var coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d9488, metalness: 0.62, roughness: 0.22,
      clearcoat: 1, clearcoatRoughness: 0.28,
      emissive: 0x0b1f1a, emissiveIntensity: 0.4
    });
    var core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 1), coreMat);
    group.add(core);

    var wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.07, 1)),
      new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.35 })
    );
    group.add(wire);

    var ringMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f5132, metalness: 0.85, roughness: 0.15,
      emissive: 0x0b3d2e, emissiveIntensity: 0.25
    });
    var nodeMat = new THREE.MeshPhysicalMaterial({ color: 0x14b8a6, metalness: 0.3, roughness: 0.4, emissive: 0x0d9488, emissiveIntensity: 0.6 });
    var rings = [];
    var orbiters = [];
    var ringDefs = [
      { r: 1.55, tilt: [Math.PI / 2.1, 0.2], tube: 0.02, precess: 0.34, ride: 0.62 },
      { r: 1.75, tilt: [Math.PI / 3.2, Math.PI / 5], tube: 0.018, precess: -0.24, ride: -0.44 },
      { r: 1.95, tilt: [Math.PI / 1.8, -Math.PI / 4], tube: 0.016, precess: 0.17, ride: 0.31 }
    ];
    ringDefs.forEach(function (d) {
      /* precess: the orbit plane revolves around the core (the orbit itself) */
      var precess = new THREE.Group();
      group.add(precess);
      /* tilt: fixed inclination of this orbit */
      var tiltPivot = new THREE.Group();
      tiltPivot.rotation.set(d.tilt[0], d.tilt[1], 0);
      precess.add(tiltPivot);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(d.r, d.tube, 10, 96), ringMat);
      tiltPivot.add(ring);
      rings.push(ring);
      /* rider: the satellite travels ON the ring (same plane, same radius) */
      var rider = new THREE.Group();
      tiltPivot.add(rider);
      var node = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), nodeMat);
      node.position.set(d.r, 0, 0);
      rider.add(node);
      orbiters.push({ precess: precess, rider: rider, precessSpeed: d.precess, rideSpeed: d.ride, phase: Math.random() * Math.PI * 2 });
    });

    /* rim lighting: brand teal back-left, deep teal back-right, light teal top */
    scene.add(new THREE.AmbientLight(0x243a34, 0.9));
    var key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2.5, 3, 4);
    scene.add(key);
    var rim1 = new THREE.PointLight(0x14b8a6, 36, 14, 2);
    rim1.position.set(-3, -1.5, 2.5);
    scene.add(rim1);
    var rim2 = new THREE.PointLight(0x218682, 30, 14, 2);
    rim2.position.set(3, 1.5, -2.5);
    scene.add(rim2);
    var rim3 = new THREE.PointLight(0x5eead4, 14, 12, 2);
    rim3.position.set(0, 3, -3);
    scene.add(rim3);

    /* procedural environment (canvas gradient cube → PMREM) for real PBR reflections */
    try {
      var faces = [];
      for (var i = 0; i < 6; i++) {
        var cv = document.createElement('canvas');
        cv.width = cv.height = 32;
        var ctx = cv.getContext('2d');
        var g = ctx.createLinearGradient(0, 0, 0, 32);
        g.addColorStop(0, '#233f38'); g.addColorStop(0.55, '#0f172a'); g.addColorStop(1, '#020617');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
        faces.push(cv);
      }
      var cube = new THREE.CubeTexture(faces);
      cube.needsUpdate = true;
      var pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      var rt = pmrem.fromCubemap(cube);
      scene.environment = rt.texture;
      pmrem.dispose();
    } catch (e) { /* env is a bonus; lights carry the look */ }

    /* per-frame orbit choreography */
    function animate(t) {
      for (var i = 0; i < orbiters.length; i++) {
        var o = orbiters[i];
        o.precess.rotation.y = t * o.precessSpeed;
        o.rider.rotation.z = o.phase + t * o.rideSpeed;
      }
      core.rotation.y = t * 0.17;
      core.rotation.x = Math.sin(t * 0.21) * 0.06;
      wire.rotation.y = -t * 0.12;
      group.rotation.z = Math.sin(t * 0.13) * 0.05;
    }
    return { renderer: renderer, scene: scene, camera: camera, group: group, core: core, wire: wire, rings: rings, orbiters: orbiters, animate: animate, lights: [rim1, rim2, rim3] };
  }

  /* ------------------------------------------------------------ choreography */
  function startLogo() {
    injectStyle();
    try { noHeaderFade = !!(document.body && document.body.hasAttribute('data-logo-nofade')); } catch (e) {}
    var reason = lowPower();
    if (!reason && innerWidth < 900) reason = 'narrow-viewport'; /* mobile gets the lightweight SVG emblem */
    if (reason) {
      renderFallback();
      window.TPM2026 = window.TPM2026 || {};
      window.TPM2026.logoMode = 'fallback:' + reason;
      initMagnetic();
      return;
    }

    var host = document.getElementById('tpm-logo-3d');
    if (!host) {
      host = document.createElement('div');
      host.id = 'tpm-logo-3d';
      host.setAttribute('aria-hidden', 'true');
      document.body.appendChild(host);
    }
    host.classList.add('ready');
    attachPill(host);

    /* no hero (inner pages): pin the emblem to the bottom-right corner
       permanently instead of running the hero float/dock choreography */
    var realHero = document.querySelector('header.sec.dark.hero, header.hero');
    var staticMode = !realHero;
    var hero = realHero || document.body;
    var navBrand = document.querySelector('#tpm-nav .brand');

    loadThree().then(function (THREE) {
      var built = createScene(THREE, host);
      if (!built) { host.remove(); renderFallback(); initMagnetic(); return; }
      var renderer = built.renderer, scene = built.scene, camera = built.camera, group = built.group;
      var rings = built.rings, core = built.core, wire = built.wire;

      function size() {
        var w = host.clientWidth || 133, h = host.clientHeight || 133;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      size();

      /* anchor positions: hero start + dock target (nav brand) */
      var anchor = { heroX: 0, heroY: 0, dockX: 0, dockY: 0, dockScale: 0.34 };
      // Cache header element reference
      var heroHeader = document.querySelector('header.sec.dark.hero');
      
      function measure() {
        var hr = hero.getBoundingClientRect();
        /* BADGE ANCHOR: the emblem is a fixed badge pinned to the TOP-RIGHT of
           the viewport, just under the sticky nav. It no longer parks in the
           bottom-right corner (where it used to cover the footer's channel
           picker and the live-chat FAB) and it no longer docks into the
           navbar, so the nav logo always stays visible. */
        var navEl = document.getElementById('tpm-nav');
        var navH = navEl ? Math.round(navEl.getBoundingClientRect().height) : 0;
        var bs = host.clientWidth || 133;
        anchor.heroX = Math.max(12, innerWidth - bs - 16);
        anchor.heroY = navH + 14;
        anchor.dockX = anchor.heroX; anchor.dockY = anchor.heroY;
        anchor.dockScale = 1;
        if (staticMode) {
          heroVisibleTop = 0; heroVisibleH = Math.max(320, document.body.scrollHeight + 120);
          return;
        }
        // hero visibility window (used by the rAF gate)
        heroVisibleTop = Math.max(0, hr.top + window.scrollY - 120);
        heroVisibleH = Math.max(320, hr.height + 120);
        // Store initial header position
        if (heroHeader && !noHeaderFade && anchor.headerY === undefined) {
          var hr2 = heroHeader.getBoundingClientRect();
          anchor.headerY = hr2.top;
          anchor.headerH = hr2.height;
        }
      }
      measure();

      var heroVisibleTop = 0, heroVisibleH = 800;
      var target = { p: 0, mx: 0, my: 0 };
      var cur = { p: 0, mx: 0, my: 0, y: 0, x: 0, s: 1 };
      var heroVisible = true, docked = false, rafId = 0;

      /* pointer parallax — stored, applied inside the single rAF loop */
      if (matchMedia('(pointer: fine)').matches && !reduce) {
        window.addEventListener('pointermove', function (e) {
          target.mx = (e.clientX / innerWidth) * 2 - 1;
          target.my = (e.clientY / innerHeight) * 2 - 1;
        }, { passive: true });
      }

      function setProgress(p) {
        target.p = p < 0 ? 0 : p > 1 ? 1 : p;
      }

      /* GSAP ScrollTrigger when available, rAF scroll driver otherwise */
      loadGsap().then(function () {
        if (window.gsap && window.ScrollTrigger && !reduce) {
          window.ScrollTrigger.create({
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
            onUpdate: function (self) { setProgress(self.progress); }
          });
        } else if (!reduce) {
          var ticking = false;
          window.addEventListener('scroll', function () {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(function () {
              var hr = hero;
              var top = hr.getBoundingClientRect().top;
              var span = Math.max(hr.offsetHeight - 120, 1);
              var p = -top / span;
              setProgress(p);
              ticking = false;
            });
          }, { passive: true });
        }
      });

      /* visibility gating: one long-running rAF loop, render work skipped
         (not scheduled away) when the hero is out of view — IO pause without
         any wake-on-scroll deadlock. */
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          heroVisible = entries[0].isIntersecting;
        }, { threshold: 0 }).observe(hero);
      }

      var resizeT = null;
      window.addEventListener('resize', function () {
        clearTimeout(resizeT);
        resizeT = setTimeout(function () { measure(); size(); if (heroVisible || docked) renderer.render(scene, camera); }, 140);
      });

            function tick() {
        var p = Math.max(0, Math.min(1, (scrollY - heroVisibleTop) / heroVisibleH));
        if (staticMode) { cur.p = 0; } else { cur.p += (p - cur.p) * 0.08; }
        cur.mx += (target.mx - cur.mx) * 0.08;
        cur.my += (target.my - cur.my) * 0.08;

        /* BADGE TRANSFORM: pinned to the top-right of the viewport with a
           touch of pointer parallax. It never scales down, never hides and
           never moves into the nav, so it cannot cover the chat FAB. */
        var x = anchor.heroX + cur.mx * 5;
        var y = anchor.heroY + cur.my * 5;
        host.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
        if (!host.classList.contains('visible')) host.classList.add('visible');

        /* HEADER FLOW: hero header fades out and moves up as the hero scrolls away */
        if (heroHeader && anchor.headerY !== undefined) {
          var headerProgress = Math.min(1, cur.p * 1.2); // header animates slightly faster
          /* transform is RELATIVE: 0 at rest, moves up by its own height */
          var headerY = -anchor.headerH * headerProgress;
          var headerOpacity = Math.max(0, 1 - headerProgress * 1.5);
          heroHeader.style.transform = 'translate3d(0,' + headerY.toFixed(1) + 'px,0)';
          heroHeader.style.opacity = headerOpacity.toFixed(3);
          heroHeader.style.transition = 'none'; // we control it via rAF
        }

        /* 3D ORBIT: each ring precesses around the core while its satellite
           rides the ring. This is the animation the rings were built for. */
        if (built.animate) built.animate(performance.now() / 1000);

        if (!document.hidden) renderer.render(scene, camera);
        rafId = requestAnimationFrame(tick);
      }      function ringBase(r) {
        if (r.__baseRX == null) r.__baseRX = r.rotation.x;
        return r.__baseRX;
      }

      window.TPM2026 = window.TPM2026 || {};
      window.TPM2026.logoMode = 'webgl';
      /* test/debug seam: run one frame synchronously (also used on resize).
        Hero visibility can be force-reset so a frame renders even when the
        IntersectionObserver has paused the loop. */
      window.TPM2026.logoTick = function (forceVisible) {
        if (forceVisible) heroVisible = true;
        try { tick(); } catch (e) { /* never throw from the seam */ }
      };
      initMagnetic();
      requestAnimationFrame(tick);
    }).catch(function () {
      host.remove();
      renderFallback();
      window.TPM2026 = window.TPM2026 || {};
      window.TPM2026.logoMode = 'fallback:three-failed';
      initMagnetic();
    });
  }

  /* ------------------------------------------------------------ magnetic CTAs */
  var magneticBound = false;
  function initMagnetic() {
    if (magneticBound) return;
    magneticBound = true;
    window.TPM2026 = window.TPM2026 || {};
    if (!matchMedia('(pointer: fine)').matches || reduce) return;
    var nodes = [];
    function scan() { nodes = Array.prototype.slice.call(document.querySelectorAll('.m26-magnetic')); }
    scan();
    setTimeout(scan, 1500); /* late-rendered nav CTAs */

    var queued = false;
    window.addEventListener('pointermove', function (e) {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          var r = n.getBoundingClientRect();
          var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          var dx = e.clientX - cx, dy = e.clientY - cy;
          var dist = Math.sqrt(dx * dx + dy * dy);
          var reach = 96 + r.width / 6;
          if (dist < reach) {
            var pull = (1 - dist / reach) * 7;
            var ang = Math.atan2(dy, dx);
            n.style.transform = 'translate(' + (Math.cos(ang) * pull).toFixed(2) + 'px,' + (Math.sin(ang) * pull).toFixed(2) + 'px) scale(1.03)';
          } else if (n.style.transform) {
            n.style.transform = '';
          }
        }
      });
    }, { passive: true });
  }

  /* ------------------------------------------------------------ boot */
  function boot() {
    try { startLogo(); } catch (e) { renderFallback(); }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else { boot(); }
})();