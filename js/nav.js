(function(){
'use strict';

// Initialize nav first
var s=document.currentScript;
var BASE=s?s.src.replace(/\js\/nav\.js.*$/,''):'';

// Inject the agentic visual theme injector
var agenticScript = document.createElement('script');
agenticScript.src = BASE + '/js/agentic-apply.js?v=20261224a';
agenticScript.defer = true;
document.head.appendChild(agenticScript);

var links=[['Services','services.html','mega'],['Free AI Tools','ai-directory/index.html','pill'],['Blog','blog/index.html'],['About','author.html'],['Pricing','pricing.html'],['Contact','contact.html'],['My Support','track-ticket.html','support-pill']];
var mobileOnly=[['n8n','n8n.html'],['Agentic AI','agentic-ai.html'],['Help articles','reference.html']];
links=links.concat(mobileOnly.map(function(l){l.push('only-m');return l;}));
var nav=document.getElementById('tpm-nav');if(!nav)return;if(nav.dataset.ready)return;nav.dataset.ready='1';if(location.pathname.endsWith('/')||location.pathname.endsWith('index.html')){nav.classList.add('nav-light');document.body.classList.add('nav-light-page');}

/* skip-link */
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
var brand=document.createElement('a');brand.className='brand';brand.href=BASE+'index.html';
var bimg=document.createElement('img');bimg.src=(location.pathname.endsWith('/')||location.pathname.endsWith('index.html'))?BASE+'/img/logo/r relystack-logo.png?v=20261224a':BASE+'/img/logo/relystack-logo.png?v=20261224a';
bimg.alt='RelyStack';bimg.className='tpm-brand-logo';bimg.width=132;bimg.height=37;bimg.loading='eager';
var btxt=document.createElement('span');btxt.className='tpm-brand-text';btxt.textContent='RelyStack';
brand.appendChild(bimg);brand.appendChild(btxt);inner.appendChild(brand);

var burger=document.createElement('button');burger.type='button';burger.className='burger';burger.setAttribute('aria-label','Menu');
burger.setAttribute('aria-expanded','false');burger.textContent='☰';inner.appendChild(burger);
var wrap=document.createElement('div');wrap.className='links';inner.appendChild(wrap);

links.forEach(function(l){
  var a=document.createElement('a');
  a.href=l[1].indexOf('http')===0?l[1]:BASE+'/'+l[1];
  a.textContent=l[0];
  if(l[2]==='mega'){a.dataset.mega='1';a.setAttribute('aria-haspopup','true');}
  if(l[2]==='pill'){a.className='nav-ai-pill';a.dataset.aiPill='1';}
  if(l[3]==='only-m'){a.className='only-m';}
  wrap.appendChild(a);
});

var sp=document.createElement('span');sp.className='sp';wrap.appendChild(sp);
var find=document.createElement('button');find.type='button';find.className='wps-open-finder';
find.setAttribute('aria-label','Find a service');find.textContent='Find a service';inner.appendChild(find);
var cta=document.createElement('a');cta.className='nav-cta';cta.href=BASE+'contact.html';cta.textContent='Get Help Now';inner.appendChild(cta);

/* language pill */
var langPill=document.createElement('button');langPill.type='button';langPill.className='lang-pill';
langPill.setAttribute('aria-haspopup','true');langPill.setAttribute('aria-expanded','false');
langPill.setAttribute('aria-label','Site language');
langPill.textContent='EN';
var langWrap=document.createElement('span');langWrap.className='lang-wrap';langWrap.appendChild(langPill);
inner.insertBefore(langWrap,cta);

burger.addEventListener('click',function(){var open=wrap.classList.toggle('open');
  burger.setAttribute('aria-expanded',open?'true':'false');});

wrap.addEventListener('click',function(e){
  if(e.target.tagName==='A'&&wrap.classList.contains('open')){
    wrap.classList.remove('open');burger.setAttribute('aria-expanded','false');
  }
});

nav.appendChild(inner);})();