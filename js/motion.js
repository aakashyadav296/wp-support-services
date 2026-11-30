(function(){
'use strict';
var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* reveals: IntersectionObserver, never a scroll listener */
if ('IntersectionObserver' in window) {
  var io = new IntersectionObserver(function(es){
    es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
  },{threshold:.08,rootMargin:'0px 0px -40px 0px'});
  document.querySelectorAll('.reveal').forEach(function(n){ io.observe(n); });
} else {
  document.querySelectorAll('.reveal').forEach(function(n){ n.classList.add('in'); });
}
/* progress bar via CSS scroll-driven animation where supported, rAF fallback gated */
var bar=document.querySelector('.wps-progress');
if(bar){
  if(!CSS.supports('animation-timeline','scroll()') && !reduce){
    var ticking=false;
    addEventListener('scroll',function(){
      if(ticking)return; ticking=true;
      requestAnimationFrame(function(){
        var h=document.documentElement.scrollHeight-innerHeight;
        bar.style.width=(h>0?(scrollY/h*100):0)+'%'; ticking=false;
      });
    },{passive:true});
  } else if (reduce) { bar.style.display='none'; }
}
/* spotlight border coords */
document.addEventListener('pointermove',function(e){
  var t=e.target.closest && e.target.closest('.tile'); if(!t)return;
  var r=t.getBoundingClientRect();
  t.style.setProperty('--mx',((e.clientX-r.left)/r.width*100)+'%');
  t.style.setProperty('--my',((e.clientY-r.top)/r.height*100)+'%');
},{passive:true});
/* count-up once, tabular figures */
if(!reduce && 'IntersectionObserver' in window){
  var cio=new IntersectionObserver(function(es){es.forEach(function(e){
    if(!e.isIntersecting)return; var n=e.target, target=parseFloat(n.dataset.count)||0, t0=performance.now(), dur=1100;
    function step(t){var p=Math.min(1,(t-t0)/dur), v=Math.round(target*(1-Math.pow(1-p,3)));
      n.textContent=v.toLocaleString(); if(p<1)requestAnimationFrame(step);}
    requestAnimationFrame(step); cio.unobserve(n);
  });},{threshold:.5});
  document.querySelectorAll('[data-count]').forEach(function(n){cio.observe(n)});
}
})();