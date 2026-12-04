/* ── RelyStack — Free Tools Hub ───────────────────────────────
   registry render + search/filter + 5 flagship tools + lead capture.
   No dependencies, no external calls except the (optional) WordPress.org
   salt API and the on-device Chrome AI session. */
(function () {
  'use strict';

  var TEAMS = 'https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
  var LEAD_EMAIL = 'aakashyadav2963@gmail.com';
  var LEAD_KEY = 'tpm_tool_leads_v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&', '<': '<', '>': '>', '"': '"', "'": "'" }[ch];
    });
  }
  function slugify(s) {
    return String(s || '').toLowerCase().replace(/['"]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'campaign';
  }
  function copyText(text, btn, doneLabel) {
    var done = function () {
      var old = btn.textContent; btn.textContent = doneLabel || 'Copied ✓';
      setTimeout(function () { btn.textContent = old; }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacy(); });
      return;
    }
    legacy();
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { btn.textContent = 'Press Ctrl+C'; setTimeout(function () { btn.textContent = old2(); }, 2500); }
      document.body.removeChild(ta);
    }
    function old2() { return btn.getAttribute('data-label') || 'Copy'; }
  }
  function download(name, text) {
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }

  /* ── theme: dark default, light via toggle / OS preference ── */
  (function theme() {
    var KEY = 'tpm_tools_theme';
    var btn = $('tp-theme-toggle');
    function apply(v) {
      if (v) { document.documentElement.setAttribute('data-theme', v); }
      else { document.documentElement.removeAttribute('data-theme'); }
      try { if (v) { localStorage.setItem(KEY, v); } else { localStorage.removeItem(KEY); } } catch (e) {}
      if (btn) { btn.textContent = (v === 'light') ? '🌙 Dark' : '☀️ Light'; }
    }
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    apply(saved);
    if (btn) {
      btn.addEventListener('click', function () {
        var cur = document.documentElement.getAttribute('data-theme');
        if (!cur) {
          var osLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
          apply(osLight ? 'dark' : 'light');
        } else { apply(cur === 'light' ? 'dark' : 'light'); }
      });
    }
  })();

  /* ── lead-capture modal ─────────────────────────────────────────── */
  var lead = {
    modal: $('tp-modal'), body: $('tp-modal-body'), pending: null,
    open: function (opts) {
      if (!lead.modal || !lead.body) { return; }
      lead.pending = opts;
      lead.body.innerHTML =
        '<button type="button" class="tp-modal-x" id="tp-modal-x" aria-label="Close">&times;</button>' +
        '<h3 id="tp-modal-t"></h3>' +
        '<p class="why" id="tp-modal-why"></p>' +
        '<div id="tp-modal-form">' +
        '  <div class="tp-field"><label for="tp-lead-email">Work email</label>' +
        '    <input type="email" id="tp-lead-email" autocomplete="email" placeholder="you@company.com" spellcheck="false">' +
        '    <span class="hint">We email the report plus a short implementation checklist. No newsletter.</span>' +
        '    <div class="err tp-hidden" id="tp-lead-err"></div></div>' +
        '  <div class="tp-actions"><button type="button" class="tp-btn" id="tp-lead-submit">Send me this report</button>' +
        '  <button type="button" class="tp-btn quiet" id="tp-lead-download">Just download it</button></div>' +
        '  <p class="consent">Your email is stored only to send this report — see the <a href="../privacy-policy.html">Privacy Policy</a> ' +
        '  and <a href="../cookie-policy.html">Cookie Policy</a>. Prefer a human? <a href="../contact.html">Use the contact form</a>.</p>' +
        '</div>';
      $('tp-modal-t').textContent = opts.title || 'Save this output';
      $('tp-modal-why').textContent = opts.why || '';
      lead.modal.classList.add('open');
      document.body.style.overflow = 'hidden';
      $('tp-modal-x').addEventListener('click', lead.close);
      $('tp-lead-download').addEventListener('click', function () {
        if (opts.output) { download((opts.file || 'tpm-tool-output') + '.txt', opts.output); }
        lead.close();
      });
      $('tp-lead-submit').addEventListener('click', function () {
        var v = $('tp-lead-email').value.trim();
        var err = $('tp-lead-err');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
          err.textContent = 'Enter a valid email address.'; err.classList.remove('tp-hidden');
          $('tp-lead-email').focus(); return;
        }
        err.classList.add('tp-hidden');
        var lead$ = { email: v, tool: opts.title, at: new Date().toISOString(),
                      url: location.href, output: (opts.output || '').slice(0, 20000) };
        try {
          var all = JSON.parse(localStorage.getItem(LEAD_KEY) || '[]');
          all.push(lead$); localStorage.setItem(LEAD_KEY, JSON.stringify(all));
        } catch (e) {}
        lead.success(lead$);
      });
      setTimeout(function () { var f = $('tp-lead-email'); if (f) { f.focus(); } }, 80);
    },
    success: function (rec) {
      var subject = 'Free tool output: ' + (rec.tool || 'RelyStack tools hub');
      var body = 'Requested by: ' + rec.email + '\nTool: ' + (rec.tool || '') +
        '\nLink: ' + rec.url + '\n\n--- output ---\n\n' + (rec.output || '') +
        '\n\n--- end output ---\n';
      var mailto = 'mailto:' + LEAD_EMAIL + '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);
      lead.body.innerHTML =
        '<button type="button" class="tp-modal-x" id="tp-modal-x" aria-label="Close">&times;</button>' +
        '<div class="done"><div class="mark">✅</div><h4>Report captured</h4>' +
        '<p>Send it to your inbox (and to us, so an engineer can follow up) in one click:</p>' +
        '<div class="tp-actions">' +
        '<a class="tp-btn" id="tp-modal-mail" href="' + mailto + '">Email me this report</a>' +
        '<button type="button" class="tp-btn quiet" id="tp-modal-dl2">Download .txt</button>' +
        '</div>' +
        '<p style="margin-top:14px;font-size:.8rem;">Or get it implemented instead — <a href="../contact.html">free diagnosis</a> ' +
        'or <a href="' + TEAMS + '" target="_blank" rel="noopener">Teams chat</a>.</p></div>';
      $('tp-modal-x').addEventListener('click', lead.close);
      $('tp-modal-dl2').addEventListener('click', function () {
        if (rec.output) { download('tpm-tool-output.txt', rec.output); }
      });
    },
    close: function () {
      if (lead.modal) { lead.modal.classList.remove('open'); }
      document.body.style.overflow = '';
    }
  };
  if (lead.modal) {
    lead.modal.addEventListener('click', function (e) { if (e.target === lead.modal || e.target.classList.contains('tp-modal-back')) { lead.close(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { lead.close(); } });
  }
  function openLead(o) { lead.open(o); }
  function outputBox(id, toolName, file) {
    var pre = $(id);
    return {
      set: function (text) {
        if (!pre) { return; }
        pre.textContent = text;
        pre.setAttribute('data-output', text);
      },
      get: function () { return pre ? (pre.getAttribute('data-output') || pre.textContent) : ''; },
      wire: function () {
        var bar = document.getElementById(id + '-actions');
        if (!bar) { return; }
        bar.querySelectorAll('[data-act]').forEach(function (b) {
          b.addEventListener('click', function () {
            var act = b.getAttribute('data-act');
            var out = pre ? (pre.getAttribute('data-output') || pre.textContent) : '';
            if (act === 'copy') { copyText(out, b); }
            if (act === 'download') { download(file || 'output.txt', out); }
            if (act === 'email') { openLead({ title: toolName, why: 'Get the generated output by email — plus the short checklist to apply it.', output: out, file: file || 'output' }); }
          });
        });
      }
    };
  }

  /* ── flagship 1: wp-config.php salt generator ───────────────────── */
  var SALT_KEYS = ['AUTH_KEY', 'SECURE_AUTH_KEY', 'LOGGED_IN_KEY', 'NONCE_KEY',
                   'AUTH_SALT', 'SECURE_AUTH_SALT', 'LOGGED_IN_SALT', 'NONCE_SALT'];
  var SALT_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' +
                   '!@#$%^&*()-_ []{}<>~`+=,.;:/?|';
  function localSalt() {
    var out = '';
    var rnd = new Uint32Array(64);
    (window.crypto && window.crypto.getRandomValues ? window.crypto.getRandomValues(rnd) : null);
    for (var i = 0; i < 64; i++) {
      var r = rnd[i] || Math.floor(Math.random() * 0xffffffff);
      out += SALT_CHARS[r % SALT_CHARS.length];
    }
    return out;
  }
  function saltsBlock(keys) {
    return keys.map(function (k) {
      return "define( '" + k.name + "',         '" + k.value + "' );";
    }).join('\n');
  }
  (function saltsTool() {
    var btn = $('salt-generate'), note = $('salt-note'), box = outputBox('salt-out', 'wp-config.php salts', 'wp-config-salts');
    function generate() {
      btn.disabled = true; btn.textContent = 'Generating…';
      note.className = 'tp-note info'; note.textContent = 'Requesting fresh keys from api.wordpress.org…';
      var timeout = setTimeout(function () { finish(localKeys(), 'Local fallback (offline or blocked request) — keys generated with crypto.getRandomValues in this browser.'); }, 8000);
      function finish(keys, msg) {
        clearTimeout(timeout);
        var text = "/**\n * WordPress security keys and salts — replace the eight define() lines below in wp-config.php.\n * Generated " + new Date().toISOString().slice(0, 19).replace('T', ' ') + " UTC by RelyStack tools hub.\n * Rotate again after any suspected compromise, and log every user out once.\n */\n\n" + saltsBlock(keys);
        box.set(text);
        note.className = 'tp-note info'; note.textContent = msg;
        btn.disabled = false; btn.textContent = 'Regenerate keys';
      }
      function localKeys() { return SALT_KEYS.map(function (k) { return { name: k, value: localSalt() }; }); }
      fetch('https://api.wordpress.org/secret-key/1.1/salt/', { cache: 'no-store' })
        .then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.text(); })
        .then(function (txt) {
          if (!/AUTH_KEY/.test(txt)) { throw new Error('unexpected payload'); }
          var keys = [];
          txt.replace(/\r/g, '').split('\n').forEach(function (line) {
            var m = line.match(/define\(\s*'([A-Z_]+)'\s*,\s*'([^']*)'\s*\)/);
            if (m && SALT_KEYS.indexOf(m[1]) >= 0) { keys.push({ name: m[1], value: m[2] }); }
          });
          if (keys.length !== 8) { throw new Error('incomplete payload'); }
          box.set(txt.replace(/\s+$/, '') + '\n');
          note.className = 'tp-note info';
          note.textContent = 'Keys served by the official WordPress.org secret-key API (api.wordpress.org). Paste the eight define() lines into wp-config.php, then log all users out.';
          btn.disabled = false; btn.textContent = 'Regenerate keys';
        })
        .catch(function () { finish(localKeys(), 'The WordPress.org API could not be reached from this page — keys were generated locally with crypto.getRandomValues. Entropy is equivalent; nothing left this browser.'); });
    }
    if (btn) { btn.addEventListener('click', generate); }
    box.wire();
  })();

  /* ── flagship 2: AI meta title & description (Chrome built-in AI) ─ */
