/* RelyStack Advanced: Resume Keyword Gap + Bullet Diff.
   Deterministic text analysis (no AI, no fabrication): extracts significant terms from a job
   description, finds which are present/missing in a resume, and highlights resume bullets
   that contain the strongest keywords so the user can add them honestly. */
(function () {
  'use strict';

  var STOP = new Set(('a about above after again against all am an and any are as at be because been before being below between both but by can did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves ' +
    'less greater several always never new now get got make made many much also may might must should could would use used using per etc inc co ltd limited pvt private public india indian indian\'s ' +
    'responsibilities responsibilities key requirements required preferred nice strong years year experience experienced').split(/\s+/));

  function terms(text) {
    var words = String(text || '').toLowerCase().replace(/[^a-z0-9+#.\- ]/g, ' ').split(/\s+/).filter(Boolean);
    var freq = {};
    words.forEach(function (w) {
      if (w.length < 2 || STOP.has(w)) return;
      freq[w] = (freq[w] || 0) + 1;
    });
    return freq;
  }

  /* Significant JD terms = terms appearing >=2 times or in a curated skill list. */
  var SKILL_HINTS = ('javascript typescript python java golang rust node react vue angular angularjs html css sass tailwind mysql mongodb postgresql sql redis docker kubernetes aws azure gcp '
    + 'rest graphql api restful microservices serverless ci cd terraform ansible helm git github gitlab jenkins bash linux ubuntu windows '
    + 'python django flask fastapi node express nest spring rails php laravel wordpress woocommerce magento '
    + 'salesforce sfmc marketingcloud pardot hubspot marketo braze oracle qlik tableau powerbi looker '
    + 'excel vba macro access powerquery sqlserver oracle '
    + 'seo semrush ahrefs googleads adwords analytics tagmanager gtm ' +
    'agile scrum jira confluence trello asana clickup monday '
    + 'communication leadership problem-solving analytical critical thinking teamwork collaboration time-management '
    + 'project management budgeting forecasting reconciliation audit compliance tax gst vat '
    + 'machine learning ai ml nlp deep learning data science pandas numpy matplotlib '
    + 'blockchain solidity web3 defi nft smartcontract ethereum ').split(/\s+/);

  function significantJdFreq(jdFreq) {
    var out = {};
    Object.keys(jdFreq).forEach(function (w) {
      if (SKILL_HINTS.indexOf(w) >= 0 || jdFreq[w] >= 2) out[w] = jdFreq[w];
    });
    return out;
  }

  function bullets(text) {
    return String(text || '').split(/\n+/).map(function (l) { return l.trim(); })
      .filter(function (l) { return l.length > 15 && /[A-Za-z]{3}/.test(l); });
  }

  function run() {
    var resume = document.getElementById('rd-resume') ? document.getElementById('rd-resume').value : '';
    var jd = document.getElementById('rd-jd') ? document.getElementById('rd-jd').value : '';
    var out = document.getElementById('rd-result');
    if (!out) return;
    if (!resume.trim() || !jd.trim()) {
      out.innerHTML = '<div class="adv-fail">Paste both your resume and the job description.</div>';
      return;
    }
    var jdFreq = significantJdFreq(terms(jd));
    var rFreq = terms(resume);
    var matched = [], missing = [];
    Object.keys(jdFreq).sort(function (a, b) { return jdFreq[b] - jdFreq[a]; }).forEach(function (w) {
      if (rFreq[w] > 0) matched.push(w); else missing.push(w);
    });
    /* Show the top resume bullets containing the most missing keywords */
    var bl = bullets(resume);
    var scored = bl.map(function (b) {
      var tf = terms(b);
      var hit = 0, missed = [];
      missing.forEach(function (w) { if (tf[w]) hit++; });
      missing.forEach(function (w) { if (!tf[w] && /[a-z]{4}/.test(w)) missed.push(w); });
      return { text: b, hit: hit, missedCount: missed.length };
    }).sort(function (a, b) { return b.hit - a.hit; });

    var missingTop = missing.slice(0, 18);
    var html = '';
    html += '<div class="adv-pass">✓ ' + matched.length + ' keyword/term match' + (matched.length === 1 ? '' : 'es') + ' · ' + missing.length + ' missing</div>';
    html += '<div class="rd-grid">' +
      '<div class="rd-col"><h4>Missing keywords — add only if true</h4><div class="rd-tags rd-missing">' +
      (missingTop.length ? missingTop.map(function (w) { return '<span class="rd-tag">' + w + '</span>'; }).join('') : '<span class="rd-note">None — you cover every significant term.</span>') +
      '</div></div>' +
      '<div class="rd-col"><h4>Already covered</h4><div class="rd-tags rd-matched">' +
      (matched.slice(0, 18).map(function (w) { return '<span class="rd-tag">' + w + '</span>'; }).join('') || '<span class="rd-note">None.</span>') +
      '</div></div></div>';
    html += '<div class="rd-section"><h4>Your bullets that already contain matching terms</h4>' +
      (scored.filter(function (s) { return s.hit > 0; }).slice(0, 8).map(function (s) { return '<div class="rd-bullet">' + escapeHtml(s.text) + '</div>'; }).join('') || '<div class="rd-note">No bullets contain the strongest JD terms.</div>') + '</div>';
    html += '<div class="rd-section"><h4>Bullets that could be strengthened honestly</h4>' +
      (scored.filter(function (s) { return s.hit === 0 && s.missedCount >= 2; }).slice(0, 8).map(function (s) { return '<div class="rd-bullet rd-weak">' + escapeHtml(s.text) + '</div>'; }).join('') || '<div class="rd-note">No clearly weak bullets.</div>') + '</div>';
    html += '<p class="adv-disclaimer">This is a keyword gap analysis, not an AI rewrite — it never invents experience. Add missing terms only where you genuinely have the skill; the strongest path is real evidence (a project, a number, a case).</p>';
    out.innerHTML = html;
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  window.runResumeDiff = run;
  var btn = document.getElementById('rd-run');
  if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); run(); });
})();