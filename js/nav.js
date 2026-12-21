(function(){
'use strict';
/* Load the sitewide short multi-step lead form (2nd position, 3 steps) - runs BEFORE any early return */
if (!window.__m2fLoaded) {
  window.__m2fLoaded = true;
  (function () {
    // currentScript is null for deferred scripts -> derive base from nav.js location
    var _s = document.currentScript;
    var _base = _s ? _s.src.replace(/\/js\/nav\.js.*$/, '') : (typeof BASE !== 'undefined' && BASE ? BASE : '');
    if (!_base) {
      // fallback: derive from the nav.js script tag in the document
      var _tags = document.querySelectorAll('script[src*="nav.js"]');
      if (_tags.length) _base = _tags[0].src.replace(/\/js\/nav\.js.*$/, '');
    }
    var src = (_base || '') + '/js/multi-step-form.js?v=20261214h6';
    if (!document.getElementById('m2f-script')) {
      var sc = document.createElement('script');
      sc.id = 'm2f-script';
      sc.src = src;
      sc.defer = true;
      document.head.appendChild(sc);
    }
  })();
}
var s=document.currentScript;var BASE=s?s.src.replace(/\/js\/nav\.js.*$/,''):'';
function L(p){return p?(BASE+'/'+p):'#';}
var links=[['Services','services.html','mega'],['Free AI Tools','ai-directory/index.html','pill'],['Blog','blog/index.html'],['About','author.html'],['Pricing','pricing.html'],['Contact','contact.html'],['My Support','track-ticket.html','support-pill']];
var mobileOnly=[['n8n','n8n.html'],['Agentic AI','agentic-ai.html'],['Help articles','reference.html']];
links=links.concat(mobileOnly.map(function(l){l.push('only-m');return l;}));
var nav=document.getElementById('tpm-nav');if(!nav)return;if(nav.dataset.ready)return;nav.dataset.ready='1';if(location.pathname.endsWith('/')||location.pathname.endsWith('index.html')){nav.classList.add('nav-light');document.body.classList.add('nav-light-page');}
/* skip-link: first focusable element for keyboard/screen-reader users */
if(!document.getElementById('wps-skip')){
  var _sk=document.createElement('a'); _sk.id='wps-skip'; _sk.className='skip-link';
  _sk.textContent='Skip to main content';
  var _st=document.createElement('style'); _st.textContent='.skip-link{position:absolute;left:0;top:0;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0;z-index:99999}.skip-link:focus{left:0;top:0;width:auto;height:auto;padding:12px 18px;margin:0;overflow:visible;clip:auto;clip-path:none;background:#0D9488;color:#fff;font:600 14px/1.4 system-ui,sans-serif;text-decoration:none;border-radius:0 0 8px 0}';
  document.head.appendChild(_st); document.body.insertBefore(_sk, document.body.firstChild);
  function initSkipLink(){
    var _mt=document.getElementById('main')||document.querySelector('main');
    if(!_mt){var _s=document.querySelector('section[id]'); if(_s){_s.setAttribute('id','main'); _mt=_s;}}
    if(!_mt&&document.getElementById('architect')){document.getElementById('architect').setAttribute('id','main'); _mt=document.getElementById('main');}
    if(!_mt){var _art=document.querySelector('article'); if(_art){_art.setAttribute('id','main'); _mt=_art;}}
    if(!_mt){var _m=document.querySelector('main'); if(_m){_mt=_m; _mt.setAttribute('id','main');}}
    if(!_mt){var _d=document.querySelector('.wrap'); if(_d){_d.setAttribute('id','main'); _mt=_d;}}
    if(!_mt){_mt=document.body; _mt.setAttribute('id','main');}
    _sk.href=_mt?'#main':'#';
  }
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',initSkipLink);}else{initSkipLink();}
  _sk.addEventListener('focus',initSkipLink); _sk.addEventListener('click',initSkipLink);
}
var inner=document.createElement('div');inner.className='nav-inner';
var brand=document.createElement('a');brand.className='brand';brand.href=L('index.html');
var bimg=document.createElement('img');bimg.src=(location.pathname.endsWith('/')||location.pathname.endsWith('index.html'))?BASE+'/img/logo/relystack-logo.png?v=20261214a':BASE+'/img/logo/relystack-logo.png?v=20261215a';;bimg.alt='RelyStack';bimg.className='tpm-brand-logo';bimg.width=132;bimg.height=37;bimg.loading='eager';
var btxt=document.createElement('span');btxt.className='tpm-brand-text';btxt.textContent='RelyStack';
brand.appendChild(bimg);brand.appendChild(btxt);inner.appendChild(brand);
var burger=document.createElement('button');burger.type='button';burger.className='burger';burger.setAttribute('aria-label','Menu');
burger.setAttribute('aria-expanded','false');burger.textContent='\u2630';inner.appendChild(burger);
var wrap=document.createElement('div');wrap.className='links';inner.appendChild(wrap);
links.forEach(function(l){var a=document.createElement('a');a.href=l[1].indexOf('http')===0?l[1]:L(l[1]);
 a.textContent=l[0];if(l[2]==='mega'){a.dataset.mega='1';a.setAttribute('aria-haspopup','true');}
 if(l[2]==='pill'){a.className='nav-ai-pill';a.dataset.aiPill='1';}
 if(l[3]==='only-m'){a.className='only-m';}
 wrap.appendChild(a);});
/* href-guard: mobile-only trio is enforced by href, not by array position */
try{
  wrap.querySelectorAll('a').forEach(function(a){
    var h=a.getAttribute('href')||'';
    if(/n8n\.html|agentic-ai\.html|reference\.html/.test(h)){a.classList.add('only-m');a.setAttribute('data-mobile-only','1');}
  });
}catch(_e){}
/* href-guard end */
var sp=document.createElement('span');sp.className='sp';wrap.appendChild(sp);
var find=document.createElement('button');find.type='button';find.className='wps-open-finder';
find.setAttribute('aria-label','Find a service');find.textContent='Find a service';inner.appendChild(find);
var cta=document.createElement('a');cta.className='nav-cta';cta.href=L('contact.html');cta.textContent='Get Help Now';inner.appendChild(cta);
/* language pill (v20261201g): renders on every page; lang.js supplies the dropdown + banner when present */
var langPill=document.createElement('button');langPill.type='button';langPill.className='lang-pill';
langPill.setAttribute('aria-haspopup','true');langPill.setAttribute('aria-expanded','false');
langPill.setAttribute('aria-label','Site language');langPill.textContent=langLabel();
var langWrap=document.createElement('span');langWrap.className='lang-wrap';langWrap.appendChild(langPill);
inner.insertBefore(langWrap,cta);
langPill.dataset.tpmBound='nav'; /* nav.js owns the click; lang.js must not double-bind */
langPill.addEventListener('click',function(e){
 e.stopPropagation();
 if(window.tpmLang&&typeof window.tpmLang.toggleDrop==='function'){window.tpmLang.toggleDrop();}
 else{fallbackDrop();}
});
function langLabel(){
 var m=document.cookie.match(/(?:^|; )googtrans=([^;]*)/);
 if(m){var c=decodeURIComponent(m[1]).split('/');var code=c.length?c[c.length-1]:'';if(code&&code!=='en')return code.toUpperCase();}
 return ((document.documentElement.getAttribute('lang')||'en').slice(0,5)||'en').toUpperCase();
}
function tpmPrefixNav(){
 try{
  var bp=BASE?new URL(BASE,location.href).pathname:'';
  bp=bp.replace(/\/+$/,'');
  var cur=decodeURIComponent(location.pathname);
  var rest=null;
  if(bp&&cur.indexOf(bp+'/')===0)rest=cur.slice(bp.length+1);
  else if(!bp)rest=cur.replace(/^\//,'');
  if(rest===null)return '';
  var parts=rest.split('/');var d=parts.length-1;
  return d>0?new Array(d+1).join('../'):'';
 }catch(_e){return '';}
}
function fallbackDrop(){
 var nav=document.getElementById('tpm-nav');if(!nav)return;
 var drop=nav.querySelector('.lang-drop');
 if(!drop){
  drop=document.createElement('div');drop.className='lang-drop';drop.dataTpmFallback='1';
  var pre=tpmPrefixNav();
  var cur=(location.pathname.split('/').pop()||'index.html');
  var localizedPages=['index.html','contact.html','pricing.html','services.html','site-check.html','author.html'];
  var hasNative=localizedPages.indexOf(cur)>=0;
  if(hasNative){
   var same=cur;
   drop.innerHTML='<div class="lang-sec">Official editions</div><div class="lang-official">'
    +'<a href="'+pre+'index.html">English</a><a href="'+pre+'hi/'+same+'">हिन्दी</a><a href="'+pre+'es/'+same+'">Español</a><a href="'+pre+'ar/'+same+'">العربية</a>'
    +'</div><div class="lang-foot">Machine translation by Google; quality may vary</div>';
  } else {
   drop.innerHTML='<div class="lang-sec">Translate this page</div>'
    +'<div class="lang-hint">No native edition of this page yet — the options below translate this page instead of sending you to the homepage.</div>'
    +'<div class="lang-official">'
    +'<button type="button" class="lang-gt" data-gt="hi" style="background:none;border:0;color:inherit;font:inherit;text-align:left;text-decoration:none;padding:2px 0;cursor:pointer">Translate this page &middot; हिन्दी</button>'
    +'<button type="button" class="lang-gt" data-gt="es" style="background:none;border:0;color:inherit;font:inherit;text-align:left;text-decoration:none;padding:2px 0;cursor:pointer">Translate this page &middot; Español</button>'
    +'<button type="button" class="lang-gt" data-gt="ar" style="background:none;border:0;color:inherit;font:inherit;text-align:left;text-decoration:none;padding:2px 0;cursor:pointer">Translate this page &middot; العربية</button>'
    +'<button type="button" class="lang-gt" data-gt="en" style="background:none;border:0;color:inherit;font:inherit;text-align:left;text-decoration:none;padding:2px 0;cursor:pointer">Translate this page &middot; English</button>'
    +'</div>';
  }
  nav.appendChild(drop);
 }
 var open=!drop.classList.contains('open');drop.classList.toggle('open',open);
 langPill.setAttribute('aria-expanded',open?'true':'false');}nav.appendChild(inner);
burger.addEventListener('click',function(){var open=wrap.classList.toggle('open');
 burger.setAttribute('aria-expanded',open?'true':'false');});
wrap.addEventListener('click',function(e){if(e.target.tagName==='A'&&wrap.classList.contains('open')){
 wrap.classList.remove('open');burger.setAttribute('aria-expanded','false');}});
wrap.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-mega]');if(!a)return;
 var t=document.querySelector('.mega-trigger');if(t){e.preventDefault();t.click();}});
