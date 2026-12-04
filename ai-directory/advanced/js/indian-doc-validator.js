/* RelyStack Advanced: Indian Document Format Validator.
   PAN / Aadhaar / Voter ID / Passport / Driving Licence / GSTIN format + checksum.
   Deterministic client-side validation. */
(function () {
  'use strict';

  function charsToVal(c) {
    if (/^[0-9]$/.test(c)) return Number(c);
    if (/^[A-Z]$/.test(c)) return c.charCodeAt(0) - 55; // A=10 ... Z=35
    return -1;
  }

  /* PAN: 5 letters + 4 digits + 1 letter, mod-36 checksum over first 10. */
  /* PAN: Indian PAN has no public checksum. Format-only. */
  function panValid(pan) {
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) return { ok: false, msg: 'PAN format invalid — need 5 letters + 4 digits + 1 letter (e.g. ABCDE1234F).' };
    return { ok: true, msg: 'PAN format valid (no public checksum — format check only).' };
  }

  /* Aadhaar: length + leading-digit rule only; the official check-digit algorithm is not applied client-side. */
  function aadhaarValid(a) {
    if (!/^\d{12}$/.test(a)) return { ok: false, msg: 'Aadhaar must be exactly 12 digits.' };
    if (a[0] === '0' || a[0] === '1') return { ok: false, msg: 'Aadhaar cannot start with 0 or 1.' };
    return { ok: true, msg: 'Aadhaar format valid (12 digits, valid leading digit).' };
  }

  /* Voter ID (EPIC): 3 letters + 7 digits. */
  function voterValid(v) {
    if (!/^[A-Z]{3}[0-9]{7}$/.test(v)) return { ok: false, msg: 'Voter ID must be 3 letters + 7 digits (e.g. ABC1234567).' };
    return { ok: true, msg: 'Voter ID format valid.' };
  }

  /* Passport: 1 letter + 7 digits, or 2 letters + 7 digits. */
  function passportValid(p) {
    if (!/^[A-Z][0-9]{7}$/.test(p) && !/^[A-Z]{2}[0-9]{7}$/.test(p)) return { ok: false, msg: 'Passport must be 1 letter + 7 digits (or 2 letters + 7 digits).' };
    return { ok: true, msg: 'Passport format valid.' };
  }

  /* Driving Licence: numeric body + trailing check digit (common RTO formats). */
  function dlValid(dl) {
    if (!/^[0-9]{10,13}$/.test(dl)) return { ok: false, msg: 'Driving Licence should be numeric (10–13 digits, e.g. state code + number).' };
    var s = 0;
    for (var i = 0; i < dl.length - 1; i++) s += Number(dl[i]) * ((i % 2) + 1);
    var last = Number(dl[dl.length - 1]);
    var calc = s % 10;
    if (calc !== last && calc !== 10 - (s % 10) % 10) {
      return { ok: false, msg: 'Driving Licence check digit looks wrong — possible typo.' };
    }
    return { ok: true, msg: 'Driving Licence format + check digit valid.' };
  }

  /* GSTIN: the one document with a documented mod-36 checksum (weights 1,2 repeating). */
  function gstinValid(g) {
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(g)) return { ok: false, msg: 'GSTIN format invalid (15 chars: 2 state + 10 PAN + 1 entity + 1 check + Z + 1 check).' };
    var charset = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var factor = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2];
    var sum = 0;
    for (var i = 0; i < 14; i++) {
      var v = charsToVal(g[i]);
      if (v < 0) return { ok: false, msg: 'GSTIN contains an invalid character.' };
      var prod = v * factor[i];
      sum += Math.floor(prod / 36) + (prod % 36);
    }
    var idx = (36 - (sum % 36)) % 36;
    return { ok: charset[idx] === g[14], msg: charset[idx] === g[14] ? 'GSTIN format + checksum valid.' : 'GSTIN checksum mismatch — mistyped or wrong state code.' };
  }

  function val(sel) { var el = document.querySelector(sel); return el ? el.value.trim().toUpperCase() : ''; }

  function run() {
    var results = [];
    var pan = val('#idv-pan');
    if (pan) results.push(Object.assign({ field: 'PAN' }, panValid(pan)));
    var aad = val('#idv-aadhaar');
    if (aad) results.push(Object.assign({ field: 'Aadhaar' }, aadhaarValid(aad)));
    var vid = val('#idv-voter');
    if (vid) results.push(Object.assign({ field: 'Voter ID' }, voterValid(vid)));
    var pp = val('#idv-passport');
    if (pp) results.push(Object.assign({ field: 'Passport' }, passportValid(pp)));
    var dl = val('#idv-dl');
    if (dl) results.push(Object.assign({ field: 'Driving Licence' }, dlValid(dl)));
    var gstin = val('#idv-gstin');
    if (gstin) results.push(Object.assign({ field: 'GSTIN' }, gstinValid(gstin)));

    var out = document.getElementById('idv-result');
    if (!out) return;
    if (!results.length) { out.innerHTML = '<div class="adv-fail">Enter at least one document number to validate.</div>'; return; }
    var bad = results.filter(function (r) { return !r.ok; }).length;
    var html = bad === 0
      ? '<div class="adv-pass">✓ All entered document numbers are valid.</div><ul class="adv-issues">' +
        results.map(function (r) { return '<li><strong>' + r.field + '</strong>: ' + r.msg + '</li>'; }).join('') + '</ul>'
      : '<div class="adv-fail">⚠ ' + bad + ' of ' + results.length + ' need attention:</div><ul class="adv-issues">' +
        results.map(function (r) { return '<li><strong>' + r.field + '</strong>: ' + r.msg + '</li>'; }).join('') + '</ul>';
    out.innerHTML = html;
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  window.runIdv = run;
  var btn = document.getElementById('idv-run');
  if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); run(); });
})();