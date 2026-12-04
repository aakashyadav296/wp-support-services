(function(){
'use strict';
var s=document.currentScript;var BASE=s?s.src.replace(/\/js\/nav\.js.*$/,''):'';
function L(p){return p?(BASE+'/'+p):'#';}
var links=[['Services','services.html','mega'],['Free AI Tools','ai-directory/index.html','pill'],['Blog','blog/index.html'],['About','author.html'],['Pricing','pricing.html'],['Contact','contact.html'],['My Support','track-ticket.html','support-pill']];
var mobileOnly=[['n8n','n8n.html'],['Agentic AI','agentic-ai.html'],['Help articles','reference.html']];
links=links.concat(mobileOnly.map(function(l){l.push('only-m');return l;}));
var nav=document.getElementById('tpm-nav');if(!nav)return;if(nav.dataset.ready)return;nav.dataset.ready='1';
var inner=document.createElement('div');inner.className='nav-inner';
var brand=document.createElement('a');brand.className='brand';brand.href=L('index.html');
var bimg=document.createElement('img');bimg.src=BASE+'/img/logo/relystack-logo-light.png?v=20261204c';bimg.alt='RelyStack';bimg.className='tpm-brand-logo';bimg.width=132;bimg.height=37;bimg.loading='eager';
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
  drop=document.createElement('div');drop.className='lang-drop';drop.dataset.tpmFallback='1';
  var pre=tpmPrefixNav();
  var cur=(location.pathname.split('/').pop()||'index.html');
  var same=['index.html','contact.html','pricing.html','services.html','site-check.html','author.html'].indexOf(cur)>=0?cur:'index.html';
  drop.innerHTML='<div class="lang-sec">Official editions</div><div class="lang-official">'
   +'<a href="'+pre+'index.html">English</a><a href="'+pre+'hi/'+same+'">हिन्दी</a><a href="'+pre+'es/'+same+'">Español</a><a href="'+pre+'ar/'+same+'">العربية</a>'
   +'</div><div class="lang-foot">Machine translation by Google; quality may vary</div>';
  nav.appendChild(drop);
 }
 var open=!drop.classList.contains('open');drop.classList.toggle('open',open);
 langPill.setAttribute('aria-expanded',open?'true':'false');
}
nav.appendChild(inner);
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
})();