try{
 var here=decodeURIComponent(location.pathname.split('/').pop()||'index.html');
 wrap.querySelectorAll('a').forEach(function(a){
   var target=(a.getAttribute('href')||'').split('/').pop()||'index.html';
   if(target===here){a.setAttribute('aria-current','page');}
 });
 if(here==='index.html'||here===''){var b=wrap.querySelector('a[href$="index.html"]');if(b)b.setAttribute('aria-current','page');}
}catch(_e){}

/* Add marquee slider after nav */
if (!document.querySelector('.marquee')) {
  var marquee = document.createElement('div');
  marquee.className = 'marquee';
  marquee.setAttribute('role', 'region');
  marquee.setAttribute('aria-label', 'Technologies and platforms the team works with');
  var track = document.createElement('div');
  track.className = 'marquee-track';
  var _root = BASE;
  if (!_root) {
    var _st = document.querySelector('script[src*="nav.js"]');
    if (_st) _root = _st.src.replace(/\/js\/nav\.js.*$/, '');
  }
  var items = [
    { t: 'WordPress', logo: 'wordpress.png' },
    { t: 'WooCommerce', logo: 'woocommerce.png' },
    { t: 'Malware cleanup' },
    { t: 'Core Web Vitals' },
    { t: 'n8n', logo: 'n8n.png' },
    { t: 'WhatsApp API', logo: 'whatsapp.png' },
    { t: 'SFMC', logo: 'sfmc.png' },
    { t: 'HubSpot', logo: 'hubspot.png' },
    { t: 'Pardot', logo: 'pardot.png' },
    { t: 'Salesforce Data Cloud', logo: 'salesforce.png' },
    { t: 'Docker', logo: 'docker.png' },
    { t: 'Redis', logo: 'redis.png' },
    { t: 'LibreChat', logo: 'librechat.png' },
    { t: 'Chroma RAG', logo: 'chroma.png' }
  ];
  function _mqItem(it) {
    var span = document.createElement('span');
    span.className = 'mq-item';
    if (it.logo) {
      var im = document.createElement('img');
      im.src = _root + '/img/logos/original/' + it.logo;
      im.alt = '';
      im.width = 24; im.height = 24;
      im.setAttribute('loading', 'eager');
      span.appendChild(im);
    }
    span.appendChild(document.createTextNode(it.t));
    return span;
  }
  items.forEach(function(it) { track.appendChild(_mqItem(it)); });
  // Duplicate for seamless loop
  items.forEach(function(it) { track.appendChild(_mqItem(it)); });
  marquee.appendChild(track);
  // Insert after nav
  nav.insertAdjacentElement('afterend', marquee);
}

})();