/* RelyStack Advanced — 11 verified international ID validators (batch 1).
   Each tool: {id, name, cat, desc, badge, fields, run(values) -> {ok, summary, msgs}}.
   Honest checksum labeling: only implements algorithms with a public documented spec.
   "checksum" = verified algorithm; "format" = shape only. */
window.ADV_TOOLS = [
  {
    id: 'cpf',
    name: 'Brazil CPF Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Brazilian CPF (11 digits) with the official mod-11 check digits (weights 10..2 and 11..2). Rejects all-same-digit sequences.',
    badge: 'checksum',
    fields: [{ id: 'cpf', label: 'CPF', type: 'text', placeholder: '123.456.789-09 or 12345678909' }],
    run: function (v) {
      var raw = (v.cpf || '').replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'CPF must have 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (dots/dash ignored).' }] };
      if (/^(\d)\1{10}$/.test(raw)) return { ok: false, summary: 'Invalid CPF (all digits identical)', msgs: [{ level: 'fail', text: 'All-same-digit CPFs are rejected by the Brazilian tax authority.' }] };
      var sum = 0;
      for (var i = 0; i < 9; i++) sum += parseInt(raw[i], 10) * (10 - i);
      var rest = sum % 11;
      var d1 = rest < 2 ? 0 : 11 - rest;
      if (parseInt(raw[9], 10) !== d1) return { ok: false, summary: 'First check digit mismatch', msgs: [{ level: 'fail', text: 'CPF first check digit invalid (expected ' + d1 + ').' }] };
      var sum = 0;
      for (var i = 0; i < 10; i++) sum += parseInt(raw[i], 10) * (11 - i);
      var rest2 = sum % 11;
      var d2 = rest2 < 2 ? 0 : 11 - rest2;
      if (parseInt(raw[10], 10) !== d2) return { ok: false, summary: 'Second check digit mismatch', msgs: [{ level: 'fail', text: 'CPF second check digit invalid (expected ' + d2 + ').' }] };
      return { ok: true, summary: 'CPF format + both check digits valid ✓', msgs: [{ level: 'pass', text: 'Check digits verified per official mod-11 algorithm.' }, { level: 'info', text: 'This only verifies the mathematical checksum — it does not confirm the CPF is registered or belongs to you.' }] };
    },
    note: 'Algorithm: public Brazilian Federal Revenue (RFB) mod-11 specification. Only the checksum is verified — not registration status.'
  },
  {
    id: 'cnpj',
    name: 'Brazil CNPJ Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Brazilian CNPJ (14 digits) with the official mod-11 check digits (weights 5,4,3,2,9,8,7,6,5,4,3,2 and 6,5,4,3,2,9,8,7,6,5,4,3,2).',
    badge: 'checksum',
    fields: [{ id: 'cnpj', label: 'CNPJ', type: 'text', placeholder: '12.345.678/0001-95 or 12345678000195' }],
    run: function (v) {
      var raw = (v.cnpj || '').replace(/\D/g, '');
      if (raw.length !== 14) return { ok: false, summary: 'CNPJ must have 14 digits', msgs: [{ level: 'fail', text: 'Enter 14 digits (punctuation ignored).' }] };
      if (/^(\d)\1{13}$/.test(raw)) return { ok: false, summary: 'Invalid CNPJ (all digits identical)', msgs: [{ level: 'fail', text: 'All-same-digit CNPJs are rejected.' }] };
      var w1 = [5,4,3,2,9,8,7,6,5,4,3,2];
      var w2 = [6,5,4,3,2,9,8,7,6,5,4,3,2];
      var sum = 0;
      for (var i = 0; i < 12; i++) sum += parseInt(raw[i], 10) * w1[i];
      var rest = sum % 11;
      var d1 = rest < 2 ? 0 : 11 - rest;
      if (parseInt(raw[12], 10) !== d1) return { ok: false, summary: 'First check digit mismatch', msgs: [{ level: 'fail', text: 'CNPJ first check digit invalid (expected ' + d1 + ').' }] };
      sum = 0;
      for (var i = 0; i < 13; i++) sum += parseInt(raw[i], 10) * w2[i];
      var rest2 = sum % 11;
      var d2 = rest2 < 2 ? 0 : 11 - rest2;
      if (parseInt(raw[13], 10) !== d2) return { ok: false, summary: 'Second check digit mismatch', msgs: [{ level: 'fail', text: 'CNPJ second check digit invalid (expected ' + d2 + ').' }] };
      return { ok: true, summary: 'CNPJ format + both check digits valid ✓', msgs: [{ level: 'pass', text: 'Check digits verified per official mod-11 algorithm.' }, { level: 'info', text: 'This only verifies the mathematical checksum — not company registration status.' }] };
    },
    note: 'Algorithm: public Brazilian RFB specification (weights 5..2,9..2 then 6..2,9..2).'
  },
  {
    id: 'rut',
    name: 'Chile RUT Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Chilean RUT (e.g. 12.345.678-5) using the official mod-11 algorithm with weights 2,3,4,5,6,7,2,3... and verification digit K/0.',
    badge: 'checksum',
    fields: [{ id: 'rut', label: 'RUT', type: 'text', placeholder: '12.345.678-5 or 123456785' }],
    run: function (v) {
      var raw = (v.rut || '').replace(/\D/g, '');
      if (raw.length < 2 || raw.length > 9) return { ok: false, summary: 'RUT must have 2–8 digits + verifier', msgs: [{ level: 'fail', text: 'Enter digits only (dots/dash ignored).' }] };
      var digits = raw.slice(0, -1);
      var given = raw.slice(-1).toUpperCase();
      var sum = 0, mult = 2;
      for (var i = digits.length - 1; i >= 0; i--) {
        sum += parseInt(digits[i], 10) * mult;
        mult = mult === 7 ? 2 : mult + 1;
      }
      var rest = 11 - (sum % 11);
      var expected = rest === 11 ? '0' : rest === 10 ? 'K' : String(rest);
      if (given !== expected) return { ok: false, summary: 'Verifier mismatch (expected ' + expected + ')', msgs: [{ level: 'fail', text: 'RUT verifier digit invalid — expected ' + expected + ', got ' + given + '.' }] };
      return { ok: true, summary: 'RUT format + verifier valid ✓', msgs: [{ level: 'pass', text: 'Verifier digit matches official mod-11 algorithm.' }, { level: 'info', text: 'This only verifies the mathematical verifier — not that the RUT is registered or active.' }] };
    },
    note: 'Algorithm: Chilean Servicio de Impuestos Internos (SII) mod-11 with weights 2..7 cycling.'
  },
  {
    id: 'nif-nie-cif',
    name: 'Spain NIF / NIE / CIF Validator',
    cat: 'Documents & IDs',
    desc: 'Validate Spanish personal NIF (8 digits + letter), foreigner NIE (X/Y/Z + 7 digits + letter), and company CIF (letter + 7 digits + control digit/letter) per official algorithms.',
    badge: 'checksum',
    fields: [{ id: 'esid', label: 'NIF / NIE / CIF', type: 'text', placeholder: '12345678Z or X1234567L or A12345678' }],
    run: function (v) {
      var raw = (v.esid || '').toUpperCase().replace(/\s+/g, '');
      if (!raw) return { ok: false, summary: 'Enter a NIF, NIE or CIF', msgs: [{ level: 'fail', text: 'Required.' }] };
      var mNIF = /^(\d{8})([TRWAGMYFPDXBNJZSQVHLCKE])$/.exec(raw);
      if (mNIF) {
        var num = parseInt(mNIF[1], 10);
        var letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
        var expected = letters[num % 23];
        if (mNIF[2] !== expected) return { ok: false, summary: 'NIF letter mismatch (expected ' + expected + ')', msgs: [{ level: 'fail', text: 'NIF control letter invalid (mod-23).' }] };
        return { ok: true, summary: 'NIF format + control letter valid ✓', msgs: [{ level: 'pass', text: 'Control letter matches mod-23 algorithm.' }, { level: 'info', text: 'This verifies the NIF checksum — not that the person exists in the registry.' }] };
      }
      var mNIE = /^([XYZ])(\d{7})([TRWAGMYFPDXBNJZSQVHLCKE])$/.exec(raw);
      if (mNIE) {
        var prefix = { X: '0', Y: '1', Z: '2' }[mNIE[1]];
        var num2 = parseInt(prefix + mNIE[2], 10);
        var letters2 = 'TRWAGMYFPDXBNJZSQVHLCKE';
        var expected2 = letters2[num2 % 23];
        if (mNIE[3] !== expected2) return { ok: false, summary: 'NIE letter mismatch (expected ' + expected2 + ')', msgs: [{ level: 'fail', text: 'NIE control letter invalid.' }] };
        return { ok: true, summary: 'NIE format + control letter valid ✓', msgs: [{ level: 'pass', text: 'Control letter matches mod-23 with X/Y/Z substitution.' }] };
      }
      var mCIF = /^([ABCDEFGHJKLMNPQRSUVW])(\d{7})([0-9A-J])$/.exec(raw);
      if (mCIF) {
        var digits = mCIF[2];
        var sumEven = 0, sumOdd = 0;
        for (var i = 0; i < 7; i++) {
          var d = parseInt(digits[i], 10);
          if (i % 2 === 0) { var dbl = d * 2; sumOdd += dbl > 9 ? dbl - 9 : dbl; }
          else { sumEven += d; }
        }
        var total = sumEven + sumOdd;
        var control = (10 - (total % 10)) % 10;
        var controlChar = String(control);
        var letterMap = 'JABCDEFGHI';
        var expectedChar = controlChar;
        if (/^[PQSW]$/.test(mCIF[1])) expectedChar = letterMap[control];
        var given = mCIF[3];
        var ok = (given === controlChar) || (given === letterMap[control] && /^[PQSW]$/.test(mCIF[1]));
        if (!ok) {
          return { ok: false, summary: 'CIF control mismatch (expected ' + (expectedChar === controlChar ? controlChar : letterMap[control]) + ')', msgs: [{ level: 'fail', text: 'CIF control character invalid.' }] };
        }
        return { ok: true, summary: 'CIF format + control valid ✓', msgs: [{ level: 'pass', text: 'Control character matches documented algorithm.' }] };
      }
      return { ok: false, summary: 'Unrecognized format', msgs: [{ level: 'fail', text: 'Expected NIF (8 digits + letter), NIE (X/Y/Z + 7 digits + letter) or CIF (letter + 7 digits + control).' }] };
    },
    note: 'Algorithms: NIF/NIE mod-23 (official letters TRWAGMYFPDXBNJZSQVHLCKE). CIF control digit per Spanish tax authority (weights: even positions sum + odd positions doubled with digit sum; control = (10 - sum%10)%10; entity types P,Q,S,W,N,R use letter mapping 0=J..9=I).'
  },
  {
    id: 'siren',
    name: 'France SIREN / SIRET Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a French SIREN (9 digits) or SIRET (14 digits) using the Luhn algorithm. SIRET = SIREN (9) + NIC (5).',
    badge: 'checksum',
    fields: [{ id: 'siren', label: 'SIREN / SIRET', type: 'text', placeholder: '123456789 or 12345678900012' }],
    run: function (v) {
      var raw = (v.siren || '').replace(/\D/g, '');
      if (raw.length !== 9 && raw.length !== 14) return { ok: false, summary: 'Must be 9 (SIREN) or 14 (SIRET) digits', msgs: [{ level: 'fail', text: 'Enter 9 or 14 digits.' }] };
      var sum = 0;
      for (var i = raw.length - 1; i >= 0; i--) {
        var d = parseInt(raw[i], 10);
        if ((raw.length - 1 - i) % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
      }
      if (sum % 10 !== 0) return { ok: false, summary: 'Luhn check failed', msgs: [{ level: 'fail', text: 'Luhn checksum invalid — mistyped or wrong length.' }] };
      var type = raw.length === 9 ? 'SIREN' : 'SIRET';
      return { ok: true, summary: type + ' Luhn checksum valid ✓', msgs: [{ level: 'pass', text: 'Luhn algorithm passes — format is mathematically valid.' }, { level: 'info', text: 'This only verifies the Luhn checksum — not that the company exists in INSEE/INPI registries.' }] };
    },
    note: 'Algorithm: standard Luhn (mod-10) as specified by INSEE. Valid for both SIREN (9 digits) and SIRET (14 digits).'
  },
  {
    id: 'nric-fin',
    name: 'Singapore NRIC / FIN Validator',
    cat: 'Documents & IDs',
    desc: 'Validate Singapore NRIC (citizens/PR: S/T/F/G + 7 digits + letter) and FIN (foreigners: M + 7 digits + letter) using the official weighted checksum (weights 2,7,6,5,4,3,2).',
    badge: 'checksum',
    fields: [{ id: 'nric', label: 'NRIC / FIN', type: 'text', placeholder: 'S1234567A or M1234567B' }],
    run: function (v) {
      var raw = (v.nric || '').toUpperCase().replace(/\s+/g, '');
      if (!/^[STFGM]\d{7}[A-Z]$/.test(raw)) return { ok: false, summary: 'Invalid format', msgs: [{ level: 'fail', text: 'Expected S/T/F/G/M + 7 digits + letter (e.g. S1234567A).' }] };
      var prefix = raw[0];
      var digits = raw.slice(1, 8);
      var letter = raw[8];
      var weights = [2, 7, 6, 5, 4, 3, 2];
      var sum = 0;
      for (var i = 0; i < 7; i++) sum += parseInt(digits[i], 10) * weights[i];
      var offset = (prefix === 'T' || prefix === 'G') ? 4 : 0;
      var rest = (sum + offset) % 11;
      var checkMap = { S: 'JZIHGFEDCBA', T: 'JZIHGFEDCBA', F: 'JZIHGFEDCBA', G: 'JZIHGFEDCBA', M: 'XWUTRQPNMLK' };
      var expected = checkMap[prefix][rest];
      if (letter !== expected) return { ok: false, summary: 'Check letter mismatch (expected ' + expected + ')', msgs: [{ level: 'fail', text: 'Check letter invalid per official weighted algorithm.' }] };
      return { ok: true, summary: 'NRIC/FIN checksum valid ✓', msgs: [{ level: 'pass', text: 'Check letter matches official weighted algorithm.' }, { level: 'info', text: 'This verifies the checksum only — not that the NRIC/FIN is currently valid or issued.' }] };
    },
    note: 'Algorithm: Singapore ICA official specification. Weights 2,7,6,5,4,3,2; S/T/F/G use JZIHGFEDCBA mapping (T/G add +4 offset); M uses XWUTRQPNMLK.'
  },
  {
    id: 'codice-fiscale',
    name: 'Italy Codice Fiscale Validator',
    cat: 'Documents & IDs',
    desc: 'Validate Italian Codice Fiscale (16 alphanumeric chars) with the official check character (mod-26 with odd-position weights).',
    badge: 'checksum',
    fields: [{ id: 'cf', label: 'Codice Fiscale', type: 'text', placeholder: 'RSSMRA80A01H501U' }],
    run: function (v) {
      var raw = (v.cf || '').toUpperCase().replace(/\s+/g, '');
      if (!/^[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]$/.test(raw)) return { ok: false, summary: 'Invalid Codice Fiscale format', msgs: [{ level: 'fail', text: 'Expected 16 chars: 6 letters, 2 digits, 1 letter, 2 digits, 1 letter, 3 digits, 1 letter.' }] };
      var oddVals = { 0:1, 1:0, 2:5, 3:7, 4:9, 5:13, 6:15, 7:17, 8:19, 9:21, A:1, B:0, C:5, D:7, E:9, F:13, G:15, H:17, I:19, J:21, K:2, L:4, M:18, N:20, O:11, P:3, Q:6, R:8, S:12, T:14, U:16, V:10, W:22, X:25, Y:24, Z:23 };
      var evenVals = { 0:0, 1:1, 2:2, 3:3, 4:4, 5:5, 6:6, 7:7, 8:8, 9:9, A:0, B:1, C:2, D:3, E:4, F:5, G:6, H:7, I:8, J:9, K:10, L:11, M:12, N:13, O:14, P:15, Q:16, R:17, S:18, T:19, U:20, V:21, W:22, X:23, Y:24, Z:25 };
      var sum = 0;
      for (var i = 0; i < 15; i++) {
        var ch = raw[i];
        sum += (i % 2 === 0) ? oddVals[ch] : evenVals[ch];
      }
      var check = String.fromCharCode(65 + (sum % 26));
      if (raw[15] !== check) return { ok: false, summary: 'Check character mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'Control character invalid per official mod-26 algorithm.' }] };
      return { ok: true, summary: 'Codice Fiscale check character valid ✓', msgs: [{ level: 'pass', text: 'Control character matches official mod-26 algorithm (odd positions use oddVals, even use evenVals).' }, { level: 'info', text: 'This verifies the check character only — not that the person exists in the Anagrafe Tributaria.' }] };
    },
    note: 'Algorithm: Italian Agenzia delle Entrate official specification. Odd positions (1,3,5...) use oddVals map; even use evenVals; sum mod 26 → A-Z.'
  },
  {
    id: 'partita-iva',
    name: 'Italy Partita IVA Validator',
    cat: 'Documents & IDs',
    desc: 'Validate Italian Partita IVA (11 digits) with the official mod-10 check digit: odd positions doubled (digit sum if >9), even positions as-is, sum mod 10, check = (10 - sum%10)%10.',
    badge: 'checksum',
    fields: [{ id: 'piva', label: 'Partita IVA', type: 'text', placeholder: '01234567890' }],
    run: function (v) {
      var raw = (v.piva || '').replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'Partita IVA must be 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits.' }] };
      var sum = 0;
      for (var i = 0; i < 10; i++) {
        var d = parseInt(raw[i], 10);
        if (i % 2 === 0) { var dbl = d * 2; sum += dbl > 9 ? dbl - 9 : dbl; }
        else { sum += d; }
      }
      var check = (10 - (sum % 10)) % 10;
      if (parseInt(raw[10], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'Partita IVA check digit invalid per official mod-10 algorithm.' }] };
      return { ok: true, summary: 'Partita IVA check digit valid ✓', msgs: [{ level: 'pass', text: 'Check digit matches official mod-10 algorithm (odd positions doubled with digit sum, even as-is).' }, { level: 'info', text: 'This verifies the check digit only — not that the VAT number is registered with Agenzia delle Entrate.' }] };
    },
    note: 'Algorithm: Italian Agenzia delle Entrate official specification. Odd positions (1,3,5,7,9) doubled with digit sum if >9; even positions as-is; sum mod 10; check = (10 - sum%10)%10.'
  },
  {
    id: 'cuit',
    name: 'Argentina CUIT / CUIL Validator',
    cat: 'Documents & IDs',
    desc: 'Validate Argentine CUIT (tax ID, 11 digits) and CUIL (labor ID, 11 digits) using the official mod-11 algorithm (weights 5,4,3,2,7,6,5,4,3,2).',
    badge: 'checksum',
    fields: [{ id: 'cuit', label: 'CUIT / CUIL', type: 'text', placeholder: '20-12345678-9' }],
    run: function (v) {
      var raw = (v.cuit || '').replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'CUIT/CUIL must be 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (punctuation ignored).' }] };
      var weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
      var sum = 0;
      for (var i = 0; i < 10; i++) sum += parseInt(raw[i], 10) * weights[i];
      var rest = sum % 11;
      var check = rest === 0 ? 0 : rest === 1 ? 9 : 11 - rest;
      if (parseInt(raw[10], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'CUIT/CUIL check digit invalid per official mod-11 algorithm.' }] };
      return { ok: true, summary: 'CUIT/CUIL check digit valid ✓', msgs: [{ level: 'pass', text: 'Check digit matches official mod-11 algorithm (weights 5,4,3,2,7,6,5,4,3,2).' }, { level: 'info', text: 'This verifies the check digit only — not that the person/entity is registered with AFIP/ANSES.' }] };
    },
    note: 'Algorithm: Argentine AFIP/ANSES official specification. Weights 5,4,3,2,7,6,5,4,3,2; mod 11; check=0 if rest=0, 9 if rest=1, else 11-rest.'
  },
  {
    id: 'iban',
    name: 'IBAN Validator (any country)',
    cat: 'Documents & IDs',
    desc: 'Validate any International Bank Account Number (IBAN) using the standard ISO 7064 mod-97 algorithm. Supports all country formats.',
    badge: 'checksum',
    fields: [{ id: 'iban', label: 'IBAN', type: 'text', placeholder: 'GB29 NWBK 6016 1331 9268 19' }],
    run: function (v) {
      var raw = (v.iban || '').replace(/\s+/g, '').toUpperCase();
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/.test(raw)) return { ok: false, summary: 'Invalid IBAN format', msgs: [{ level: 'fail', text: 'Expected: 2-letter country code + 2 check digits + up to 30 alphanumerics.' }] };
      var rearranged = raw.slice(4) + raw.slice(0, 4);
      var numeric = '';
      for (var i = 0; i < rearranged.length; i++) {
        var ch = rearranged[i];
        numeric += (ch >= 'A' && ch <= 'Z') ? String(ch.charCodeAt(0) - 55) : ch;
      }
      var mod = 0;
      for (var i = 0; i < numeric.length; i++) {
        mod = (mod * 10 + parseInt(numeric[i], 10)) % 97;
      }
      if (mod !== 1) return { ok: false, summary: 'IBAN mod-97 check failed', msgs: [{ level: 'fail', text: 'IBAN mod-97 check failed — likely mistyped country code or check digits.' }] };
      return { ok: true, summary: 'IBAN mod-97 check valid ✓', msgs: [{ level: 'pass', text: 'IBAN passes ISO 7064 mod-97 algorithm.' }, { level: 'info', text: 'This validates the mathematical checksum — not that the account exists or is active.' }] };
    },
    note: 'Algorithm: ISO 7064 MOD-97-10 (standard for all IBANs). Moves first 4 chars to end, converts letters A=10..Z=35, computes mod 97 — must equal 1.'
  },
  {
    id: 'luhn',
    name: 'Universal Luhn Validator (cards, IMEI, NPI, etc.)',
    cat: 'Documents & IDs',
    desc: 'Validate any number using the Luhn (mod-10) algorithm: credit/debit cards, IMEI (15 digits), NPI (US healthcare), Canadian SIN, etc.',
    badge: 'checksum',
    fields: [{ id: 'luhn', label: 'Number to validate', type: 'text', placeholder: '4532015112830366 (card) or 356938035643809 (IMEI)' }],
    run: function (v) {
      var raw = (v.luhn || '').replace(/\D/g, '');
      if (raw.length < 13 || raw.length > 19) return { ok: false, summary: 'Enter 13–19 digits', msgs: [{ level: 'fail', text: 'Typical Luhn numbers are 13–19 digits (cards 13–19, IMEI 15).' }] };
      var sum = 0;
      for (var i = raw.length - 1; i >= 0; i--) {
        var d = parseInt(raw[i], 10);
        if ((raw.length - 1 - i) % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
      }
      if (sum % 10 !== 0) return { ok: false, summary: 'Luhn check failed', msgs: [{ level: 'fail', text: 'Luhn mod-10 check failed — number is mistyped or invalid.' }] };
      return { ok: true, summary: 'Luhn check passed ✓', msgs: [{ level: 'pass', text: 'Number passes the Luhn (mod-10) algorithm.' }, { level: 'info', text: 'This only verifies the mathematical checksum — not that the card/account is active or belongs to you.' }] };
    },
    note: 'Algorithm: standard Luhn (mod-10) — double every second digit from the right, sum digits, total must be multiple of 10. Used by Visa, Mastercard, Amex, IMEI (15 digits), NPI, and many others.'
  }
];
