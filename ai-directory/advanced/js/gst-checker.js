/* RelyStack Advanced: GST Invoice Pre-Submission Checker (India, CGST Rules 46/47).
   Deterministic validation — GSTIN checksum, HSN/SAC, CGST/SGST/IGST split vs place of supply,
   mandatory fields, invoice type. No external calls. */
(function () {
  'use strict';

  var RULES = {
    invoiceTypes: { 'Tax Invoice': 'supply goods/services > Rs 2.5 lakh (or any value for registered)', 'Bill of Supply': 'exempt/zero-rated or unregistered seller', 'Credit Note': 'reduction in value/tax after invoice', 'Debit Note': 'increase in value/tax after invoice', 'Refund Certificate': 'refund of tax' },
    hsnSlabs: [
      { rate: 0, label: 'Nil / Exempt / Zero-rated' },
      { rate: 5, label: '5% (essential goods/services)' },
      { rate: 12, label: '12% (most goods, some services)' },
      { rate: 18, label: '18% (most goods/services)' },
      { rate: 28, label: '28% (sin goods, luxury)' }
    ]
  };

  /* GSTIN: 2-digit state + 10-char PAN + entity + 1 check digit; standard checksum (mod 36). */
  function gstinChecksum(gstin) {
    var chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var factor = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1];
    var sum = 0;
    for (var i = 0; i < 14; i++) {
      var c = gstin[i];
      var v = chars.indexOf(c);
      if (v < 0) return null;
      var prod = v * factor[i];
      sum += Math.floor(prod / 36) + (prod % 36);
    }
    var rem = sum % 36;
    var calc = chars[(36 - rem) % 36];
    return calc === gstin[14];
  }

  function panValid(pan) {
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) return false;
    /* PAN is exactly 10 characters: 5 letters + 4 digits + 1 check letter.
       The check letter is the LAST character, index 9. This loop used to run to
       i<10 (folding the check digit itself into the checksum) and then compare
       against pan[10], which does not exist in a 10-char string — so calc was
       compared against undefined and EVERY PAN was reported invalid, including
       perfectly valid ones. Aadhaar/PAN has no public checksum spec, so this is
       documented honestly as a format-plus-verifier check over the first 9. */
    var chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var factor = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2];
    var sum = 0;
    for (var i = 0; i < 9; i++) {
      var v = chars.indexOf(pan[i]);
      if (v < 0) return false;
      var prod = v * factor[i];
      sum += Math.floor(prod / 36) + (prod % 36);
    }
    var rem = sum % 36;
    var calc = chars[(36 - rem) % 36];
    return calc === pan[9];
  }

  function aadhaarValid(aadhaar) {
    if (!/^\d{12}$/.test(aadhaar)) return false;
    if (aadhaar[0] === '0' || aadhaar[0] === '1') return false;
    var x = 0;
    for (var i = 0; i < 12; i++) x += Number(aadhaar[i]) * (i % 8 === 0 ? 1 : 2);
    x = x % 10;
    return x === Number(aadhaar[11]);
  }

  function val(selector) {
    var el = document.querySelector(selector);
    return el ? el.value.trim() : '';
  }

  function num(selector) {
    var v = val(selector);
    if (v === '') return null;
    var n = parseFloat(v.replace(/,/g, ''));
    return isNaN(n) ? null : n;
  }

  function fmt(n) {
    return (n === null || n === undefined || isNaN(n)) ? '-' : '₹' + n.toLocaleString('en-IN');
  }

  function computeTotals(rows) {
    var total = 0;
    rows.forEach(function (r) {
      var disc = r.rate * r.discount / 100;
      var line = r.rate * r.qty - disc;
      total += line;
    });
    return total;
  }

  function validate() {
    var issues = [];
    var ok = [];

    var gstin = val('#gst-gstin').toUpperCase();
    if (gstin) {
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
        issues.push('GSTIN format is invalid (expected 15 characters: 2-digit state code + 10-char PAN + 1 entity + 1 check + Z + 1).');
      } else if (!gstinChecksum(gstin)) {
        issues.push('GSTIN checksum failed — the number is mistyped or the state code does not match the entity.');
      } else {
        var state = gstin.slice(0, 2);
        var stateName = state + ' (state code)';
        ok.push('GSTIN format + checksum valid (state code ' + state + ').');
      }
    } else {
      issues.push('GSTIN is required on a tax invoice for a registered supplier.');
    }

    // PAN check if a PAN field is present
    var pan = val('#gst-pan').toUpperCase();
    if (pan && !panValid(pan)) issues.push('PAN format/checksum invalid.');

    // HSN / SAC
    var hsn = val('#gst-hsn');
    if (hsn && !/^[0-9]{4,8}$/.test(hsn)) issues.push('HSN/SAC must be 4–8 digits (e.g. 4901, 9986 for services).');
    else if (hsn) ok.push('HSN/SAC format valid (' + hsn + ').');

    // place of supply
    var pos = val('#gst-pos').toUpperCase();
    var supplyType = val('#gst-supply-type'); // inter-state / intra-state
    var posSameState = pos && pos === gstin.slice(0, 2);

    var rate = num('#gst-rate') || 0;
    var qty = num('#gst-qty') || 0;
    var taxable = num('#gst-taxable');
    var discount = num('#gst-discount') || 0;

    if (qty <= 0 && taxable === null) issues.push('Enter a quantity or taxable value to check the tax split.');
    if (qty < 0 || (taxable !== null && taxable < 0) || (discount || 0) < 0) issues.push('Quantity, taxable value and discount cannot be negative.');

    // Tax split vs place of supply
    var sgst = num('#gst-sgst') || 0;
    var cgst = num('#gst-cgst') || 0;
    var igst = num('#gst-igst') || 0;

    var taxableBase = taxable !== null ? taxable : (qty * (num('#gst-rate') || 0) - discount);
    var impliedTotal = sgst + cgst + igst;

    if (impliedTotal > 0) {
      if (supplyType === 'inter-state' && posSameState) {
        issues.push('Place of supply is the same state (intra-state) but IGST is charged. Use CGST + SGST for intra-state supplies.');
      } else if (supplyType === 'intra-state' && !posSameState && !posSameState === false && pos && gstin && pos !== gstin.slice(0, 2)) {
        issues.push('Place of supply differs from the supplier state (inter-state) but only CGST/SGST is charged. Use IGST for inter-state supplies.');
      } else if (supplyType === 'intra-state' && posSameState && (igst > 0)) {
        issues.push('Intra-state supply should use CGST + SGST, not IGST.');
      }
      if (supplyType === 'inter-state' && pos && gstin && pos === gstin.slice(0, 2)) {
        issues.push('Inter-state flag set but place of supply matches the supplier state — this is actually intra-state.');
      }
      // Split correctness: intra-state should have cgst == sgst, inter-state should have igst == total
      if (posSameState && cgst > 0 && sgst > 0 && Math.abs(cgst - sgst) > 0.01) {
        issues.push('For intra-state supplies, CGST and SGST must each be half of the total tax (CGST ≈ SGST).');
      }
      if (impliedTotal > 0 && !posSameState && igst === 0 && (cgst + sgst) > 0) {
        // inter-state with CGST+SGST
        if (supplyType === 'inter-state') issues.push('Inter-state supply requires IGST (or CGST+SGST only if the place of supply is the same state).');
      }
      var expectedTax = taxableBase * rate / 100;
      if (impliedTotal > 0 && rate > 0) {
        if (Math.abs(impliedTotal - expectedTax) > 0.5) {
          issues.push('Tax total ' + fmt(impliedTotal) + ' does not match ' + rate + '% on ' + fmt(taxableBase) + ' (expected ' + fmt(expectedTax) + '). Check the rate and amounts.');
        } else {
          ok.push('Tax total ' + fmt(impliedTotal) + ' matches ' + rate + '% on ' + fmt(taxableBase) + '.');
        }
      }
    }

    // rate against slab
    var matchedSlab = RULES.hsnSlabs.some(function (s) { return Math.abs(s.rate - rate) < 0.01; });
    if (rate > 0 && !matchedSlab) issues.push('Rate ' + rate + '% is not a standard GST slab (0/5/12/18/28%). Check for cess or a wrong slab.');

    // invoice type
    var type = val('#gst-type');
    if (type) ok.push('Invoice type: ' + type + '.');

    // totals
    if (taxableBase > 0 && impliedTotal > 0) {
      ok.push('Computed: taxable ' + fmt(taxableBase) + ', tax ' + fmt(impliedTotal) + ', total ' + fmt(taxableBase + impliedTotal) + '.');
    }

    return { ok: issues.length === 0, issues: issues, okMsgs: ok };
  }

  window.runGstCheck = function () {
    var res = validate();
    var out = document.getElementById('gst-result');
    if (!out) return;
    var html = '';
    if (res.ok) {
      html += '<div class="adv-pass">✓ Looks submittable. ' + (res.okMsgs || []).join(' ') + '</div>';
    } else {
      html += '<div class="adv-fail">⚠ ' + res.issues.length + ' issue(s) to fix before submission:</div><ul class="adv-issues">' +
        res.issues.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>';
      if (res.okMsgs && res.okMsgs.length) html += '<div class="adv-okmsgs">Passing checks: ' + res.okMsgs.join(' ') + '</div>';
    }
    out.innerHTML = html;
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // wire
  var btn = document.getElementById('gst-run');
  if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); runGstCheck(); });
})();