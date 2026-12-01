/* WP Support Pro — art engine.
   1) Injects an animated aurora scene (SVG) into every page hero.
   2) Adds a themed line-icon badge on service pages.
   3) 3D: pointer-driven perspective tilt on every .art-frame, plus init for
      .art-cube CSS-3D cubes. All motion respects prefers-reduced-motion. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function lum(el) {
    try {
      var bg = getComputedStyle(el).backgroundColor || '';
      var n = bg.replace('rgba(', '').replace('rgb(', '').replace(')', '').split(',');
      if (n.length >= 3) return (+n[0] * .299 + +n[1] * .587 + +n[2] * .114);
    } catch (e) {}
    return 255;
  }

  var ICONS = [
    [/(security|malware|hack|ssl|firewall|hardening)/i, 'shield'],
    [/(woo|commerce|checkout|shop|store|cart)/i, 'cart'],
    [/(performance|speed|cache|cdn|vitals|optimi)/i, 'bolt'],
    [/(seo|analytics|search|console|ranking)/i, 'chart'],
    [/(n8n|workflow|automation|webhook|cron|api|integrat)/i, 'nodes'],
    [/(ai|agent|rag|chat|libre|vector|embedding|model)/i, 'bot'],
    [/(host|migration|dns|cloud|deploy|docker|container)/i, 'cloud'],
    [/(database|backup|recovery|storage)/i, 'db'],
    [/(email|marketing|crm|salesforce|hubspot|braze|klaviyo|zoho|campaign)/i, 'mail'],
    [/(whatsapp|messag|telegram|sms)/i, 'chatb'],
    [/(monitor|grafana|uptime|report|audit|alert)/i, 'gauge'],
    [/(core|update|theme|plugin|maintain|emergency|troubleshoot|support|wordpress)/i, 'gear']
  ];
  var BADGE = {
    shield: '<path class="pulse" fill="none" stroke="currentColor" stroke-width="2" d="M24 5l15 6.2v12.6c0 9.4-6.4 17-15 20.2-8.6-3.2-15-10.8-15-20.2V11.2z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M17 24.5l5 5 9.5-10"/>',
    bolt: '<path class="flick" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M27 4 12.5 27.5H22L18.5 44 35 20.5h-9.5z"/>',
    cart: '<circle class="bob" fill="none" stroke="currentColor" stroke-width="2" cx="15" cy="36" r="4.5"/><circle class="bob" style="animation-delay:.7s" fill="none" stroke="currentColor" stroke-width="2" cx="33" cy="36" r="4.5"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M8 10h5l6.5 19h15.5l6-14H15"/>',
    chart: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="bob" d="M10 38V22"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="bob" style="animation-delay:.4s" d="M20 38V10"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="bob" style="animation-delay:.8s" d="M30 38V17"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="bob" style="animation-delay:1.2s" d="M40 38V26"/>',
    nodes: '<circle class="pulse" fill="none" stroke="currentColor" stroke-width="2" cx="10" cy="14" r="5"/><circle class="pulse" style="animation-delay:.5s" fill="none" stroke="currentColor" stroke-width="2" cx="38" cy="10" r="4"/><circle class="pulse" style="animation-delay:1s" fill="none" stroke="currentColor" stroke-width="2" cx="30" cy="38" r="6"/><path fill="none" stroke="currentColor" stroke-width="1.6" d="M14.5 16 34 12M13 18l14 16M36 14l-7 19"/>',
    bot: '<rect class="bob" x="9" y="15" width="30" height="22" rx="7" fill="none" stroke="currentColor" stroke-width="2"/><circle class="pulse" cx="18" cy="25" r="2.6" fill="currentColor"/><circle class="pulse" style="animation-delay:.5s" cx="30" cy="25" r="2.6" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M24 9v6M18 33h12"/>',
    cloud: '<path class="bob" fill="none" stroke="currentColor" stroke-width="2" d="M14 33a8 8 0 0 1 1.6-15.8A11 11 0 0 1 36 19a7.5 7.5 0 0 1 0 14z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="flick" d="M18 39h14"/>',
    db: '<ellipse class="pulse" fill="none" stroke="currentColor" stroke-width="2" cx="24" cy="12" rx="14" ry="5.5"/><path fill="none" stroke="currentColor" stroke-width="2" d="M10 12v24c0 3 6.3 5.5 14 5.5s14-2.5 14-5.5V12"/><path fill="none" stroke="currentColor" stroke-width="2" d="M10 24c0 3 6.3 5.5 14 5.5S38 27 38 24"/>',
    mail: '<rect class="bob" x="7" y="12" width="34" height="24" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="flick" d="M9.5 15.5 24 27l14.5-11.5"/>',
    chatb: '<path class="bob" fill="none" stroke="currentColor" stroke-width="2" d="M40 10H8a4 4 0 0 0-4 4v16a4 4 0 0 0 4 4h4v8l9-8h19a4 4 0 0 0 4-4V14a4 4 0 0 0-4-4z"/><circle class="pulse" cx="16" cy="22" r="2.4" fill="currentColor"/><circle class="pulse" style="animation-delay:.5s" cx="24" cy="22" r="2.4" fill="currentColor"/><circle class="pulse" style="animation-delay:1s" cx="32" cy="22" r="2.4" fill="currentColor"/>',
    gauge: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M8 34a16 16 0 1 1 32 0"/><path class="spin" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M24 34l8-9"/><circle cx="24" cy="34" r="2.6" fill="currentColor"/>',
    gear: '<g class="spin"><circle fill="none" stroke="currentColor" stroke-width="2" cx="24" cy="24" r="9"/><path stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M24 6v6M24 36v6M6 24h6M36 24h6M11.3 11.3l4.3 4.3M32.4 32.4l4.3 4.3M36.7 11.3l-4.3 4.3M15.6 32.4l-4.3 4.3"/></g>'
  };

  function svgEl(html) {
    var d = document.createElement('div'); d.innerHTML = html; return d.firstChild;
  }

  function buildScene(host, dark) {
    var parts = [];
    parts.push('<ellipse class="ab ab1" cx="230" cy="130" rx="240" ry="200"/>');
    parts.push('<ellipse class="ab ab2" cx="1210" cy="170" rx="260" ry="210"/>');
    parts.push('<ellipse class="ab ab3" cx="760" cy="430" rx="300" ry="220"/>');
    parts.push('<g class="rings"><circle class="ring" cx="720" cy="260" r="190"/><circle class="ring" cx="720" cy="260" r="255"/><circle class="ring" cx="720" cy="260" r="330"/></g>');
    for (var i = 0; i < 16; i++) {
      var x = 60 + (i * 137) % 1340, y = 40 + (i * 89) % 460, r = (i % 4) * .9 + 1.4;
      parts.push('<circle class="p" cx="' + x + '" cy="' + y + '" r="' + r + '" style="animation-delay:' + (i * .45).toFixed(1) + 's"/>');
    }
    var svg = '<svg class="wps-art ' + (dark ? 'wps-art-dark' : 'wps-art-light') +
      '" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' + parts.join('') + '</svg>';
    host.insertBefore(svgEl(svg), host.firstChild);
    host.classList.add('wps-art-host');
    var st = getComputedStyle(host); if (st.position === 'static') host.style.position = 'relative';
  }

  function buildBadge(host) {
    if (host.querySelector('.wps-icon-badge')) return;
    var txt = (host.textContent || '') + ' ' + location.pathname;
    var kind = 'gear';
    for (var i = 0; i < ICONS.length; i++) { if (ICONS[i][0].test(txt)) { kind = ICONS[i][1]; break; } }
    var b = svgEl('<div class="wps-icon-badge" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none">' + BADGE[kind] + '</svg></div>');
    host.appendChild(b);
  }

  function initScenes() {
    var hosts = document.querySelectorAll('.page-header, header.sec.dark, .desk-hero, .hero');
    for (var i = 0; i < hosts.length; i++) {
      var h = hosts[i];
      if (h.querySelector('.wps-art') || h.dataset.webgl || h.classList.contains('tpm-tech-host') || h.querySelector('.tpm-webgl')) continue;
      if (h.offsetHeight < 90) continue;
      buildScene(h, lum(h) < 128);
      if (/(^| )page-header( |$)|hero/.test(h.className)) buildBadge(h);
    }
  }

  /* ── 3D: pointer tilt on image frames ── */
  function initTilt() {
    if (reduce || !window.matchMedia) return;
    if (matchMedia('(hover: none)').matches) return;
    document.querySelectorAll('.art-frame').forEach(function (f) {
      if (f.dataset.tilt) return; f.dataset.tilt = '1';
      f.style.transformStyle = 'preserve-3d';
      f.addEventListener('pointermove', function (e) {
        var r = f.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - .5;
        var py = (e.clientY - r.top) / r.height - .5;
        f.style.transform = 'perspective(1100px) rotateX(' + (-py * 7).toFixed(2) +
          'deg) rotateY(' + (px * 9).toFixed(2) + 'deg) translateY(-4px)';
        f.style.transition = 'transform .12s ease-out';
      });
      f.addEventListener('pointerleave', function () {
        f.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)';
        f.style.transform = '';
      });
    });
  }

  /* ── 3D: rotating cubes (markup opt-in: <div class="art-cube-scene"> with face spans) ── */
  function initCubes() {
    document.querySelectorAll('.art-cube').forEach(function (c) {
      if (c.dataset.built) return; c.dataset.built = '1';
      var faces = ['front', 'back', 'right', 'left', 'top', 'bottom'];
      faces.forEach(function (f) {
        var s = document.createElement('span');
        s.className = 'f ' + f;
        s.textContent = (c.dataset.labels || 'n8n,Redis,API,Docker,LibreChat,Chroma').split(',')[faces.indexOf(f)] || '';
        c.appendChild(s);
      });
    });
  }

  function init() {
    initScenes(); initCubes(); initTilt();
    document.addEventListener('DOMContentLoaded', function () { initTilt(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
