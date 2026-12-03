// ads.js — gclid/UTM capture + sessionStorage persistence + sticky mobile CTA
(() => {
  'use strict';

  // --- gclid/UTM extraction from URL ---
  function getParameterByName(param, url) {
    if (!url) url = window.location.href;
    param = param.replace(/[[]]/, '\\$&');
    const regex = new RegExp(`[?&]${param}(=([^&#]*)|&|#)`);
    const results = regex.exec(url);
    if (!results) return null;
    if (!results[2]) return '';
    return decodeURIComponent(results[2].replace(/\+/g, ' '));
  }

  function captureUtmAndGclid() {
    const gclid = getParameterByName('gclid');
    const utmSource = getParameterByName('utm_source');
    const utmMedium = getParameterByName('utm_medium');
    const utmCampaign = getParameterByName('utm_campaign');

    // Set hidden inputs
    const gclidInput = document.getElementById('ads-gclid');
    const sourceInput = document.getElementById('ads-utm-source');
    const mediumInput = document.getElementById('ads-utm-medium');
    const campaignInput = document.getElementById('ads-utm-campaign');

    if (gclidInput) gclidInput.value = gclid || '';
    if (sourceInput) sourceInput.value = utmSource || '';
    if (mediumInput) mediumInput.value = utmMedium || '';
    if (campaignInput) campaignInput.value = utmCampaign || '';

    // Persist in sessionStorage for return-visit restoration
    sessionStorage.setItem('ads_gclid', gclid || '');
    sessionStorage.setItem('ads_utm_source', utmSource || '');
    sessionStorage.setItem('ads_utm_medium', utmMedium || '');
    sessionStorage.setItem('ads_utm_campaign', utmCampaign || '');
  }

  // --- restore from sessionStorage on return visits ---
  function restoreFromStorage() {
    const gclidInput = document.getElementById('ads-gclid');
    const sourceInput = document.getElementById('ads-utm-source');
    const mediumInput = document.getElementById('ads-utm-medium');
    const campaignInput = document.getElementById('ads-utm-campaign');

    const gclid = sessionStorage.getItem('ads_gclid');
    const utmSource = sessionStorage.getItem('ads_utm_source');
    const utmMedium = sessionStorage.getItem('ads_utm_medium');
    const utmCampaign = sessionStorage.getItem('ads_utm_campaign');

    if (gclidInput && gclid) gclidInput.value = gclid;
    if (sourceInput && utmSource) sourceInput.value = utmSource;
    if (mediumInput && utmMedium) mediumInput.value = utmMedium;
    if (campaignInput && utmCampaign) campaignInput.value = utmCampaign;
  }

  // --- sticky mobile CTA when page > 3 viewports ---
  function initStickyMobileCTA() {
    const hero = document.querySelector('.hero');
    if (!hero) return;

    const vw = window.innerWidth;
    // 3 viewports ≈ 3 * innerWidth; if page height exceeds this, show sticky bar
    const heightThreshold = 3 * vw * (900 / 1440); // roughly 3 * desktop viewport height ratio
    // More accurate: 3 * full-screen viewports in pixels
    const thresholdPx = 3 * Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0);

    if (hero.offsetHeight > thresholdPx) {
      // Create sticky CTA bar
      const bar = document.createElement('div');
      bar.id = 'ads-sticky-cta';
      bar.style.cssText = `
        position: fixed; bottom: 0; left: 0; right: 0;
        background: var(--primary, #0D9488); color: white;
        padding: 12px 16px; text-align: z-index: 1000;
        z-index: 1000; box-shadow: 0 -2px 10px rgba(0,0,0,.15);
      `;
      bar.innerHTML = `
        <a href="https://teams.microsoft.com/l/chat/0/0?users=aakashyadav2963@gmail.com"
           class="sticky-cta-link" style="color:white;text-decoration:none;font-weight:500;">
          💬 Chat on Teams
        </a>
        <button class="sticky-cta-btn" style="margin-left:12px;background:#fff;color:#0D9488;border:none;padding:6px 12px;border-radius:4px;font-weight:600;">
          Call me
        </button>
      `;
      document.body.appendChild(bar);

      // Make call button trigger Teams call link
      bar.querySelector('.sticky-cta-btn').addEventListener('click', () => {
        window.open('https://teams.microsoft.com/l/call/0/0?users=aakashyadav2963@gmail.com', '_blank');
      });
    }
  }

  // --- init on DOMContentLoaded ---
  document.addEventListener('DOMContentLoaded', () => {
    captureUtmAndGclid();
    restoreFromStorage();
    initStickyMobileCTA();
  });

  // expose for debugging (optional)
  window.adsJs = { captureUtmAndGclid, restoreFromStorage, initStickyMobileCTA };
})();