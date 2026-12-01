/* The People Meet cookie consent – GDPR friendly, no external calls before consent */
(function(){
  var KEY='tpm_cookie_consent';
  function get(){try{return localStorage.getItem(KEY);}catch(e){return null;}}
  function set(v){try{localStorage.setItem(KEY,v);}catch(e){}}
  function banner(){
    if(get())return;
    var d=document.createElement('div');
    d.id='tpm-cookie-banner';
    d.innerHTML='<div class="tpm-cookie-text">We use strictly necessary cookies to run this site and, with your consent, privacy‑friendly analytics. Read our <a href="cookie-policy.html">Cookie Policy</a> and <a href="privacy-policy.html">Privacy Policy</a>.</div><div><button id="tpm-cookie-reject">Reject non‑essential</button> <button id="tpm-cookie-accept">Accept all</button></div>';
    document.body.appendChild(d);
    document.getElementById('tpm-cookie-accept').onclick=function(){set('accepted');d.remove();};
    document.getElementById('tpm-cookie-reject').onclick=function(){set('rejected');d.remove();};
  }
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',banner);}else{banner();}
})();