(function metaTool() {
  var statusBox = $('ai-status'), btn = $('ai-generate'), note = $('ai-note'),
      titleOut = $('ai-title'), descOut = $('ai-desc'),
      titleCount = $('ai-title-count'), descCount = $('ai-desc-count'),
      variants = $('ai-variants');
  var box = outputBox('ai-title', 'AI meta title & description', 'meta-title-description');

  function detect() {
    var apis = [
      { name: 'LanguageModel', obj: window.LanguageModel },
      { name: 'Summarizer', obj: window.Summarizer },
      { name: 'Writer', obj: window.Writer },
      { name: 'Rewriter', obj: window.Rewriter },
      { name: 'Translator', obj: window.Translator }
    ];
    apis.forEach(function (a) {
      var li = document.createElement('span');
      li.className = 'tp-badge stub'; li.id = 'ai-cap-' + a.name.toLowerCase();
      li.textContent = a.name + ': checking…';
      statusBox.appendChild(li);
      if (!a.obj || typeof a.obj.availability !== 'function') {
        li.className = 'tp-badge stub'; li.textContent = a.name + ': not in this browser';
        li.title = 'Chrome 138+ on desktop exposes these APIs. Other browsers get the built-in heuristic fallback.';
        return;
      }
      try {
        Promise.resolve(a.obj.availability()).then(function (state) {
          li.className = state === 'available' ? 'tp-badge ok' : (state === 'downloadable' ? 'tp-badge warn' : 'tp-badge stub');
          li.textContent = a.name + ': ' + state;
          li.title = state === 'downloadable'
            ? 'Available after the on-device model downloads in Chrome.'
            : 'Runs fully on-device — text never leaves this browser.';
        }).catch(function () { li.textContent = a.name + ': unavailable'; });
      } catch (e) { li.textContent = a.name + ': unavailable'; }
    });
  }
  function lenBadge(el, n, max) {
    el.textContent = n + ' / ' + max + ' characters';
    el.className = n > max ? 'tp-badge bad' : (n > max * 0.92 ? 'tp-badge warn' : 'tp-badge ok');
  }
  function trimWords(s, max) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (s.length <= max) { return s; }
    var cut = s.slice(0, max);
    var sp = cut.lastIndexOf(' ');
    return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-–—]+$/, '') + '…';
  }
  function heuristic(topic, keyword, brand, benefit) {
    var k = keyword || topic;
    var kw = function (s) { return s.split(' ').map(function (w, i) {
      return (i && w.length > 3) ? w.charAt(0).toUpperCase() + w.slice(1) : w.toLowerCase();
    }).join(' '); };
    var titles = [
      kw(k) + ' — ' + benefit + ' | ' + brand,
      kw(benefit.replace(/^./, function (c) { return c.toUpperCase(); })) + ' With ' + kw(k) + ': The 2026 Checklist',
      'How to Fix ' + kw(k) + ' Without Breaking Your Site'
    ];
    var descs = [
      kw(benefit) + ' for ' + k + ' — step-by-step guidance from an engineer who fixes these daily. ' + brand + ', 24/7.',
      'Everything you need to know about ' + k + ': causes, fixes, and the checks that stop it recurring. ' + benefit + '.'
    ];
    return {
      titles: titles.map(function (t) { return trimWords(t, 60); }),
      descs: descs.map(function (d) { return trimWords(d, 155); })
    };
  }
  function renderVariants(list) {
    variants.innerHTML = '';
    list.forEach(function (v) {
      var chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'tp-chip'; chip.textContent = v;
      chip.title = 'Use this suggestion';
      chip.addEventListener('click', function () {
        titleOut.value = v; updateCounts();
      });
      variants.appendChild(chip);
    });
    variants.classList.remove('tp-hidden');
  }
  function updateCounts() {
    if (titleCount) { lenBadge(titleCount, titleOut.value.length, 60); }
    if (descCount) { lenBadge(descCount, descOut.value.length, 155); }
  }
  function generate() {
    var topic = $('ai-topic').value.trim();
    var keyword = $('ai-keyword').value.trim();
    var brand = $('ai-brand').value.trim() || 'RelyStack';
    var benefit = $('ai-benefit').value.trim() || 'a practical fix in under 30 minutes';
    if (!topic && !keyword) {
      note.className = 'tp-note'; note.textContent = 'Add a page topic or target keyword first.';
      return;
    }
    note.className = 'tp-note info'; note.textContent = 'Generating…';
    btn.disabled = true; btn.textContent = 'Generating…';
    var h = heuristic(topic, keyword, brand, benefit);
    titleOut.value = h.titles[0]; descOut.value = h.descs[0];
    renderVariants(h.titles.slice(0, 3).concat(h.descs.slice(0, 1)));
    updateCounts();
    var Summarizer = window.Summarizer;
    if (!Summarizer || typeof Summarizer.create !== 'function' || typeof Summarizer.availability !== 'function') {
      note.className = 'tp-note';
      note.textContent = 'Chrome built-in AI (Summarizer) was not detected in this browser — the on-page heuristic engine produced these candidates instead. Same length rules, no model needed.';
      btn.disabled = false; btn.textContent = 'Generate again';
      return;
    }
    // Check availability BEFORE creating - don't overwrite heuristic output on failure
    Promise.resolve(Summarizer.availability()).then(function (state) {
      if (state !== 'available') {
        note.className = 'tp-note';
        note.textContent = 'Chrome AI Summarizer model is not ready (' + state + ') — showing the built-in heuristic candidates instead. No model download needed.';
        btn.disabled = false; btn.textContent = 'Generate again';
        return;
      }
      // Model is ready - try to use it for polish
      Promise.all([
        Summarizer.create({
          sharedContext: 'Page topic: ' + (topic || keyword) + '. Target keyword: ' + (keyword || topic) +
            '. Site: ' + brand + '. Audience: site owners looking for ' + benefit + '.',
          type: 'headline', format: 'plain-text', length: 'short',
          outputLanguage: $('ai-locale').value || 'en'
        }),
        Summarizer.create({
          sharedContext: 'Page topic: ' + (topic || keyword) + '. Target keyword: ' + (keyword || topic) +
            '. Site: ' + brand + '. Audience: site owners looking for ' + benefit + '.',
          type: 'tldr', format: 'plain-text', length: 'medium',
          outputLanguage: $('ai-locale').value || 'en'
        })
      ]).then(function (pair) {
        var sTitle = pair[0], sDesc = pair[1];
        return Promise.all([
          sTitle.summarize('Write one SEO meta title (max 60 characters) for a page about ' + (topic || keyword) + '.'),
          sDesc.summarize('Write one meta description (120-155 characters) for a page about ' + (topic || keyword) + '. Include a reason to click.')
        ]);
      }).then(function (res) {
        var t = trimWords(res[0].replace(/^["']|["']$/g, ''), 60);
        var d = trimWords(res[1].replace(/^["']|["']$/g, ''), 155);
        if (t) { titleOut.value = t; }
        if (d) { descOut.value = d; }
        note.className = 'tp-note info';
        note.textContent = 'Generated on-device with Chrome\'s Summarizer API — no text left this browser, no API key, no cost.';
      }).catch(function (err) {
        note.className = 'tp-note';
        note.textContent = 'Chrome AI Summarizer failed (' + (err && err.message ? err.message : 'unavailable') + ') — showing the built-in heuristic candidates instead.';
      }).then(function () { btn.disabled = false; btn.textContent = 'Generate again'; updateCounts(); });
    }).catch(function (err) {
      note.className = 'tp-note';
      note.textContent = 'Chrome AI availability check failed (' + (err && err.message ? err.message : 'unavailable') + ') — showing the built-in heuristic candidates instead.';
      btn.disabled = false; btn.textContent = 'Generate again';
    });
  }
  if ($('ai-topic')) {
    detect();
    btn.addEventListener('click', generate);
    titleOut.addEventListener('input', updateCounts);
    descOut.addEventListener('input', updateCounts);
    box.wire();
    updateCounts();
  }
})();

/* ── flagship 3: .htaccess generator ─────────────────────────────── */
  (function htaccessTool() {
    var box = outputBox('ht-out', '.htaccess generator', 'htaccess');
    var www = $('ht-www');
    function opt(id) { var el = $(id); return el && el.checked; }
    function wwwMode() { var s = $('ht-www'); return s ? s.value : 'none'; }
    function generate() {
      var host = ($('ht-host').value || 'example.com').replace(/^https?:\/\//, '').replace(/\/+$/, '');
      var L = [];
      var date = new Date().toISOString().slice(0, 10);
      L.push('# .htaccess — generated ' + date + ' by RelyStack tools hub');
      L.push('# Domain: ' + host);
      L.push('');
      if (opt('ht-wp-core')) {
        L.push('# ── WordPress core rewrite rules ──');
        L.push('<IfModule mod_rewrite.c>');
        L.push('RewriteEngine On');
        L.push('RewriteBase /');
        L.push('RewriteRule ^index\\.php$ - [L]');
        L.push('RewriteCond %{REQUEST_FILENAME} !-f');
        L.push('RewriteCond %{REQUEST_FILENAME} !-d');
        L.push('RewriteRule . /index.php [L]');
        L.push('</IfModule>');
        L.push('');
      }
      if (opt('ht-https') || wwwMode() !== 'none') {
        L.push('# ── Canonical redirect (HTTPS' + (wwwMode() === 'www' ? ' + www' : wwwMode() === 'nonwww' ? ' + non-www' : '') + ') ──');
        L.push('<IfModule mod_rewrite.c>');
        L.push('RewriteEngine On');
        if (opt('ht-https')) {
          L.push('RewriteCond %{HTTPS} off');
          L.push('RewriteRule ^(.*)$ https://' + host + '/$1 [L,R=301]');
        }
        if (wwwMode() === 'nonwww') {
          L.push('RewriteCond %{HTTP_HOST} ^www\\.' + host.replace(/\./g, '\\.') + '$ [NC]');
          L.push('RewriteRule ^(.*)$ https://' + host + '/$1 [L,R=301]');
        } else if (wwwMode() === 'www') {
          L.push('RewriteCond %{HTTP_HOST} ^' + host.replace(/^www\./, '').replace(/\./g, '\\.') + '$ [NC]');
          L.push('RewriteRule ^(.*)$ https://www.' + host + '/$1 [L,R=301]');
        }
        L.push('</IfModule>');
        L.push('');
      }
      if (opt('ht-headers')) {
        L.push('# ── Security headers ──');
        L.push('<IfModule mod_headers.c>');
        L.push('Header always set X-Content-Type-Options "nosniff"');
        L.push('Header always set X-Frame-Options "SAMEORIGIN"');
        L.push('Header always set Referrer-Policy "strict-origin-when-cross-origin"');
        L.push('Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()"');
        if (opt('ht-hsts')) {
          L.push('Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"');
        }
        if (opt('ht-csp')) {
          L.push('# Content-Security-Policy: start strict, then relax only what your site needs.');
          L.push("Header always set Content-Security-Policy \"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'\"");
        }
        L.push('</IfModule>');
        L.push('');
      }
      if (opt('ht-gzip')) {
        L.push('# ── Gzip compression ──');
        L.push('<IfModule mod_deflate.c>');
        L.push('AddOutputFilterByType DEFLATE text/html text/plain text/xml text/css application/xml application/xhtml+xml');
        L.push('AddOutputFilterByType DEFLATE application/javascript application/x-javascript text/javascript application/json');
        L.push('AddOutputFilterByType DEFLATE image/svg+xml');
        L.push('</IfModule>');
        L.push('');
      }
      if (opt('ht-brotli')) {
        L.push('# ── Brotli compression (preferred when the browser sends Accept-Encoding: br) ──');
        L.push('<IfModule mod_brotli.c>');
        L.push('AddOutputFilterByType BROTLI_COMPRESS text/html text/plain text/xml text/css application/xml application/xhtml+xml');
        L.push('AddOutputFilterByType BROTLI_COMPRESS application/javascript application/x-javascript text/javascript application/json');
        L.push('AddOutputFilterByType BROTLI_COMPRESS image/svg+xml');
        L.push('</IfModule>');
        L.push('');
      }
      if (opt('ht-cache')) {
        L.push('# ── Browser caching ──');
        L.push('<IfModule mod_expires.c>');
        L.push('ExpiresActive On');
        L.push('ExpiresDefault "access plus 1 month"');
        L.push('ExpiresByType text/css "access plus 1 year"');
        L.push('ExpiresByType application/javascript "access plus 1 year"');
        L.push('ExpiresByType image/jpeg "access plus 6 months"');
        L.push('ExpiresByType image/png "access plus 6 months"');
        L.push('ExpiresByType image/webp "access plus 6 months"');
        L.push('ExpiresByType image/avif "access plus 6 months"');
        L.push('ExpiresByType image/svg+xml "access plus 6 months"');
        L.push('ExpiresByType font/woff2 "access plus 1 year"');
        L.push('</IfModule>');
        L.push('');
      }
      if (opt('ht-xmlrpc') || opt('ht-author') || opt('ht-protect') || opt('ht-php-uploads') || opt('ht-indexes')) {
        L.push('# ── Hardening ──');
        L.push('<IfModule mod_authz_core.c>');
        if (opt('ht-xmlrpc')) {
          L.push('<Files xmlrpc.php>');
          L.push('  Require all denied');
          L.push('</Files>');
        }
        if (opt('ht-protect')) {
          L.push('<Files wp-config.php>');
          L.push('  Require all denied');
          L.push('</Files>');
          L.push('<FilesMatch "^\\.ht">');
          L.push('  Require all denied');
          L.push('</FilesMatch>');
        }
        L.push('</IfModule>');
        if (opt('ht-author')) {
          L.push('<IfModule mod_rewrite.c>');
          L.push('# Block author-name enumeration (?author=1 leaks usernames)');
          L.push('RewriteCond %{QUERY_STRING} ^author=\\d+$ [NC]');
          L.push('RewriteRule .* /? [L,R=301]');
          L.push('</IfModule>');
        }
        if (opt('ht-php-uploads')) {
          L.push('<IfModule mod_rewrite.c>');
          L.push('# Never execute PHP from uploads (back-door favourite)');
          L.push('RewriteRule ^wp-content/uploads/.*\\.(?:php|phtml|phar)$ - [F,NC]');
          L.push('</IfModule>');
        }
        if (opt('ht-indexes')) {
          L.push('Options -Indexes');
        }
        L.push('');
      }
      box.set(L.join('\n'));
    }
    if ($('ht-generate')) {
      $('ht-generate').addEventListener('click', generate);
      [('ht-host'), ('ht-wp-core'), ('ht-https'), ('ht-www'), ('ht-headers'), ('ht-hsts'), ('ht-csp'),
       ('ht-gzip'), ('ht-brotli'), ('ht-cache'), ('ht-xmlrpc'), ('ht-author'), ('ht-protect'),
       ('ht-php-uploads'), ('ht-indexes')].forEach(function (id) {
        var el = $(id); if (el) { el.addEventListener('change', generate); }
      });
      generate();
      box.wire();
    }
  })();

  /* ── flagship 4: UTM campaign URL builder ───────────────────────── */
  (function utmTool() {
    var box = outputBox('utm-out', 'UTM campaign URL', 'utm-campaign-url');
    var urlOut = $('utm-url'), count = $('utm-count'), table = $('utm-table');
    var MEDIUM_HELP = {
      cpc: 'Paid search (Google Ads, Bing)', email: 'Email campaign (SFMC, Braze, Klaviyo)',
      social: 'Organic or paid social post', banner: 'Display or programmatic banner',
      affiliate: 'Partner or affiliate link', referral: 'Referral from another site',
      qr: 'QR code on print or packaging', sms: 'SMS or WhatsApp broadcast'
    };
    function build() {
      var base = ($('utm-base').value || '').trim();
      var source = slugify($('utm-source').value);
      var medium = slugify($('utm-medium').value);
      var campaign = slugify($('utm-campaign').value);
      var term = ($('utm-term').value || '').trim() ? slugify($('utm-term').value) : '';
      var content = ($('utm-content').value || '').trim() ? slugify($('utm-content').value) : '';
      var url;
      try { url = new URL(/^https?:\/\//i.test(base) ? base : 'https://' + base.replace(/^\/+/, '')); }
      catch (e) { url = null; }
      var rows = [];
      var lines = [];
      if (url) {
        if (source) { url.searchParams.set('utm_source', source); rows.push(['utm_source', source, 'Where the click came from — google, newsletter, linkedin']); }
        if (medium) { url.searchParams.set('utm_medium', medium); rows.push(['utm_medium', medium, MEDIUM_HELP[medium] || 'Marketing channel or mechanism']); }
        if (campaign) { url.searchParams.set('utm_campaign', campaign); rows.push(['utm_campaign', campaign, 'The campaign, sale, or launch name']); }
        if (term) { url.searchParams.set('utm_term', term); rows.push(['utm_term', term, 'Paid keyword (search campaigns)']); }
        if (content) { url.searchParams.set('utm_content', content); rows.push(['utm_content', content, 'A/B variant, placement, or button ID']); }
        var full = url.toString();
        urlOut.value = full;
        count.textContent = full.length + ' characters — keep under 2048 so no tracker or browser truncates it';
        count.className = full.length > 2048 ? 'tp-badge bad' : 'tp-badge ok';
        lines = ['Campaign URL: ' + full, ''].concat(rows.map(function (r) { return r[0] + ' = ' + r[1]; }));
        var table2 = ['| parameter | value | meaning |', '| --- | --- | --- |'].concat(
          rows.map(function (r) { return '| ' + r[0] + ' | ' + r[1] + ' | ' + r[2] + ' |'; }));
        lines = lines.concat(['', 'Reference', table2.join('\n')]);
      } else {
        urlOut.value = '';
        count.textContent = 'Add a destination URL (with or without https://).';
        count.className = 'tp-badge warn';
        lines = ['Campaign URL: (add a destination URL)'];
      }
      box.set(lines.join('\n'));
      if (table) {
        table.innerHTML = rows.length
          ? '<table style="width:100%;border-collapse:collapse;font-size:.82rem;"><thead><tr>' +
            '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--t-border);">parameter</th>' +
            '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--t-border);">value</th>' +
            '<th style="text-align:left;padding:6px 8px;border-bottom:1px solid var(--t-border);">meaning</th></tr></thead><tbody>' +
            rows.map(function (r) {
              return '<tr><td style="padding:6px 8px;font-family:ui-monospace,Menlo,Consolas,monospace;">' + esc(r[0]) + '</td>' +
                '<td style="padding:6px 8px;">' + esc(r[1]) + '</td>' +
                '<td style="padding:6px 8px;color:var(--t-dim);">' + esc(r[2]) + '</td></tr>';
            }).join('') + '</tbody></table>'
          : '';
      }
    }
    if ($('utm-base')) {
      ['utm-base', 'utm-source', 'utm-medium', 'utm-campaign', 'utm-term', 'utm-content'].forEach(function (id) {
        $(id).addEventListener('input', build); $(id).addEventListener('change', build);
      });
      box.wire();
      build();
    }
  })();

  /* ── flagship 5: SPF/DKIM/DMARC record builder ──────────────────── */
  (function emailRecordsTool() {
    var box = outputBox('rec-out', 'SPF/DKIM/DMARC records', 'email-auth-records');
    var INCLUDES = [
      { id: 'r-google', host: '_spf.google.com', label: 'Google Workspace' },
      { id: 'r-microsoft', host: 'spf.protection.outlook.com', label: 'Microsoft 365 / Exchange Online' },
      { id: 'r-zoho', host: 'spf.zoho.com', label: 'Zoho Mail' },
      { id: 'r-ses', host: 'amazonses.com', label: 'Amazon SES' },
      { id: 'r-mailgun', host: 'mailgun.org', label: 'Mailgun' },
      { id: 'r-sendgrid', host: 'sendgrid.net', label: 'SendGrid' },
      { id: 'r-brevo', host: 'spf.brevo.com', label: 'Brevo (Sendinblue)' }
    ];
    function build() {
      var domain = ($('rec-domain').value || 'example.com').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
      var parts = [];
      var includes = INCLUDES.filter(function (i) { return $(i.id) && $(i.id).checked; });
      var all = $('rec-all') ? $('rec-all').value : '~all';
      var lookups = includes.length + (($('rec-mx') && $('rec-mx').checked) ? 1 : 0) + (($('rec-a') && $('rec-a').checked) ? 1 : 0);
      var mechanisms = [];
      if ($('rec-a') && $('rec-a').checked) { mechanisms.push('a'); }
      if ($('rec-mx') && $('rec-mx').checked) { mechanisms.push('mx'); }
      includes.forEach(function (i) { mechanisms.push('include:' + i.host); });
      var spf = 'v=spf1 ' + mechanisms.join(' ') + (mechanisms.length ? ' ' : '') + all;
      var selector = ($('rec-selector').value || 'google').trim() || 'selector';
      var policy = $('rec-policy') ? $('rec-policy').value : 'none';
      var rua = ($('rec-rua').value || '').trim() || 'dmarc-reports@' + domain;
      var pct = $('rec-pct') ? String($('rec-pct').value) : '100';
      var adkim = $('rec-adkim') ? $('rec-adkim').value : 'r';
      var aspf = $('rec-aspf') ? $('rec-aspf').value : 'r';
      var dmarc = 'v=DMARC1; p=' + policy + '; rua=mailto:' + rua + '; pct=' + pct +
        '; adkim=' + adkim + '; aspf=' + aspf;
      var dkimName = selector + '._domainkey.' + domain;
      var dkimValue = 'v=DKIM1; k=rsa; p=<PASTE_THE_PUBLIC_KEY_YOUR_SENDER_ISSUED>';
      var notes = [
        'Where each record goes (DNS zone for ' + domain + '):',
        '  SPF    — TXT record at @ (the apex), value: v=spf1 …',
        '  DKIM   — TXT record at "' + dkimName + '", value: ' + dkimValue,
        '  DMARC  — TXT record at _dmarc.' + domain + ', value: ' + dmarc,
        '',
        'SPF lookup estimate: ' + lookups + ' (RFC 7208 hard limit is 10 — over that and receivers discard the record).',
        includes.length > 1
          ? 'Multiple senders selected: flatten or consolidate before you hit the limit. One TXT record per domain is the rule.'
          : '',
        policy === 'none'
          ? 'p=none only reports. Move to quarantine, then reject, once the reports are clean for two weeks.'
          : 'p=' + policy + ' actively affects mail — confirm DMARC reports are clean before enforcing.',
        'Verify after publishing with lookup tools (MXToolbox, Google Admin Toolbox) and wait out DNS TTL.',
        'Rotate the DKIM key yearly; re-publish the new public key under a new selector before retiring the old one.'
      ].filter(Boolean);
      box.set([
        '# ── SPF (TXT @ ' + domain + ') ──',
        spf,
        '',
        '# ── DKIM (TXT ' + dkimName + ') ──',
        dkimValue,
        '',
        '# ── DMARC (TXT _dmarc.' + domain + ') ──',
        dmarc,
        '',
        '# ── Notes ──',
        notes.join('\n')
      ].join('\n'));
      var warn = $('rec-warn');
      if (warn) {
        if (lookups > 10) {
          warn.className = 'tp-note';
          warn.textContent = 'This SPF record needs an estimated ' + lookups + ' DNS lookups — over the RFC 7208 limit of 10. Receivers will treat the record as invalid. Remove an include or flatten the list.';
        } else if (includes.length === 0 && !($('rec-a') && $('rec-a').checked) && !($('rec-mx') && $('rec-mx').checked)) {
          warn.className = 'tp-note info';
          warn.textContent = 'Pick at least one sending mechanism (a, mx, or an include) so the record authorises your real senders.';
        } else {
          warn.className = 'tp-note info';
          warn.textContent = 'Estimated ' + lookups + ' DNS lookups — within the 10-lookup SPF limit. Publish, then validate with an external lookup tool.';
        }
      }
    }
    if ($('rec-domain')) {
      INCLUDES.forEach(function (i) { var el = $(i.id); if (el) { el.addEventListener('change', build); } });
      ['rec-domain', 'rec-selector', 'rec-policy', 'rec-rua', 'rec-pct', 'rec-adkim', 'rec-aspf', 'rec-all', 'rec-a', 'rec-mx']
        .forEach(function (id) { var el = $(id); if (el) { el.addEventListener('input', build); el.addEventListener('change', build); } });
      build();
      box.wire();
    }
  })();

  /* ── registry: search, filter, launch ───────────────────────────── */
  (function catalog() {
    var grid = $('tp-grid'), chips = $('tp-cat-chips'), typeChips = $('tp-type-chips'),
        countEl = $('tp-count'), search = $('tp-search-input'),
        heroTotal = $('tp-hero-total'), data = [];
    var state = { q: '', cat: 'all', type: 'all' };
    var TYPE_LABEL = { flagship: 'Live here', external: 'Opens external', stub: 'Coming soon' };
    var ORDER = ['WordPress & CMS Utilities', 'Chrome AI Writing & SEO', 'Image, WebP & Core Web Vitals',
      'Developer & JSON/Regex/API', 'Security & DNS Audit', 'Marketing, UTM & Ad Copy'];

    function matches(t) {
      if (state.cat !== 'all' && t.category !== state.cat) { return false; }
      if (state.type !== 'all' && t.type !== state.type) { return false; }
      if (!state.q) { return true; }
      var hay = (t.name + ' ' + t.desc + ' ' + (t.tags || []).join(' ') + ' ' + t.category).toLowerCase();
      return hay.indexOf(state.q) >= 0;
    }
    function card(t) {
      var el = document.createElement('article');
      el.className = 'tp-card';
      el.innerHTML =
        '<div class="row"><h3></h3><span class="tp-badge ' + t.type + '"></span></div>' +
        '<p></p>' +
        '<div class="row"><span class="src"></span><button type="button" class="open"></button></div>';
      el.querySelector('h3').textContent = t.name;
      el.querySelector('.tp-badge').textContent = TYPE_LABEL[t.type] || t.type;
      el.querySelector('p').textContent = t.desc;
      el.querySelector('.src').textContent = t.type === 'external' && t.source ? 'Source: ' + t.source : (t.type === 'flagship' ? 'Runs in your browser' : 'On the roadmap');
      var btn = el.querySelector('.open');
      btn.textContent = t.type === 'external' ? 'Open tool ↗' : (t.type === 'flagship' ? 'Launch →' : 'Ask for it →');
      btn.addEventListener('click', function () {
        if (t.type === 'flagship') {
          var target = document.querySelector(t.url ? '[data-anchor="' + (t.url.split('#')[1] || '') + '"]' : 'null');
          if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
          else { location.href = t.url || 'index.html'; }
        } else if (t.type === 'external' && t.url) {
          window.open(t.url, '_blank', 'noopener');
        } else {
          openLead({
            title: 'Request: ' + t.name,
            why: 'This tool is on the build list. Leave your email and we will tell you the moment it ships — plus which service implements it for you.',
            output: 'Requested tool: ' + t.name + '\nCategory: ' + t.category + '\nWhat it does: ' + t.desc,
            file: 'tool-request'
          });
        }
      });
      return el;
    }
    function render() {
      if (!grid) { return; }
      grid.innerHTML = '';
      var shown = data.filter(matches);
      if (!shown.length) {
        grid.innerHTML = '<div class="tp-empty" style="grid-column:1/-1;">No tool matches “' + esc(state.q) + '”. ' +
          'Try a broader term, or <a href="#" id="tp-clear-filters">clear the filters</a>.</div>';
        var c = $('tp-clear-filters');
        if (c) {
          c.addEventListener('click', function (e) {
            e.preventDefault(); state.q = ''; state.cat = 'all'; state.type = 'all';
            if (search) { search.value = ''; }
            syncChips(); render();
          });
        }
      }
      var byCat = {};
      shown.forEach(function (t) { (byCat[t.category] = byCat[t.category] || []).push(t); });
      ORDER.forEach(function (cat) {
        if (!byCat[cat]) { return; }
        var head = document.createElement('div');
        head.className = 'tp-cat-head';
        head.style.gridColumn = '1/-1';
        head.innerHTML = '<h2></h2><span></span>';
        head.querySelector('h2').textContent = cat;
        head.querySelector('span').textContent = byCat[cat].length + ' tools';
        grid.appendChild(head);
        byCat[cat].forEach(function (t) { grid.appendChild(card(t)); });
      });
      if (countEl) {
        countEl.textContent = shown.length + ' of ' + data.length + ' tools';
      }
      if (heroTotal) { heroTotal.textContent = String(data.length); }
    }
    function syncChips() {
      if (!chips) { return; }
      chips.querySelectorAll('.tp-chip').forEach(function (c) {
        c.classList.toggle('on', c.getAttribute('data-cat') === state.cat);
      });
      if (typeChips) {
        typeChips.querySelectorAll('.tp-chip').forEach(function (c) {
          c.classList.toggle('on', c.getAttribute('data-type') === state.type);
        });
      }
    }
    function boot(list) {
      data = list || [];
      if (chips) {
        chips.querySelectorAll('.tp-chip').forEach(function (c) {
          c.addEventListener('click', function () { state.cat = c.getAttribute('data-cat'); syncChips(); render(); });
        });
      }
      if (typeChips) {
        typeChips.querySelectorAll('.tp-chip').forEach(function (c) {
          c.addEventListener('click', function () { state.type = c.getAttribute('data-type'); syncChips(); render(); });
        });
      }
      if (search) {
        var t;
        search.addEventListener('input', function () {
          clearTimeout(t);
          t = setTimeout(function () { state.q = search.value.trim().toLowerCase(); render(); }, 90);
        });
      }
      render();
    }
    fetch('registry.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) { throw new Error('http ' + r.status); } return r.json(); })
      .then(function (j) { boot(j.tools || j); })
      .catch(function () {
        if (grid) { grid.innerHTML = '<div class="tp-empty" style="grid-column:1/-1;">The tool catalogue could not load. Reload the page, or <a href="../contact.html">tell us which tool you need</a>.</div>'; }
      });
  })();
})();