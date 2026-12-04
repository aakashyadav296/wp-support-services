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
  window.WPS_ADS_CONFIG = {
    /* 1 of 4 ─ your global AW-XXXXXXXXXX (same string in all three labels) */
    AW_ID: 'AW-XXXXXXXXXX',

    /* 2, 3, 4 of 4 ─ one AW-XXXXXXXXXX/YYYYYYYY label per conversion action.
       Get each from the conversion action's Tag setup page. */
    conversion_labels: {
      'Paid_Order_Capture':         'AW-XXXXXXXXXX/AAAAAAAA',
      'Qualified_Diagnosis_Submit': 'AW-XXXXXXXXXX/BBBBBBBB',
      'Booked_Discovery_Call':      'AW-XXXXXXXXXX/CCCCCCCC'
    }
  };
})();