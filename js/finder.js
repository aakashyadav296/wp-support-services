(function(){
'use strict';
var BASE=(function(){var s=document.currentScript;if(!s){for(var a=document.getElementsByTagName('script'),i=a.length-1;i>=0;i--){if(/finder\.js/.test(a[i].src)){s=a[i];break;}}}if(!s)return '';var u=s.src.replace(/\/js\/finder\.js.*$/,'');return u||'';})();
var data=[], filtered=[], active=0, cat='All', modal=null, input=null, list=null, chips=null, open=false;
var chat='https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML;}
function ensure(){
  if(modal) return;
  // Reuse an existing trigger when the page supplies one (the Apple nav has its own
  // pill button); never append a second button outside the nav flex container.
  var b = document.querySelector('.wps-open-finder');
  if (!b) {
    var nav = document.querySelector('nav .nav-inner') || document.querySelector('nav .in') || document.querySelector('nav');
    b = document.createElement('button');
    b.className = 'wps-find-btn'; b.type = 'button';
    b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Find a service</span><kbd>⌘K</kbd>';
    if (nav) nav.appendChild(b); else document.body.appendChild(b);
  }
  b.addEventListener('click', function () { toggle(true); });

  modal=document.createElement('div');modal.className='wps-finder';modal.setAttribute('role','dialog');
  modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Service finder');
  modal.innerHTML='<div class="wps-finder-backdrop"></div><div class="wps-finder-panel">'+
   '<div class="wps-finder-top"><span class="wps-finder-mark">WP</span><input class="wps-finder-input" type="search" placeholder="Search all services…  Try: WooCommerce, n8n, SFMC, malware" aria-label="Search services"><button class="wps-finder-close" type="button" aria-label="Close">esc</button></div>'+
   '<div class="wps-finder-chips"></div><div class="wps-finder-meta"></div><div class="wps-finder-list"></div>'+
   '<div class="wps-finder-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> open service</span><a href="'+chat+'" target="_blank" rel="noopener">Talk to us on Teams →</a></div></div>';
  document.body.appendChild(modal);
  input=modal.querySelector('.wps-finder-input');
  list=modal.querySelector('.wps-finder-list');
  chips=modal.querySelector('.wps-finder-chips');
  var meta=modal.querySelector('.wps-finder-meta');
  modal.querySelector('.wps-finder-backdrop').addEventListener('click',function(){toggle(false);});
  modal.querySelector('.wps-finder-close').addEventListener('click',function(){toggle(false);});
  input.addEventListener('input',function(){render();});
  input.addEventListener('keydown',function(e){
    if(e.key==='ArrowDown'){e.preventDefault();active=Math.min(active+1,filtered.length-1);mark();}
    if(e.key==='ArrowUp'){e.preventDefault();active=Math.max(active-1,0);mark();}
    if(e.key==='Enter'&&filtered[active]){e.preventDefault();window.location.href=filtered[active].url;}
  });
  document.addEventListener('keydown',function(e){
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();toggle(true);}
    if(e.key==='Escape'&&open)toggle(false);
    if(e.key==='/'&&!open&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault();toggle(true);}
  });
  var cats=['All'];data.forEach(function(x){if(cats.indexOf(x.category)<0)cats.push(x.category);});
  cats.forEach(function(c){
    var btn=document.createElement('button');btn.type='button';btn.className='wps-chip'+(c==='All'?' on':'');btn.textContent=c;
    btn.addEventListener('click',function(){cat=c;chips.querySelectorAll('.wps-chip').forEach(function(x){x.classList.remove('on');});btn.classList.add('on');render();});
    chips.appendChild(btn);
  });
  render();
}
function toggle(v){
  ensure();open=v;
  modal.classList.toggle('is-open',v);
  document.body.style.overflow=v?'hidden':'';
  if(v){input.value='';active=0;render();setTimeout(function(){input.focus();},40);}
}
function mark(){
  var nodes=list.querySelectorAll('.wps-finder-item');
  nodes.forEach(function(n,i){n.classList.toggle('sel',i===active);});
  var s=list.querySelector('.sel');if(s)s.scrollIntoView({block:'nearest'});
}
function render(){
  if(!list)return;
  var q=(input.value||'').trim().toLowerCase();
  filtered=data.filter(function(x){
    return (cat==='All'||x.category===cat)&&(!q||(x.name+' '+x.category).toLowerCase().indexOf(q)>=0);
  });
  var meta=modal.querySelector('.wps-finder-meta');
  meta.textContent=filtered.length+' service'+(filtered.length===1?'':'s')+(q?' matching "'+q+'"':'');
  list.innerHTML='';
  if(!filtered.length){
    var e=document.createElement('div');e.className='wps-finder-empty';
    e.innerHTML='No match. <a href="'+chat+'" target="_blank" rel="noopener">Ask us on Teams →</a>';
    list.appendChild(e);return;
  }
  filtered.slice(0,60).forEach(function(x,i){
    var a=document.createElement('a');a.className='wps-finder-item'+(i===active?' sel':'');a.href=x.url;
    a.innerHTML='<span class="wps-finder-num">'+String(i+1).padStart(2,'0')+'</span><span class="wps-finder-name">'+esc(x.name)+'</span><span class="wps-finder-cat">'+esc(x.category)+'</span>';
    a.addEventListener('mouseenter',function(){active=i;mark();});
    list.appendChild(a);
  });
  mark();
}
fetch(BASE+'/js/services_catalog\.json?v=20261201f').then(function(r){return r.json();}).then(function(d){data=d||[];ensure();}).catch(function(){data=[];ensure();});
})();