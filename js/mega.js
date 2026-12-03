(function(){
'use strict';
var BASE=(function(){var s=document.currentScript;if(!s){for(var a=document.getElementsByTagName('script'),i=a.length-1;i>=0;i--){if(/mega\.js/.test(a[i].src)){s=a[i];break;}}}return s?s.src.replace(/\/js\/mega\.js.*$/,''):'';})();
var TEAMS='https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com';
var ov=null, search=null, cats=null, countEl=null, items=[], tabs=null, collapseBtn=null;
var state={tab:'all', q:'', collapsed:false};
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML;}

/* Short tab labels — curated for the real catalog categories */
var TAB_MAP={
  'Digital Marketing Campaigns':'Marketing Campaigns',
  'Enterprise Marketing Automation & CRM':'Enterprise MA & CRM',
  'Marketing Automation & CRM':'MA & CRM',
  'Digital Business & Modernization':'Digital Business',
  'AI Chat, RAG & LibreChat':'AI Chat & RAG',
  'WordPress Security & Maintenance':'WP Security',
  'WhatsApp & Messaging':'WhatsApp',
  'Performance, SEO & Analytics':'Performance & SEO',
  'n8n & Workflow Automation':'n8n Workflows',
  'Creative & Content Production':'Creative & Content',
  'Integrations & Third-Party Services':'Integrations',
  'Migration, Hosting & Development':'Migration & Hosting',
  'Data, Search & Infrastructure':'Data & Infra',
  'Web & App Development':'Web & App Dev',
  'WooCommerce & E-commerce':'WooCommerce',
  'WordPress Core Services':'WordPress Core',
  'Agentic AI & Automation':'Agentic AI',
  'Enterprise & Higher-Ed':'Enterprise',
  'Featured':'Featured'
};
function tabLabel(cat){
  return TAB_MAP[cat] || String(cat).split('&')[0].split(',')[0].trim();
}

function matches(x,q){
  if(!q) return true;
  var hay=(x.name+' '+x.category+' '+(x.tags||[]).join(' ')).toLowerCase();
  return hay.indexOf(q)>=0;
}

function render(){
  var q=state.q, tab=state.tab;
  var groups={}, order=[], n=0;
  items.forEach(function(x){
    if(!matches(x,q)) return;
    if(tab!=='all' && x.category!==tab) return;
    if(!groups[x.category]){groups[x.category]=[];order.push(x.category);}
    groups[x.category].push(x); n++;
  });
  if(countEl) countEl.textContent=n+' of '+items.length+' services'+(tab!=='all'?' · '+tabLabel(tab):'');
  if(!cats) return;
  cats.innerHTML='';
  if(!n){
    var e=document.createElement('div');e.className='mega-empty';
    e.textContent='No service matches'+(q?' "'+q+'"':'')+'. Ask us on Teams and we will point you to the right one.';
    cats.appendChild(e);return;
  }
  order.forEach(function(c,ci){
    var box=document.createElement('div');box.className='mega-cat';box.style.setProperty('--ci',ci);
    var h=document.createElement('div');h.className='mega-cat-head';
    h.innerHTML='<span class="mega-cat-name"></span><span class="mega-cat-n"></span>';
    h.querySelector('.mega-cat-name').textContent=c;
    h.querySelector('.mega-cat-n').textContent=groups[c].length;
    box.appendChild(h);
    var ul=document.createElement('ul');
    groups[c].forEach(function(x){
      var li=document.createElement('li');
      var a=document.createElement('a');
      a.href=BASE+'/'+x.url; a.textContent=x.name; a.title=x.name;
      li.appendChild(a); ul.appendChild(li);
    });
    box.appendChild(ul); cats.appendChild(box);
  });
}

function renderTabs(){
  if(!tabs) return;
  var catsPresent={};
  items.forEach(function(x){catsPresent[x.category]=true;});
  var html='<button class="mega-tab on" data-tab="all" type="button">All</button>';
  Object.keys(catsPresent).forEach(function(c){
    html+='<button class="mega-tab" data-tab="'+esc(c)+'" type="button">'+esc(tabLabel(c))+'</button>';
  });
  tabs.innerHTML=html;
  tabs.querySelectorAll('.mega-tab').forEach(function(b){
    b.addEventListener('click',function(){
      tabs.querySelectorAll('.mega-tab').forEach(function(x){x.classList.remove('on');});
      b.classList.add('on');
      state.tab=b.getAttribute('data-tab');
      render();
    });
  });
}

function setCollapsed(v){
  state.collapsed=v;
  if(ov) ov.classList.toggle('is-collapsed',!!v);
  if(collapseBtn){ collapseBtn.textContent=v?'▢ Expand menu':'▁ Minimize menu'; collapseBtn.setAttribute('aria-expanded',v?'false':'true'); }
}

function open(v){
  if(!ov)return; ov.classList.toggle('is-open',!!v);
  document.body.style.overflow=v?'hidden':'';
  if(v){ search.value=''; state.q=''; state.tab='all'; renderTabs(); render(); setCollapsed(false); setTimeout(function(){search.focus();},60); }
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
  ov.innerHTML='<div class="mega-inner">'+
    '<div class="mega-top"><h2>All services</h2>'+
    '<span class="mega-count" id="mega-count"></span><span class="mega-sp"></span>'+
    '<input class="mega-search" id="mega-search" type="search" placeholder="Search 136 services..." aria-label="Search services">'+
    '<button class="mega-collapse" id="mega-collapse" type="button" aria-expanded="true">▁ Minimize menu</button>'+
    '<button class="mega-close" id="mega-close" type="button">Close</button></div>'+
    '<div class="mega-tabs" id="mega-tabs" role="tablist"></div>'+
    '<div class="mega-actions"><a href="services.html">Full catalog</a><a href="'+BASE+'/blog/">Blog</a>'+
    '<a href="'+BASE+'/site-check.html">Free site check</a><a href="'+BASE+'/author.html">About</a>'+
    '<a href="'+TEAMS+'" target="_blank" rel="noopener">Connect on Teams</a></div>'+
    '<div class="mega-cats" id="mega-cats"></div></div>';
  document.body.appendChild(ov);
  search=ov.querySelector('#mega-search');cats=ov.querySelector('#mega-cats');
  countEl=ov.querySelector('#mega-count');tabs=ov.querySelector('#mega-tabs');
  collapseBtn=ov.querySelector('#mega-collapse');
  ov.querySelector('#mega-close').addEventListener('click',function(){open(false);});
  collapseBtn.addEventListener('click',function(){setCollapsed(!state.collapsed);});
  search.addEventListener('input',function(){state.q=search.value.trim().toLowerCase();render();});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape')open(false);
    if(e.altKey && e.key.toLowerCase()==='m'){e.preventDefault();open(!ov.classList.contains('is-open'));}
  });
  renderTabs(); render('');
}
fetch(BASE+'/js/all_services.json?v=20261201f').then(function(r){if(!r.ok)throw new Error('http '+r.status);return r.json();})
  .then(build)
  .catch(function(){
    ov=document.createElement('div');ov.className='mega-overlay';
    ov.innerHTML='<div class="mega-inner"><div class="mega-top"><h2>All services</h2><span class="mega-sp"></span><button class="mega-close">Close</button></div><div class="mega-empty">The service index could not load. Use the <a href="services.html">full catalog</a> or <a href="'+TEAMS+'" target="_blank" rel="noopener">ask us on Teams</a>.</div></div>';
    document.body.appendChild(ov);
    ov.querySelector('.mega-close').addEventListener('click',function(){ov.classList.remove('is-open');});
  });

/* trigger lives in the nav on one line */
var nav=document.querySelector('nav .in')||document.querySelector('nav .nav-inner')||document.querySelector('nav');
var trigger=document.createElement('button');trigger.type='button';trigger.className='mega-trigger';
trigger.textContent='Services ▾';trigger.setAttribute('aria-label','Open all services menu');
trigger.addEventListener('click',function(){open(true)});
if(nav){
  var sp=nav.querySelector('.sp');
  try{
    if(sp && sp.parentNode===nav) nav.insertBefore(trigger,sp);
    else if(sp) sp.parentNode.insertBefore(trigger,sp);
    else nav.appendChild(trigger);
  }catch(_e){ nav.appendChild(trigger); }
}
})();
