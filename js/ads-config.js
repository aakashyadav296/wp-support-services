/* ======================================================================
   RelyStack — Google Ads conversion config (SINGLE SOURCE OF TRUTH)
   ----------------------------------------------------------------------
   PASTE YOUR 4 REAL STRINGS HERE — ONE EDIT, EVERY PAGE UPDATED.
   Loaded by /checkout/ and all 5 /ads/ pages via <script src="...ads-config.js">.

   Find these in Google Ads > Goals > Conversions > each conversion action
   > "Tag setup" > "Install the tag yourself":

     AW_ID ......... the AW-XXXXXXXXXX from the global site snippet
     <action> ...... the AW-XXXXXXXXXX/YYYYYYYY label for each conversion

   Until you paste them, every event is recorded to the dataLayer/honeypot
   and the ops console still exports offline conversions — nothing breaks.
   ====================================================================== */
(function () {
  'use strict';

  var AW_ID = 'AW-943349878';

  window.WPS_ADS_CONFIG = {
    /* 1 of 4 — the global Google tag id (identical for every action). */
    AW_ID: AW_ID,

    /* 2, 3, 4 of 4 — one label per conversion action, LABEL ONLY.
       No AW- prefix here: js/lp-events.js composes the full
       'AW-943349878/<label>' pair itself from AW_ID + this value.
       Including the prefix produced the malformed
       'AW-943349878/AW-943349878/<label>' send_to that Google drops. */
    conversion_labels: {
      'Paid_Order_Capture':         'ltELCKWh0sQdEPbA6cED',
      'Qualified_Diagnosis_Submit': 'vaW0CJKk0cQdEPbA6cED',
      'Booked_Discovery_Call':      'VKspCKHM1sQdEPbA6cED',
      'COnversion':                 'dis0CKvpkWEQ9sDpwQM'
    },

    /* Event-name -> conversion-action-name mapping. Keys are the
       data-lp-event values the site fires; names must match the keys in
       conversion_labels above. */
    conversions: {
      'gtm-free-diagnosis': 'Paid_Order_Capture',
      'gtm-book-call':      'Booked_Discovery_Call',
      'gtm-whatsapp-chat':  'Qualified_Diagnosis_Submit',
      'gtm-paid-order':     'Paid_Order_Capture'
    },

    value: 29,
    currency: 'USD',
    order_id_prefix: 'WPS-'
  };

  /* ---- gtag container ------------------------------------------------
     Loaded once per page (guarded by the __wpsGtagLoading marker) from the
     official Google source. Async so it never blocks first paint, and
     wrapped so a CDN failure cannot break the config above.            */
  if (!window.__wpsGtagLoading) {
    window.__wpsGtagLoading = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag ||
      function () { window.dataLayer.push(arguments); };

    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + AW_ID;
    s.onerror = function () { /* analytics outage must not break lead capture */ };
    (document.getElementsByTagName('script')[0] || document.documentElement)
      .parentNode.insertBefore(s, null);

    window.gtag('js', new Date());
    window.gtag('config', AW_ID);
  }
})();