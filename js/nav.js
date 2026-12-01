(function(){
'use strict';
var s=document.currentScript;var BASE=s?s.src.replace(/\/js\/nav\.js.*$/,''):'';
function L(p){return p?(BASE+'/'+p):'#';}
var links=[['Services','services.html','mega'],['Pricing','pricing.html'],
 ['Support desk','tickets.html'],['Contact','contact.html']];
var mobileOnly=[['n8n','n8n.html'],['Agentic AI','agentic-ai.html'],['Help articles','reference.html']];
links=links.concat(mobileOnly.map(function(l){l.push('only-m');return l;}));
var nav=document.getElementById('tpm-nav');if(!nav)return;if(nav.dataset.ready)return;nav.dataset.ready='1';
var inner=document.createElement('div');inner.className='nav-inner';
var brand=document.createElement('a');brand.className='brand';brand.href=L('index.html');brand.textContent='The People Meet';inner.appendChild(brand);
var burger=document.createElement('button');burger.type='button';burger.className='burger';burger.setAttribute('aria-label','Menu');
burger.setAttribute('aria-expanded','false');burger.textContent='\u2630';inner.appendChild(burger);
var wrap=document.createElement('div');wrap.className='links';inner.appendChild(wrap);
links.forEach(function(l){var a=document.createElement('a');a.href=l[1].indexOf('http')===0?l[1]:L(l[1]);
 a.textContent=l[0];if(l[2]==='mega'){a.dataset.mega='1';a.setAttribute('aria-haspopup','true');}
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
