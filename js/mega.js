(function(){
'use strict';
var BASE=(function(){var s=document.currentScript;if(!s){for(var a=document.getElementsByTagName('script'),i=a.length-1;i>=0;i--){if(/mega\.js/.test(a[i].src)){s=a[i];break;}}}return s?s.src.replace(/\/js\/mega\.js.*$/,''):'';})();
var TEAMS='https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
var ov=null, search=null, cats=null, countEl=null, items=[], trigger=null;
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML;}
function render(q){
  q=(q||'').trim().toLowerCase();
  var groups={}, order=[], n=0;
  items.forEach(function(x){
    if(q && (x.name+' '+x.category).toLowerCase().indexOf(q)<0) return;
    if(!groups[x.category]){groups[x.category]=[];order.push(x.category);}
    groups[x.category].push(x); n++;
  });
  countEl.textContent=n+' of '+items.length+' services';
  cats.innerHTML='';
  if(!n){var e=document.createElement('div');e.className='mega-empty';e.textContent='No service matches. Ask us on Teams and we will point you to the right one.';cats.appendChild(e);return;}
  order.forEach(function(c,ci){
    var box=document.createElement('div');box.className='mega-cat';box.style.setProperty('--ci',ci);
      var ul=document.createElement('ul');
      var h=document.createElement('li');h.className='mega-cat-h';h.textContent=c;ul.appendChild(h);
    groups[c].forEach(function(x){
      var li=document.createElement('li');var a=document.createElement('a');
      a.href=BASE+'/'+x.url;a.textContent=x.name;a.title=x.name;li.appendChild(a);ul.appendChild(li);
    });
    box.appendChild(ul);cats.appendChild(box);
  });
}
function open(v){
  if(!ov)return; ov.classList.toggle('is-open',!!v); document.body.style.overflow=v?'hidden':'';
  if(v){search.value='';render('');setTimeout(function(){search.focus();},60);}
}
function build(data){
  items=(data||[]).slice();
  items.unshift({name:'n8n workflow automation (landing page)',category:'Featured',url:'n8n.html'});
  items.unshift({name:'Enterprise & Higher-Ed Managed Services (landing page)',category:'Featured',url:'services/enterprise-higher-ed-managed-services.html'});
  items.unshift({name:'Free AI Tools Directory',category:'Featured',url:'ai-directory/index.html'});
  items.unshift({name:'Free Tools Hub (107 tools)',category:'Featured',url:'tools/index.html'});
  items.unshift({name:'Agentic AI automation (landing page)',category:'Featured',url:'agentic-ai.html'});
  ov=document.createElement('div');ov.className='mega-overlay';ov.setAttribute('role','dialog');
  ov.setAttribute('aria-modal','true');ov.setAttribute('aria-label','All services');
  ov.innerHTML='<div class="mega-inner"><div class="mega-top"><h2>All services</h2>'+
    '<span class="mega-count" id="mega-count"></span><span class="mega-sp"></span>'+
    '<input class="mega-search" id="mega-search" type="search" placeholder="Search 136 services..." aria-label="Search services">'+
    '<button class="mega-close" id="mega-close" type="button">Close</button></div>'+
    '<div class="mega-actions"><a href="services.html">Full catalog</a><a href="'+BASE+'/blog/">Blog</a>'+
    '<a href="'+BASE+'/site-check.html">Free site check</a><a href="'+BASE+'/author.html">About</a>'+
    '<a href="'+TEAMS+'" target="_blank" rel="noopener">Connect on Teams</a>'+
    '<a href="n8n.html">n8n automation</a><a href="agentic-ai.html">Agentic AI</a>'+
    '<a href="tickets.html">Ticket console</a></div><div class="mega-cats" id="mega-cats"></div></div>';
  document.body.appendChild(ov);
  search=ov.querySelector('#mega-search');cats=ov.querySelector('#mega-cats');countEl=ov.querySelector('#mega-count');
  ov.querySelector('#mega-close').addEventListener('click',function(){open(false)});
  ov.addEventListener('click',function(e){if(e.target===ov)open(false)});
  search.addEventListener('input',function(){render(search.value)});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape')open(false);
    if(e.altKey && e.key.toLowerCase()==='m'){e.preventDefault();open(!ov.classList.contains('is-open'));}
  });
  render('');
  /* trigger lives in the nav on one line */
  var nav=document.querySelector('nav .in')||document.querySelector('nav .nav-inner')||document.querySelector('nav');
  trigger=document.createElement('button');trigger.type='button';trigger.className='mega-trigger';
  trigger.textContent='Services \u25be';trigger.setAttribute('aria-label','Open all services menu');
  trigger.addEventListener('click',function(){open(true)});
  if(nav){
    var sp=nav.querySelector('.sp');
    try{
      if(sp && sp.parentNode===nav) nav.insertBefore(trigger,sp);
      else if(sp) sp.parentNode.insertBefore(trigger,sp);
      else nav.appendChild(trigger);
    }catch(_e){ nav.appendChild(trigger); }
    try{
      var navEl=(nav&&nav.tagName==='NAV')?nav:((nav&&nav.closest&&nav.closest('nav'))||nav);
      var bg=getComputedStyle(navEl).backgroundColor||'';
      var nums=bg.replace('rgba(','').replace('rgb(','').replace(')','').split(',')
        .map(function(x){return parseFloat(x)||0;});
      if(nums.length>=3){var lum=nums[0]*.299+nums[1]*.587+nums[2]*.114;
        trigger.style.setProperty('color', lum<128?'#f5f5f7':'#1d1d1f', 'important');}
    }catch(e){}
  } else {
    trigger.style.cssText='position:fixed;top:10px;right:16px;z-index:9400;background:#0071e3;color:#fff;padding:8px 14px;';
    document.body.appendChild(trigger);
  }
}
fetch(BASE+'/js/all_services\.json?v=20261201f').then(function(r){return r.json()}).then(build).catch(function(){build([])});
})();
