/* Side panel logic — Chrome Built-in AI (Gemini Nano) + page diagnostics render.
   Strictly defensive: every Chrome API call is capability-guarded; no dead ends. */
'use strict';

(function () {
  var $ = function (id) { return document.getElementById(id); };

  /* Opened as a plain web page (direct link / the public site) — the extension
     APIs don't exist there and every chrome.* call would throw 'chrome is not
     defined' (caught by the 505-page sweep). Show a notice instead. */
  if (typeof chrome === 'undefined' || !chrome.tabs) {
    document.addEventListener('DOMContentLoaded', function () {
      var host = document.querySelector('#panel-audit') || document.body;
      if (!host) return;
      var n = document.createElement('p');
      n.setAttribute('role', 'note');
      n.style.cssText = 'padding:16px;color:#475569;font-size:14px;line-height:1.5';
      n.textContent = 'This panel runs inside the RelyStack Chrome extension. Click the extension icon in your browser toolbar to open it.';
      host.appendChild(n);
    });
    return;
  }

  /* ------------------------------------------------------------- tabs */
  function showTab(which) {
    var isAudit = which === 'audit';
    $('tab-audit').classList.toggle('active', isAudit);
    $('tab-audit').setAttribute('aria-selected', String(isAudit));
    $('tab-ai').classList.toggle('active', !isAudit);
    $('tab-ai').setAttribute('aria-selected', String(!isAudit));
    $('panel-audit').hidden = !isAudit;
    $('panel-ai').hidden = isAudit;
  }
  $('tab-audit').addEventListener('click', function () { showTab('audit'); });
  $('tab-ai').addEventListener('click', function () { showTab('ai'); });

  /* ------------------------------------------------------- audit flow */
  function setStatus(text, kind) {
    var el = $('sp-status');
    el.textContent = text;
    el.className = 'sp-status' + (kind ? ' ' + kind : '');
  }

  function renderFinding(f) {
    var row = document.createElement('div');
    row.className = 'sp-finding sev-' + (f.severity || 'info');
    var badge = document.createElement('span');
    badge.className = 'sp-sev';
    badge.textContent = (f.severity || 'info').toUpperCase();
    var body = document.createElement('div');
    var title = document.createElement('strong');
    title.textContent = f.title || 'Finding';
    var detail = document.createElement('p');
    detail.textContent = f.detail || '';
    body.appendChild(title);
    body.appendChild(detail);
    if (f.fix) {
      var fix = document.createElement('p');
      fix.className = 'sp-fix';
      fix.textContent = 'Fix: ' + f.fix;
      body.appendChild(fix);
    }
    row.appendChild(badge);
    row.appendChild(body);
    return row;
  }

  function renderReport(rep) {
    if (!rep || !rep.ok) {
      setStatus(rep && rep.error ? 'Audit failed: ' + rep.error : 'Audit unavailable on this page.', 'bad');
      return;
    }
    $('sp-result').hidden = false;
    $('sp-score-num').textContent = String(rep.score);
    $('sp-site-type').textContent = rep.siteType;
    $('sp-score-note').textContent = rep.summary || '';
    var host = $('sp-findings');
    host.textContent = '';
    (rep.findings || []).forEach(function (f) { host.appendChild(renderFinding(f)); });
    var stack = $('sp-stack');
    stack.textContent = '';
    (rep.stack || []).forEach(function (s) {
      var dt = document.createElement('dt');
      dt.textContent = s[0];
      var dd = document.createElement('dd');
      dd.textContent = s[1];
      stack.appendChild(dt);
      stack.appendChild(dd);
    });
    setStatus('Audit complete — ' + (rep.findings || []).length + ' findings.', 'good');
    try { chrome.storage.local.set({ lastReport: rep, lastUrl: rep.url, at: Date.now() }); } catch (e) {}
  }

  function requestAudit() {
    setStatus('Reading page signals…');
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var tab = tabs && tabs[0];
      if (!tab) { setStatus('No active tab.', 'bad'); return; }
      $('sp-tab').textContent = (tab.title || tab.url || '').slice(0, 40);
      chrome.tabs.sendMessage(tab.id, { type: 'tpm-audit' }, function (rep) {
        if (chrome.runtime.lastError) {
          /* content script not injected (restricted page): inject and retry once */
          chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: false }, files: ['content.js'] }, function () {
            if (chrome.runtime.lastError) {
              setStatus('This page cannot be audited (browser-restricted).', 'bad');
              return;
            }
            setTimeout(function () {
              chrome.tabs.sendMessage(tab.id, { type: 'tpm-audit' }, function (rep2) {
                rep2 ? renderReport(rep2) : setStatus('This page cannot be audited (browser-restricted).', 'bad');
              });
            }, 350);
          });
          return;
        }
        renderReport(rep);
      });
    });
  }

  $('sp-run').addEventListener('click', requestAudit);
  $('sp-reaudit').addEventListener('click', requestAudit);

  /* Replay the last report instantly when the panel reopens. */
  try {
    chrome.storage.local.get('lastReport', function (d) {
      if (d && d.lastReport) renderReport(d.lastReport);
      else requestAudit();
    });
  } catch (e) { requestAudit(); }

  /* ------------------------------------------------------------- AI tab */
  var aiState = { session: null, controller: null };

  function aiStatus(text, kind) {
    var el = $('ai-status');
    el.textContent = text;
    el.className = 'sp-status' + (kind ? ' ' + kind : '');
  }

  function initAi() {
    if (typeof LanguageModel === 'undefined' || typeof LanguageModel.availability !== 'function') {
      aiStatus('');
      $('ai-unavailable').hidden = false;
      return;
    }
    LanguageModel.availability().then(function (availability) {
      if (availability === 'available') return createAi();
      if (availability === 'downloadable') {
        aiStatus('Gemini Nano is installed on first use. Starting download…');
        return createAi(true);
      }
      if (availability === 'downloading') {
        aiStatus('Gemini Nano is downloading…');
        return createAi(true);
      }
      aiStatus('');
      $('ai-unavailable').hidden = false;
    }).catch(function () {
      aiStatus('');
      $('ai-unavailable').hidden = false;
    });
  }

  function createAi(withDownload) {
    var options = {
      systemPrompt: 'You are the engineering copilot for RelyStack, a WordPress / IT services practice. ' +
        'You answer in plain English, exact and operational. Given page diagnostics you propose concrete fixes with commands, plugin settings or code when relevant, and you say when a task needs a human engineer (site down, hacked, checkout broken). Never invent features the site does not have.',
      temperature: 0.4,
      topK: 3
    };
    if (withDownload) {
      options.monitor = function (m) {
        m.addEventListener('downloadprogress', function (e) {
          if (e && typeof e.loaded === 'number') {
            aiStatus('Downloading Gemini Nano… ' + Math.round(e.loaded * 100) + '%');
          }
        });
      };
    }
    return LanguageModel.create(options).then(function (session) {
      aiState.session = session;
      aiStatus('Gemini Nano ready — runs fully on this device.', 'good');
      $('ai-ready').hidden = false;
    }).catch(function (err) {
      aiStatus('');
      $('ai-unavailable').hidden = false;
      if (err && err.message) console.warn('[copilot]', err.message);
    });
  }

  function appendLog(role, text) {
    var log = $('ai-log');
    var msg = document.createElement('div');
    msg.className = 'ai-msg ' + role;
    var who = document.createElement('strong');
    who.textContent = role === 'you' ? 'You' : 'Copilot';
    var body = document.createElement('p');
    body.textContent = text;
    msg.appendChild(who);
    msg.appendChild(body);
    log.appendChild(msg);
    msg.scrollIntoView({ block: 'nearest' });
    return msg;
  }

  function streamAnswer(question) {
    var log = $('ai-log');
    var msg = document.createElement('div');
    msg.className = 'ai-msg ai';
    var who = document.createElement('strong');
    who.textContent = 'Copilot';
    var body = document.createElement('p');
    body.textContent = '';
    msg.appendChild(who);
    msg.appendChild(body);
    log.appendChild(msg);

    if (!aiState.session || typeof aiState.session.promptStreaming !== 'function') {
      body.textContent = 'The on-device session is not ready. Fallback: Teams chat with a real engineer.';
      return;
    }
    (async function () {
      try {
        var stream = aiState.session.promptStreaming(question);
        for await (const chunk of stream) {
          body.textContent += chunk;
          msg.scrollIntoView({ block: 'nearest' });
        }
        if (!body.textContent) body.textContent = '(no answer produced — ask differently, or use Teams).';
      } catch (err) {
        body.textContent = 'On-device generation failed. Fallback: Teams chat with a real engineer.';
        if (err && err.message) console.warn('[copilot]', err.message);
      }
    })();
  }

  $('ai-send').addEventListener('click', function () {
    var input = $('ai-input');
    var q = (input.value || '').trim();
    if (!q) return;
    appendLog('you', q);
    input.value = '';
    streamAnswer(q);
  });
  $('ai-stop').addEventListener('click', function () {
    if (aiState.session && typeof aiState.session.destroy === 'function') {
      aiState.session.destroy().catch(function () {});
      aiState.session = null;
      $('ai-ready').hidden = true;
      aiStatus('Session stopped. Reopen the panel to start a new one.');
    }
  });

  initAi();

  /* Panel lifecycle: keep the copilot session warm while visible. */
  if (chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (msg) {
      if (msg && msg.type === 'tpm-panel-hidden') { /* session kept; Chrome may discard, we recreate on next open */ }
    });
  }
})();