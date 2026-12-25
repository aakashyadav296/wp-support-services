// Guided qualification: English first, then local language from page, then need question
// Runs after support.js; adds first-message language choice + need capture + lead storage

// Guard: only run once per session
if (window.__guide_run__) { console.log('guide already run'); return; }
window.__guide_run__ = true;

// Detect page locale from URL path, ?lang= cookie, or html lang
function pageLocale() {
  var m = location.pathname.match(/^\/(hi|es|ar)\//);
  if (m) return { code: m[1], name: { hi: 'Hindi', es: 'Spanish', ar: 'Arabic' }[m[1]] };
  var q = new URLSearchParams(location.search).get('lang');
  if (q) return { code: q.slice(0,2), name: { hi: 'Hindi', es: 'Spanish', ar: 'Arabic' }[q.slice(0,2)] || q };
  var gt = (document.cookie.match(/googtrans=\/en\/([a-z-]+)/i) || [])[1];
  if (gt) return { code: gt.slice(0,2), name: { hi: 'Hindi', es: 'Spanish', ar: 'Arabic' }[gt.slice(0,2)] || gt };
  var hl = document.documentElement.lang;
  if (hl) return { code: hl.slice(0,2), name: { hi: 'Hindi', es: 'Spanish', ar: 'Arabic' }[hl.slice(0,2)] || hl || 'English' };
  return { code: 'en', name: 'English' };
}

// If already qualified, skip
if (localStorage.getItem('wps_qual_done')) return;

var locale = pageLocale();
// Bot's FIRST message: English intro + language choice chips
// We inject into the existing chat panel. The chat root is #wps-chat,
// messages container is #wps-messages. A bot bubble pattern used in support.js
// is: div.wps-bubble.wps-bubble-bot

var chatBox = document.getElementById('wps-messages');
if (!chatBox) { console.log('guide: no chat box'); return; }

var lang = locale;
// Always start in English per user requirement, then ask preference
var intro = 'Hi! I\'m the RelyStack assistant. Would you prefer to chat in ' + lang.name + '?';
var bubble = document.createElement('div');
bubble.className = 'wps-bubble wps-bubble-bot';
bubble.textContent = intro;
chatBox.appendChild(bubble);

// Chips: Yes/No
var chipsDiv = document.createElement('div');
chipsDiv.className = 'wps-qual-chips';
var yesBtn = document.createElement('button');
yesBtn.className = 'wps-qual-chip';
yesBtn.textContent = 'Yes, ' + lang.name;
var noBtn = document.createElement('button');
noBtn.className = 'wps-qual-chip';
noBtn.textContent = 'No, keep English';
chipsDiv.appendChild(yesBtn);
chipsDiv.appendChild(noBtn);
chatBox.appendChild(chipsDiv);
chatBox.scrollTop = chatBox.scrollHeight;

// State
var QUAL = { chosen: null, need: null, done: false };

yesBtn.onclick = function() {
  QUAL.chosen = lang.code;
  // Ask need question in the chosen language (or English if not Hindi/Es/Ar)
  var needQ = '';
  if (QUAL.chosen === 'hi') needQ = 'आपको सबसे ज्यादा किसमें मदद चाहिए right now?';
  else if (QUAL.chosen === 'es') needQ = '¿Qué necesita ayuda más ahora?';
  else if (QUAL.chosen === 'ar') needQ = 'ما الذي تحتاجون'aide الآن?';
  else needQ = 'What do you need help with most right now?';
  
  var input = document.createElement('div');
  input.className = 'wps-bubble wps-bubble-visitor';
  input.contentEditable = 'true';
  input.placeholder = 'Type your answer...';
  chatBox.appendChild(input);
  input.focus();
  chatBox.scrollTop = chatBox.scrollHeight;
  
  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && this.textContent.trim()) {
      QUAL.need = this.textContent.trim();
      this.textContent = '';
      // POST to /api/leads
      var notes = 'Guided lang choice: ' + QUAL.chosen + ' | Need: ' + QUAL.need + ' | From: ' + location.pathname;
      // Use the existing api() function from support.js (it's global)
      api('/leads', { method: 'POST', body: JSON.stringify({ name: '', email: '', phone: '', source: 'chat-guide', site_url: location.href, notes: notes, __noCaptcha: true, website: '', company: '', phone2: '' }) })
        .then(function() {
          // Confirmation bubble
          var endB = document.createElement('div');
          endB.className = 'wps-bubble wps-bubble-bot';
          endB.textContent = (QUAL.chosen === 'hi' ? 'Gracias! Un ingeniero se pondrá en contacto dentro de 30 minutos (24/7).' :
                               QUAL.chosen === 'es' ? '¡Gracias! Un ingeniero se pondrá en contacto en los próximos 30 minutos (24/7).' :
                               QUAL.chosen === 'ar' ? 'شكراً! سيواصل المهندس التواصل خلال 30 دقيقة (24/7).' :
                               'Thanks! An engineer will reach out within 30 minutes (24/7). Meanwhile, want a Teams call? [Teams]');
          chatBox.appendChild(endB);
          localStorage.setItem('wps_qual_done', '1');
          QUAL.done = true;
        })
        .catch(function() {
          var endB = document.createElement('div');
          endB.className = 'wps-bubble wps-bubble-bot';
          endB.textContent = 'Thanks! An engineer will reach out soon.';
          chatBox.appendChild(endB);
          localStorage.setItem('wps_qual_done', '1');
          QUAL.done = true;
        });
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  });
  chatBox.appendChild(chipsDiv);
};

noBtn.onclick = function() {
  QUAL.chosen = 'en';
  var input = document.createElement('div');
  input.className = 'wps-bubble wps-bubble-visitor';
  input.contentEditable = 'true';
  input.placeholder = 'Type your answer...';
  chatBox.appendChild(input);
  input.focus();
  chatBox.scrollTop = chatBox.scrollHeight;
  
  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && this.textContent.trim()) {
      QUAL.need = this.textContent.trim();
      this.textContent = '';
      var notes = 'Guided lang choice: en | Need: ' + QUAL.need + ' | From: ' + location.pathname;
      api('/leads', { method: 'POST', body: JSON.stringify({ name: '', email: '', phone: '', source: 'chat-guide', site_url: location.href, notes: notes, __noCaptcha: true, website: '', company: '', phone2: '' }) })
        .then(function() {
          var endB = document.createElement('div');
          endB.className = 'wps-bubble wps-bubble-bot';
          endB.textContent = 'Thanks! An engineer will reach out within 30 minutes (24/7). Meanwhile, want a Teams call? [Teams]';
          chatBox.appendChild(endB);
          localStorage.setItem('wps_qual_done', '1');
          QUAL.done = true;
        })
        .catch(function() {
          var endB = document.createElement('div');
          endB.className = 'wps-bubble wps-bubble-bot';
          endB.textContent = 'Thanks! An engineer will reach out soon.';
          chatBox.appendChild(endB);
          localStorage.setItem('wps_qual_done', '1');
          QUAL.done = true;
        });
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  });
  chatBox.appendChild(input);
};
