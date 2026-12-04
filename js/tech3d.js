/* RelyStack — real WebGL technology scene, local MIT Three.js.
   Uses generated image textures on 3D planes, an orbital node network and
   brand teal/forest lighting. Static fallback is the existing generated artwork. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var script = document.currentScript;
  var BASE = script ? script.src.replace(/\/js\/tech3d\.js.*$/, '') : '';
  var started = false;

  function initBrand() {
    var _s = document.currentScript;
    if (!_s) { var _all = document.getElementsByTagName('script');
      for (var _i = _all.length - 1; _i >= 0; _i--) { if (/tech3d\.js/.test(_all[_i].src)) { _s = _all[_i]; break; } } }
    var _b = _s ? _s.src.replace(/\/js\/tech3d\.js.*$/, '') : '';
    var LIGHT = _b + '/img/logo/relystack-logo-light.png?v=20261204c';
    var DARK = _b + '/img/logo/relystack-logo.png?v=20261204c';
    function logoFor(a) {
      /* light wordmark on dark backgrounds, dark wordmark on light ones */
      try {
        var cs = getComputedStyle(a);
        var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(cs.color);
        if (m) { var lum = (+m[1] * 299 + +m[2] * 587 + +m[3] * 114) / 1000; if (lum > 140) return LIGHT; }
      } catch (e) {}
      return LIGHT;
    }
    document.querySelectorAll('.nav-logo, .brand, .footer-brand').forEach(function (a) {
      if (a.dataset.tpmBrand) return;
      a.dataset.tpmBrand = '1';
      /* a logo is already installed (nav.js, or a footer written with the real logo) — keep it */
      if (a.querySelector('img.tpm-brand-logo, img.footer-brand-logo, img[src*="relystack-logo"]')) return;
      a.classList.add('tpm-brand');
      a.textContent = '';
      /* real RelyStack logo: mark + wordmark image, text fallback for a11y */
      var img = document.createElement('img');
      img.className = 'tpm-brand-logo';
      img.src = logoFor(a); img.alt = 'RelyStack';
      img.width = 132; img.height = 37; img.loading = 'eager'; img.decoding = 'sync';
      var text = document.createElement('span');
      text.className = 'tpm-brand-text'; text.textContent = 'RelyStack';
      a.appendChild(img); a.appendChild(text);
    });
  }

  function boot() {
    initBrand();
    if (started || !window.THREE) return;
    started = true;
    var hosts = document.querySelectorAll('.page-header, header.sec.dark, .desk-hero, .hero');
    Array.prototype.forEach.call(hosts, function (host) {
      if (host.offsetHeight < 100 || host.dataset.tpm3d) return;
      try { if (host.querySelector('.wps-art') || host.querySelector('.tpm-webgl')) return; } catch(_e) {}
      host.dataset.tpm3d = '1';
      try { createScene(host); }
      catch (e) { host.classList.add('tpm-webgl-fallback'); }
    });
  }

  function createScene(host) {
    var THREE = window.THREE;
    var wrap = document.createElement('div'); wrap.className = 'tpm-webgl'; wrap.setAttribute('aria-hidden', 'true');
    host.insertBefore(wrap, host.firstChild); host.classList.add('tpm-tech-host');
    var w = host.clientWidth || 1200, h = host.clientHeight || 520;
    var renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h); wrap.appendChild(renderer.domElement);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, w / h, .1, 100); camera.position.set(0, 0, 8.4);
    var group = new THREE.Group(); group.position.x = w > 760 ? 1.8 : 0.9; scene.add(group);
    var teal = 0x14b8a6, forest = 0x0f5132;
    var ico = new THREE.IcosahedronGeometry(2.15, 2);
    var wire = new THREE.LineSegments(new THREE.WireframeGeometry(ico),
      new THREE.LineBasicMaterial({ color: teal, transparent: true, opacity: .24 }));
    group.add(wire);
    var edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.45, 2.45, 2.45)),
      new THREE.LineBasicMaterial({ color: teal, transparent: true, opacity: .55 }));
    edges.rotation.set(.35, .4, .1); group.add(edges);
    var orb = new THREE.Mesh(new THREE.SphereGeometry(.48, 32, 24),
      new THREE.MeshPhongMaterial({ color: 0x061522, emissive: 0x0f5132, shininess: 90 }));
    group.add(orb);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, .012, 8, 128),
      new THREE.MeshBasicMaterial({ color: teal, transparent: true, opacity: .42 }));
    ring.rotation.x = Math.PI * .42; group.add(ring);
    var ring2 = ring.clone(); ring2.rotation.y = Math.PI * .34; group.add(ring2);
    var pointsGeo = new THREE.BufferGeometry(), pts = [];
    for (var i = 0; i < 95; i++) {
      var a = Math.random() * Math.PI * 2, r = 2.7 + Math.random() * 1.8;
      pts.push(Math.cos(a) * r, (Math.random() - .5) * 3.4, Math.sin(a) * r * .5);
    }
    pointsGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    group.add(new THREE.Points(pointsGeo, new THREE.PointsMaterial({ color: 0x5eead4, size: .026, transparent: true, opacity: .8 })));
    // The generated art is used as real 3D textured planes, not as a flat background.
    var loader = new THREE.TextureLoader();
    ['hero-flow.jpg', 'hero-mesh.jpg', 'hero-code.jpg'].forEach(function (name, i) {
      var tex = loader.load(BASE + '/img/' + name);
      tex.colorSpace = THREE.SRGBColorSpace;
      var plane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .86),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .68, side: THREE.DoubleSide }));
      var a = (i / 3) * Math.PI * 2;
      plane.position.set(Math.cos(a) * 3.4, (i - 1) * .8, Math.sin(a) * 1.1 - .4);
      plane.rotation.set(-.08, a + .5, 0); group.add(plane);
    });
    scene.add(new THREE.AmbientLight(0x8fd6c8, .8));
    var light = new THREE.PointLight(0x14b8a6, 28, 20); light.position.set(3, 2, 4); scene.add(light);
    var mx = 0, my = 0;
    host.addEventListener('pointermove', function (e) {
      var r = host.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5;
    }, { passive: true });
    var visible = true, frame = 0;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(host);
    function resize() {
      var nw = host.clientWidth || w, nh = host.clientHeight || h;
      renderer.setSize(nw, nh); camera.aspect = nw / nh; camera.updateProjectionMatrix();
      group.position.x = nw > 760 ? 1.8 : .9;
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    function tick(t) {
      if (!visible) return;
      var s = t * .001;
      group.rotation.y = s * .16 + mx * .24;
      group.rotation.x = Math.sin(s * .25) * .05 + my * .14;
      edges.rotation.x = .35 + s * .12; edges.rotation.y = .4 + s * .2;
      orb.position.y = Math.sin(s * 1.2) * .12;
      renderer.render(scene, camera); frame++;
    }
    if (reduce) { renderer.render(scene, camera); return; }
    renderer.setAnimationLoop(tick);
    host.dataset.tpm3dReady = '1';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
