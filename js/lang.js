/* RelyStack — language layer v20261208f
   Official editions (en/hi/es/ar) + Google Translate combiner.
   Runs on the pages that reference it. Language is chosen AUTOMATICALLY from the
   visitor's country (IP) with their browser language as a first signal, applied
   once per session; every explicit choice (the pill, ?lang=, a dismissed banner)
   overrides it for that session. See autoLangFlow(). */
(function(){
'use strict';
var VERSION='20261205e';
var s=document.currentScript;
var BASE=s?s.src.replace(/\/js\/lang\.js.*$/,''):'';
/* ISO country -> site/google language (full enumerated list from the task spec) */
var COUNTRY_LANG={US:'en',CA:'en',GB:'en',AU:'en',NZ:'en',IE:'en',IN:'en',PK:'ur',BD:'bn',NP:'ne',LK:'si',BR:'pt',PT:'pt',MX:'es',AR:'es',CL:'es',CO:'es',ES:'es',FR:'fr',BE:'nl',NL:'nl',DE:'de',AT:'de',CH:'de',IT:'it',RU:'ru',UA:'uk',PL:'pl',CZ:'cs',SK:'sk',HU:'hu',RO:'ro',BG:'bg',GR:'el',TR:'tr',SA:'ar',AE:'ar',EG:'ar',QA:'ar',IL:'he',JP:'ja',KR:'ko',CN:'zh-CN',TW:'zh-TW',HK:'zh-TW',SG:'zh-CN',MY:'ms',ID:'id',VN:'vi',TH:'th',PH:'tl',SE:'sv',NO:'no',DK:'da',FI:'fi',ZA:'en',NG:'en',KE:'en'};
/* folders that ship as native (hand-written) editions */
var NATIVE=['hi','es','ar'];
var ENGLISH_NAMES={hi:'Hindi',es:'Spanish',ar:'Arabic'};
/* page files that exist inside every localized folder */
var LOCALIZED_PAGES=['index.html','contact.html','pricing.html','services.html','site-check.html','author.html'];
/* top-40: [google code, native label] — first 4 also exist as official editions */
var TOP40_LANGS=[['en','English'],['hi','हिन्दी'],['es','Español'],['fr','Français'],['ar','العربية'],['pt','Português'],['ru','Русский'],['de','Deutsch'],['ja','日本語'],['zh-CN','简体中文'],['zh-TW','繁體中文'],['it','Italiano'],['ko','한국어'],['id','Bahasa Indonesia'],['tr','Türkçe'],['nl','Nederlands'],['pl','Polski'],['sv','Svenska'],['da','Dansk'],['no','Norsk'],['fi','Suomi'],['th','ไทย'],['vi','Tiếng Việt'],['uk','Українська'],['he','עברית'],['el','Ελληνικά'],['hu','Magyar'],['ro','Română'],['cs','Čeština'],['sk','Slovenčina'],['bg','Български'],['ms','Bahasa Melayu'],['fa','فارسی'],['bn','বাংলা'],['ta','தமிழ்'],['te','తెలుగు'],['ur','اردو'],['ne','नेपाली'],['si','සිංහල'],['tl','Filipino'],['sw','Kiswahili']];

/* ---------- helpers ---------- */
function tpmPrefix(baseStr){
 try{
  var bp=baseStr?new URL(baseStr,location.href).pathname:'';
  bp=bp.replace(/\/+$/,'');
  var cur=decodeURIComponent(location.pathname);
  var rest=null;
  if(bp&&cur.indexOf(bp+'/')===0)rest=cur.slice(bp.length+1);
  else if(!bp)rest=cur.replace(/^\//,'');
  if(rest===null)return '';
  var parts=rest.split('/');
  var d=parts.length-1; /* last segment is the page file itself */
  return d>0?new Array(d+1).join('../'):'';
 }catch(_e){return '';}
}
function getCookie(n){try{var m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?decodeURIComponent(m[1]):null;}catch(_e){return null;}}
function setGoogtrans(code){document.cookie='googtrans=/en/'+code+';path=/;max-age=31536000;samesite=Lax';}
function clearGoogtrans(){var exp='; expires=Thu, 01 Jan 1970 00:00:00 GMT';try{document.cookie='googtrans=;path=/'+exp;document.cookie='googtrans=;path='+location.pathname+exp;}catch(_e){}}
function pageLang(){var a=document.documentElement.getAttribute('lang');return (a||'en').toLowerCase();}
function isEnPage(){var a=document.documentElement.getAttribute('lang');return !a||pageLang().slice(0,2)==='en';}
function currentTarget(){var g=getCookie('googtrans');if(g){var p=g.split('/');var code=p.length?p[p.length-1]:'';if(code&&code!=='en')return code;}return null;}
function pillLabel(){var t=currentTarget();if(t)return t.toUpperCase();return (pageLang().slice(0,5)||'en').toUpperCase();}
function labelOf(code){for(var i=0;i<TOP40_LANGS.length;i++){if(TOP40_LANGS[i][0]===code)return TOP40_LANGS[i][1];}return code;}
function bannerDismissed(){try{return localStorage.getItem('tpm-lang-dismissed')==='1';}catch(_e){return false;}}
function navEl(){return document.getElementById('tpm-nav');}

/* ---------- nav pill (nav.js builds it on every page; this is the fallback) ---------- */
function ensurePill(){
 var nav=navEl();if(!nav)return null;
 var pill=nav.querySelector('.lang-pill');
 if(!pill){
  var inner=nav.querySelector('.nav-inner')||nav;
  var wrap=document.createElement('span');wrap.className='lang-wrap';
  pill=document.createElement('button');pill.type='button';pill.className='lang-pill';
  pill.setAttribute('aria-haspopup','true');pill.setAttribute('aria-expanded','false');
  pill.setAttribute('aria-label','Site language');
  wrap.appendChild(pill);
  var cta=inner.querySelector('.nav-cta');
  if(cta)inner.insertBefore(wrap,cta);else inner.appendChild(wrap);
 }
 if(!pill.dataset.tpmBound){
  pill.dataset.tpmBound='lang';
  pill.addEventListener('click',function(e){e.stopPropagation();toggleDrop();});
 }
 pill.textContent=pillLabel();
 return pill;
}

/* ---------- dropdown ---------- */
function ensureDrop(){
 var nav=navEl();if(!nav)return null;
 var drop=nav.querySelector('.lang-drop');
 if(drop&&drop.dataset.tpmFallback){drop.parentNode.removeChild(drop);drop=null;}
 if(drop)return drop;
 drop=document.createElement('div');
 drop.className='lang-drop';
 drop.setAttribute('aria-label','Site language options');
 var pre=tpmPrefix(BASE);
  var cur=(location.pathname.split('/').pop()||'index.html');
  var here=location.pathname+location.search;
  var hasNative=function(folder){return LOCALIZED_PAGES.indexOf(cur)>=0;};
  /* Pages with no hand-written edition must NOT bounce to <lang>/index.html:
     they translate this page in place (Google) instead. */
  function officialItem(code,label){
   if(code==='en'){
    var en=pageLang().slice(0,2)==='en';
    return '<a href="'+(en?here:pre+'index.html')+'"'+(en?' aria-current="page"':'')+'>'+label+'</a>';
   }
   if(!hasNative(code)){
    return '<button type="button" class="lang-gt" data-gt="'+code+'" style="background:none;border:0;color:inherit;font:inherit;text-align:left;text-decoration:none;padding:2px 0;cursor:pointer">Translate this page &middot; '+label+'</button>';
   }
   return '<a href="'+pre+code+'/'+cur+'"'+(pageLang()===code?' aria-current="page"':'')+'>'+label+'</a>';
  }
  var h='<div class="lang-sec">Official editions</div>';
  if(!hasNative('hi'))h+='<div class="lang-hint">No native edition of this page yet — the options below translate this page instead of sending you to the homepage.</div>';
  h+='<div class="lang-official">';
  h+=officialItem('hi','हिन्दी (Hindi)')+officialItem('es','Español (Spanish)')+officialItem('ar','العربية (Arabic)')+officialItem('en','English');
  h+='</div>';
 /* native-quality JSON translations (powered by js/i18n-engine.js) — same URL with ?lang= */
 var NATIVE_JSON=[['en-GB','English (UK/IE)'],['de-DE','Deutsch (DACH)'],['fr-FR','Français'],['es-ES','Español (España)'],['es-419','Español (LatAm)'],['pt-BR','Português (BR)'],['hi-IN','हिन्दी (India)'],['ar-AE','العربية (GCC)'],['ja-JP','日本語'],['en-SG','English (SG/AU)']];
 /* locale codes contain digits (es-419, pt-BR, en-GB, en-SG): the old [a-zA-Z-]
   pattern truncated them (es-419 -> "es-" leaving "?419&lang=..." mangled hrefs) */
var curLangParam=(/[?&]lang=([a-zA-Z0-9-]{2,8})/.exec(location.search)||[])[1]||'';
 h+='<div class="lang-sec">Native translations</div><div class="lang-native">';
 for(var nk=0;nk<NATIVE_JSON.length;nk++){
  var ncode=NATIVE_JSON[nk][0];
  var nhref=location.pathname+location.search.replace(/([?&])lang=[a-zA-Z0-9-]+&?/,function(_,p){return p==='?'?'?':'';});
  if(nhref.indexOf('?')<0)nhref+='?lang='+ncode;else if(!/[?&]lang=/.test(nhref))nhref+='&lang='+ncode;
  h+='<a href="'+nhref+'"'+(curLangParam===ncode?' aria-current="page"':'')+' data-native-lang="'+ncode+'">'+NATIVE_JSON[nk][1]+'</a>';
 }
 h+='</div><div class="lang-sec">Translate via Google — top 40</div><div class="lang-grid">';
 var curT=currentTarget();
 for(var j=0;j<TOP40_LANGS.length;j++){
  var code=TOP40_LANGS[j][0];
  if(code==='en'||NATIVE.indexOf(code)>=0)continue;
  h+='<button type="button" class="lang-tr'+(curT===code?' active':'')+'" data-code="'+code+'"><span class="lng-name">'+TOP40_LANGS[j][1]+'</span><span class="lng-code">'+code.toUpperCase()+'</span></button>';
 }
 h+='</div><div class="lang-foot">Machine translation by Google; quality may vary</div>';
 drop.innerHTML=h;
 nav.appendChild(drop);
 drop.addEventListener('click',function(e){
  var btn=e.target.closest?e.target.closest('.lang-tr'):null;
      if(btn){e.preventDefault();performTranslate(btn.getAttribute('data-code'));return;}
      var gte=e.target.closest?e.target.closest('[data-gt]'):null;
      if(gte){e.preventDefault();performTranslate(gte.getAttribute('data-gt'));return;}
  var a=e.target.closest?e.target.closest('.lang-official a'):null;
    if(a){clearGoogtrans();} /* native editions are hand-written pages, not machine translations */
    /* persist a native JSON choice so the next page load keeps it (the link alone
       only carries ?lang=, which the engine's localStorage path used to miss) */
    var nl=e.target.closest?e.target.closest('a[data-native-lang]'):null;
    if(nl){try{if(window.RelyStackI18N&&window.RelyStackI18N.setLocale){window.RelyStackI18N.setLocale(nl.getAttribute('data-native-lang'));}}catch(_e){}}
 });
 return drop;
}
function toggleDrop(force){
 var nav=navEl();if(!nav)return;
 var drop=ensureDrop();if(!drop)return;
 var open=(typeof force==='boolean')?force:!drop.classList.contains('open');
 drop.classList.toggle('open',open);
 var pill=nav.querySelector('.lang-pill');
 if(pill)pill.setAttribute('aria-expanded',open?'true':'false');
}

/* ---------- Google Translate bootstrap (cookie combo flow) ---------- */
function ensureGt(){
 var el=document.getElementById('google_translate_element');
 if(!el){el=document.createElement('div');el.id='google_translate_element';el.style.display='none';document.body.appendChild(el);}
 if(!window.tpmGtInit){
  window.tpmGtInit=function(){
   try{
    if(window.google&&window.google.translate&&window.google.translate.TranslateElement){
     new window.google.translate.TranslateElement({pageLanguage:'en',layout:window.google.translate.TranslateElement.InlineLayout.SIMPLE},'google_translate_element');
    }
   }catch(_e){}
  };
 }
 if(!document.querySelector('script[data-tpm-gt]')){
  var sc=document.createElement('script');
  sc.src='https://translate.google.com/translate_a/element.js?cb=tpmGtInit';
  sc.async=true;
  sc.setAttribute('data-tpm-gt','1');
  (document.head||document.documentElement).appendChild(sc);
 }
}
function performTranslate(code){
 try{setGoogtrans(code);}catch(_e){}
 ensureGt();
 hideBanner();
 window.setTimeout(function(){location.reload();},60); /* user-initiated reload so the googtrans cookie + element apply together */
}

/* ---------- banner ---------- */
function hideBanner(){var b=document.getElementById('tpm-lang-banner');if(b&&b.parentNode){b.parentNode.removeChild(b);}}
function showBanner(msg,btnText,btnHref,onpick){
 hideBanner();
 var b=document.createElement('div');
 b.className='lang-banner';b.id='tpm-lang-banner';
 b.setAttribute('role','region');b.setAttribute('aria-label','Language suggestion');
 var inner=document.createElement('div');inner.className='lang-banner-inner';
 var msgEl=document.createElement('span');msgEl.className='lang-banner-msg';msgEl.innerHTML=msg;
 inner.appendChild(msgEl);
 if(btnHref){
  var go=document.createElement('a');go.className='lang-banner-go';go.href=btnHref;go.textContent=btnText;
  inner.appendChild(go);
 }else{
  var gob=document.createElement('button');gob.type='button';gob.className='lang-banner-go';gob.textContent=btnText;
  gob.addEventListener('click',onpick);
  inner.appendChild(gob);
 }
 var no=document.createElement('button');no.type='button';no.className='lang-banner-x';no.textContent='✕ Not now';
 no.addEventListener('click',function(){
  try{localStorage.setItem('tpm-lang-dismissed','1');}catch(_e){}
  hideBanner();
 });
 inner.appendChild(no);
 b.appendChild(inner);
 document.body.insertBefore(b,document.body.firstChild);
}
var lastIpapi=null;
/* ---------- automatic language selection ---------- */
var AUTO_KEY='tpm-lang-auto';
function autoDone(){try{return sessionStorage.getItem(AUTO_KEY)||localStorage.getItem(AUTO_KEY);}catch(_e){return null;}}
function markAuto(code){try{sessionStorage.setItem(AUTO_KEY,code);}catch(_e){}try{localStorage.setItem(AUTO_KEY,code);}catch(_e){}}
function explicitLangParam(){return (/[?&]lang=([a-zA-Z0-9-]{2,8})/.exec(location.search)||[])[1]||'';}
function stillFree(){
  /* every explicit choice wins over the automatic one */
  return isEnPage() && !getCookie('googtrans') && !explicitLangParam() && !bannerDismissed() && !autoDone();
}
function applyCode(code){
  if(!code||code==='en')return false;
  markAuto(code);
  if(NATIVE.indexOf(code)>=0){
    /* hand-written edition: navigate once. location.replace so the English page
       does not sit in the history behind it. */
    var cur=(location.pathname.split('/').pop()||'index.html');
    location.replace(tpmPrefix(BASE)+code+'/'+(LOCALIZED_PAGES.indexOf(cur)>=0?cur:'index.html'));
    return true;
  }
  /* machine translation: the same cookie + element combo the pill uses */
  try{setGoogtrans(code);}catch(_e){}
  ensureGt();
  window.setTimeout(function(){location.reload();},60);
  return true;
}
function lookupCountry(){
  try{
    var ctrl=new AbortController(),done=false;
    var tm=setTimeout(function(){if(!done){done=true;try{ctrl.abort();}catch(_e){}}},5000);
    return fetch('https://ipapi.co/json/',{signal:ctrl.signal})
      .then(function(r){return r.ok?r.json():null;})
      .then(function(j){
        if(done)return null;done=true;clearTimeout(tm);
        var cc=(j&&j.country_code)?String(j.country_code).toUpperCase():'';
        var code=cc?COUNTRY_LANG[cc]:null;
        lastIpapi={cc:cc,code:code||null};
        return code||null;
      })
      .catch(function(){if(!done){done=true;clearTimeout(tm);lastIpapi={error:'fetch-failed'};}return null;});
  }catch(_e){lastIpapi={error:'fetch-unavailable'};return Promise.resolve(null);}
}
function browserLang(){
  try{return ((navigator.languages&&navigator.languages.length)?navigator.languages[0]:(navigator.language||'en')).toLowerCase();}catch(_e){return 'en';}
}
/* Country (IP) first, browser language second. Applies once per session and
   never overrides an explicit choice, so a visitor who bounces back to English
   stays there until the next session. */
function autoLangFlow(){
  /* never hijack deep links to pages with no localized copy (admin.html,
     ops-portal.html, tickets, blog posts, tools...): the geo-swap only
     applies where a native edition of THIS page actually exists. */
  var curAuto=(location.pathname.split('/').pop()||'index.html');
  if(LOCALIZED_PAGES.indexOf(curAuto)<0)return;
  if(!stillFree())return;
  /* a browser already asking for a native edition is the strongest signal */
  var bl=browserLang().split('-')[0];
  if(NATIVE.indexOf(bl)>=0){ if(applyCode(bl))return; }
  lookupCountry().then(function(code){
    if(!code||!stillFree())return;
    /* never hijack deep links to pages with no localized copy (admin.html,
       ops-portal.html, tickets, blog posts, tools...): the geo-swap only
       applies where a native edition of THIS page actually exists. */
    var curAuto=(location.pathname.split('/').pop()||'index.html');
    if(LOCALIZED_PAGES.indexOf(curAuto)<0)return;
    applyCode(code);
  });
}

/* ---------- init ---------- */
function closeOnOutside(e){
 var nav=navEl();if(!nav)return;
 var drop=nav.querySelector('.lang-drop');
 if(!drop||!drop.classList.contains('open'))return;
 if(drop.contains(e.target))return;
 if(e.target.closest&&(e.target.closest('.lang-pill')||e.target.closest('.lang-wrap')))return;
 toggleDrop(false);
}
function init(){
 ensurePill();
 ensureDrop();
 if(/[?&]langdebug=1/.test(location.search))toggleDrop(true); /* QA: auto-open */
 if(getCookie('googtrans')&&isEnPage())ensureGt(); /* keep chosen translation alive on reload; no further reload */
 autoLangFlow();
 document.addEventListener('click',closeOnOutside);
 document.addEventListener('keydown',function(e){if(e.key==='Escape')toggleDrop(false);});
}
window.tpmLang={
 toggleDrop:toggleDrop,
 ensurePill:ensurePill,
 ensureDrop:ensureDrop,
 performTranslate:performTranslate,
 currentTarget:currentTarget,
 COUNTRY_LANG:COUNTRY_LANG,
 TOP40_LANGS:TOP40_LANGS,
 debug:{
  ipapi:function(){return lastIpapi;},
  showNative:function(code){showBanner('This site is also available in '+labelOf(code)+' ('+(ENGLISH_NAMES[code]||code)+').','Open '+labelOf(code)+' edition',tpmPrefix(BASE)+code+'/index.html',null);},
  showTranslate:function(code){showBanner('This site is written in English. Open it in '+labelOf(code)+' with Google Translate?','Translate to '+labelOf(code),null,function(){performTranslate(code);});},
  state:function(){var nav=navEl()||{};var drop=nav.querySelector?nav.querySelector('.lang-drop'):null;return{
   page:pageLang(),dismissed:bannerDismissed(),googtrans:getCookie('googtrans'),
   pill:(nav.querySelector&&nav.querySelector('.lang-pill'))?nav.querySelector('.lang-pill').textContent:null,
   dropOpen:!!(drop&&drop.classList.contains('open')),
   official:document.querySelectorAll('.lang-official a').length,
   grid:document.querySelectorAll('.lang-drop .lang-grid .lang-tr').length};}
 }
};
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',init);}else{init();}
})();
