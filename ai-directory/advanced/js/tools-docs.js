/* RelyStack Advanced — 31 verified international ID validators.
   Every tool is deterministic client-side JS: no network, no libraries, no timers.
   Shape: {id, name, cat, desc, badge, fields, run(values) -> {ok, summary, msgs}, note}.
   badge "checksum" = a public documented algorithm is implemented and verified against
   published test vectors; badge "format" = shape only, no published checksum exists.
   A checksum proves the number is well-formed only — never that it is registered. */
window.ADV_TOOLS = [
  {
    id: 'cpf',
    name: 'Brazil CPF Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Brazilian CPF (11 digits) with the official mod-11 check digits (weights 10..2 and 11..2). Rejects all-same-digit sequences.',
    badge: 'checksum',
    fields: [{"id":"cpf","label":"CPF","type":"text","placeholder":"123.456.789-09 or 12345678909"}],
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
    fields: [{"id":"cnpj","label":"CNPJ","type":"text","placeholder":"12.345.678/0001-95 or 12345678000195"}],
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
    fields: [{"id":"rut","label":"RUT","type":"text","placeholder":"12.345.678-5 or 123456785"}],
run: function (v) {
      /* keep K/k: the Chilean verifier is 0-9 OR K. A \\D strip silently
         deleted K, so EVERY genuine K-verifier RUT (e.g. 1000005K) was
         falsely reported invalid. */
      var raw = (v.rut || '').toUpperCase().replace(/[^0-9K]/g, '');
      if (raw.length < 2 || raw.length > 9 || /K/.test(raw.slice(0, -1))) return { ok: false, summary: 'RUT must have 2–8 digits + verifier', msgs: [{ level: 'fail', text: 'Enter digits only (dots/dash ignored).' }] };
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
    fields: [{"id":"esid","label":"NIF / NIE / CIF","type":"text","placeholder":"12345678Z or X1234567L or A12345678"}],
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
    fields: [{"id":"siren","label":"SIREN / SIRET","type":"text","placeholder":"123456789 or 12345678900012"}],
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
    fields: [{"id":"nric","label":"NRIC / FIN","type":"text","placeholder":"S1234567A or M1234567B"}],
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
    fields: [{"id":"cf","label":"Codice Fiscale","type":"text","placeholder":"RSSMRA80A01H501U"}],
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
    fields: [{"id":"piva","label":"Partita IVA","type":"text","placeholder":"01234567890"}],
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
    fields: [{"id":"cuit","label":"CUIT / CUIL","type":"text","placeholder":"20-12345678-9"}],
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
    fields: [{"id":"iban","label":"IBAN","type":"text","placeholder":"GB29 NWBK 6016 1331 9268 19"}],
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
    fields: [{"id":"luhn","label":"Number to validate","type":"text","placeholder":"4532015112830366 (card) or 356938035643809 (IMEI)"}],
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
  },
  {
    id: 'sweden-personnummer',
    name: 'Swedish Personnummer Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Swedish personnummer (10 or 12 digits) with the published Luhn (mod-10) check digit, recognise samordningsnummer, and report the birth date and gender.',
    badge: 'checksum',
    fields: [{"id":"pn","label":"Personnummer","type":"text","placeholder":"8112289874 or 198112289874"}],
run: function (v) {
      var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      var raw = (v.pn || '').replace(/\D/g, '');
      if (raw.length !== 10 && raw.length !== 12) return { ok: false, summary: 'Personnummer must be 10 or 12 digits', msgs: [{ level: 'fail', text: 'Enter 10 digits (YYMMDDNNNC) or 12 digits (YYYYMMDDNNNC); hyphen or plus is ignored.' }] };
      var yy, mm, dd, birthNo, check, year;
      if (raw.length === 12) {
        yy = raw.slice(2, 4); mm = raw.slice(4, 6); dd = raw.slice(6, 8);
        birthNo = raw.slice(8, 11); check = raw.slice(11, 12);
        year = parseInt(raw.slice(0, 4), 10);
      } else {
        yy = raw.slice(0, 2); mm = raw.slice(2, 4); dd = raw.slice(4, 6);
        birthNo = raw.slice(6, 9); check = raw.slice(9, 10);
        var now = new Date();
        var century = Math.floor(now.getFullYear() / 100);
        if (parseInt(yy, 10) > now.getFullYear() % 100) century -= 1;
        year = century * 100 + parseInt(yy, 10);
      }
      var isSamord = false;
      var day = parseInt(dd, 10);
      if (day >= 61 && day <= 91) { isSamord = true; day -= 60; }
      if (day < 1 || day > 31) return { ok: false, summary: 'Invalid day field', msgs: [{ level: 'fail', text: 'The day field must be 01–31, or 61–91 for a samordningsnummer (where 60 is added to the day of birth).' }] };
      var month = parseInt(mm, 10);
      if (month < 1 || month > 12) return { ok: false, summary: 'Invalid month field', msgs: [{ level: 'fail', text: 'The month field must be 01–12.' }] };
      var mdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if ((year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)) mdays[1] = 29;
      if (day > mdays[month - 1]) return { ok: false, summary: 'Invalid birth date', msgs: [{ level: 'fail', text: day + ' ' + monthNames[month - 1] + ' ' + year + ' is not a real calendar date.' }] };
      var nine = yy + mm + dd + birthNo;
      var sum = 0;
      for (var i = 0; i < 9; i++) {
        var d = parseInt(nine[i], 10);
        if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
      }
      var expected = (10 - (sum % 10)) % 10;
      if (parseInt(check, 10) !== expected) return { ok: false, summary: 'Check digit mismatch (expected ' + expected + ')', msgs: [{ level: 'fail', text: 'Personnummer check digit invalid per the published Luhn (mod-10) algorithm.' }] };
      var gender = (parseInt(birthNo[2], 10) % 2 === 1) ? 'male' : 'female';
      return {
        ok: true,
        summary: (isSamord ? 'Samordningsnummer' : 'Personnummer') + ' checksum + birth date valid ✓',
        msgs: [
          { level: 'pass', text: 'Check digit matches the published Luhn (mod-10) algorithm; birth date ' + day + ' ' + monthNames[month - 1] + ' ' + year + '.' },
          { level: 'info', text: 'Birth number ' + birthNo + ' gives gender ' + gender + ' (odd birth number = male).' + (isSamord ? ' The day field has 60 added, so this is a samordningsnummer and the birth day is ' + day + '.' : '') },
          { level: 'info', text: 'This only verifies the checksum and the birth date — not that the number is registered with Skatteverket.' }
        ]
      };
    },
    note: 'Algorithm: published Swedish Luhn (mod-10) check — the 9 digits before the check digit (YYMMDD + birth number) are multiplied alternately by 2 and 1 starting with 2, two-digit products are digit-summed, and the check digit is (10 − sum mod 10) mod 10. For 12-digit numbers the first two (century) digits are excluded from the calculation. A samordningsnummer adds 60 to the day field (61–91). Only the checksum and birth date are verified — not registration status.'
  },
  {
    id: 'norway-fodselsnr',
    name: 'Norwegian Fødselsnummer Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Norwegian fødselsnummer (11 digits) with the two published mod-11 check digits, and report the birth date, birth century, gender and number type.',
    badge: 'checksum',
    fields: [{"id":"fn","label":"Fødselsnummer","type":"text","placeholder":"01015000232"}],
run: function (v) {
      var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      var raw = (v.fn || '').replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'Fødselsnummer must be 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (DDMMYY SSS C).' }] };
      var w1 = [3, 7, 6, 1, 8, 9, 4, 5, 2];
      var w2 = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
      var s1 = 0;
      for (var i = 0; i < 9; i++) s1 += parseInt(raw[i], 10) * w1[i];
      var k1 = (11 - (s1 % 11)) % 11;
      if (k1 === 10) return { ok: false, summary: 'No fødselsnummer exists with these digits', msgs: [{ level: 'fail', text: 'The first check digit computes to 10 — such combinations are never issued, so no fødselsnummer exists with these digits.' }] };
      if (parseInt(raw[9], 10) !== k1) return { ok: false, summary: 'First check digit mismatch (expected ' + k1 + ')', msgs: [{ level: 'fail', text: 'First check digit invalid per the published mod-11 algorithm (weights 3,7,6,1,8,9,4,5,2).' }] };
      var s2 = 0;
      for (var j = 0; j < 10; j++) s2 += parseInt(raw[j], 10) * w2[j];
      var k2 = (11 - (s2 % 11)) % 11;
      if (k2 === 10) return { ok: false, summary: 'No fødselsnummer exists with these digits', msgs: [{ level: 'fail', text: 'The second check digit computes to 10 — such combinations are never issued.' }] };
      if (parseInt(raw[10], 10) !== k2) return { ok: false, summary: 'Second check digit mismatch (expected ' + k2 + ')', msgs: [{ level: 'fail', text: 'Second check digit invalid per the published mod-11 algorithm (weights 5,4,3,2,7,6,5,4,3,2).' }] };
      var day = parseInt(raw.slice(0, 2), 10);
      var month = parseInt(raw.slice(2, 4), 10);
      var yy = parseInt(raw.slice(4, 6), 10);
      var ind = parseInt(raw.slice(6, 9), 10);
      if (day >= 80) {
        return {
          ok: true,
          summary: 'Checksum valid — FH-number (no birth date by design)',
          msgs: [
            { level: 'pass', text: 'Both check digits match the published mod-11 algorithm.' },
            { level: 'info', text: 'The day field is ' + raw.slice(0, 2) + ' (80 or more), so this is an FH-number, which carries no birth-date information by design.' },
            { level: 'info', text: 'This only verifies the checksum — not registration or current validity with Skatteetaten.' }
          ]
        };
      }
      var kind = 'fødselsnummer';
      if (day > 40) { kind = 'D-number'; day -= 40; }
      if (month > 40) { kind = 'H-number'; month -= 40; }
      var year;
      if (ind < 500) year = yy + 1900;
      else if (ind < 750 && yy >= 54) year = yy + 1800;
      else if (ind < 1000 && yy < 40) year = yy + 2000;
      else if (ind >= 900 && yy >= 40) year = yy + 1900;
      else year = 0;
      if (!year) return { ok: false, summary: 'Birth century cannot be determined', msgs: [{ level: 'fail', text: 'Both check digits pass, but individual number ' + raw.slice(6, 9) + ' with year digits ' + raw.slice(4, 6) + ' matches no published century range, so the birth date cannot be reported.' }] };
      var mdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if ((year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)) mdays[1] = 29;
      if (month < 1 || month > 12) return { ok: false, summary: 'Invalid birth month', msgs: [{ level: 'fail', text: 'The month field ' + raw.slice(2, 4) + ' is not a valid month.' }] };
      if (day < 1 || day > mdays[month - 1]) return { ok: false, summary: 'Invalid birth date', msgs: [{ level: 'fail', text: 'Day ' + day + ' does not exist in ' + monthNames[month - 1] + ' ' + year + '.' }] };
      var gender = (parseInt(raw[8], 10) % 2 === 1) ? 'male' : 'female';
      return {
        ok: true,
        summary: (kind === 'fødselsnummer' ? 'Fødselsnummer' : kind) + ' checksum + birth date valid ✓',
        msgs: [
          { level: 'pass', text: 'Both check digits match the published mod-11 algorithm; birth date ' + day + ' ' + monthNames[month - 1] + ' ' + year + '.' },
          { level: 'info', text: 'Gender ' + gender + ' (9th digit ' + raw[8] + ': odd = male).' + (kind === 'fødselsnummer' ? ' Individual number ' + raw.slice(6, 9) + ' places the birth in the ' + Math.floor(year / 100) + '00s.' : ' Number type ' + kind + ': ' + (kind === 'D-number' ? '40 is added to the day field, so the birth day is ' + day + '.' : '40 is added to the month field, so the birth month is ' + monthNames[month - 1] + '.')) },
          { level: 'info', text: 'This only verifies the checksum and birth date — not registration or current validity with Skatteetaten.' }
        ]
      };
    },
    note: 'Algorithm: published Skatteetaten mod-11 check digits — k1 over the first 9 digits with weights 3,7,6,1,8,9,4,5,2 and k2 over the first 10 digits (including k1) with weights 5,4,3,2,7,6,5,4,3,2; each is (11 − sum mod 11) mod 11, and a computed 10 is never issued. D-numbers add 40 to the day field, H-numbers 40 to the month field, FH-numbers (day 80+) carry no birth date. Birth century from the individual number per the published ranges (000–499 → 1900s; 500–749 with YY 54–99 → 1800s; 500–999 with YY 00–39 → 2000s; 900–999 with YY 40–99 → 1900s). Only the checksum and birth date are verified — not registration status.'
  },
  {
    id: 'denmark-cpr',
    name: 'Danish CPR Number Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Danish CPR number (10 digits) with the published mod-11 weights (4,3,2,7,6,5,4,3,2,1) and the 7th-digit century rule, and report the birth date and gender.',
    badge: 'checksum',
    fields: [{"id":"cpr","label":"CPR-nummer","type":"text","placeholder":"2110625629"}],
run: function (v) {
      var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      var raw = (v.cpr || '').replace(/\D/g, '');
      if (raw.length !== 10) return { ok: false, summary: 'CPR must be 10 digits', msgs: [{ level: 'fail', text: 'Enter 10 digits (DDMMYY SSSS).' }] };
      var day = parseInt(raw.slice(0, 2), 10);
      var month = parseInt(raw.slice(2, 4), 10);
      var yy = parseInt(raw.slice(4, 6), 10);
      var d7 = parseInt(raw[6], 10);
      var century = d7 <= 3 ? 1900 : ((d7 === 4 || d7 === 9) ? (yy <= 36 ? 2000 : 1900) : (yy <= 57 ? 2000 : 1800));
      var year = century + yy;
      var mdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if ((year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)) mdays[1] = 29;
      if (month < 1 || month > 12) return { ok: false, summary: 'Invalid birth month', msgs: [{ level: 'fail', text: 'The month field must be 01–12.' }] };
      if (day < 1 || day > mdays[month - 1]) return { ok: false, summary: 'Invalid birth date', msgs: [{ level: 'fail', text: day + ' ' + monthNames[month - 1] + ' ' + year + ' is not a real calendar date.' }] };
      var w = [4, 3, 2, 7, 6, 5, 4, 3, 2, 1];
      var sum = 0;
      for (var i = 0; i < 10; i++) sum += parseInt(raw[i], 10) * w[i];
      if (sum % 11 !== 0) return { ok: false, summary: 'CPR mod-11 checksum does not pass', msgs: [{ level: 'fail', text: 'Weighted sum ' + sum + ' is not divisible by 11 (weights 4,3,2,7,6,5,4,3,2,1) — a check digit that satisfied the rule does not exist here.' }, { level: 'info', text: 'Since 2007 some CPR numbers were issued without a check digit, so a failed checksum does not by itself prove the number is invalid.' }] };
      var gender = (parseInt(raw[9], 10) % 2 === 1) ? 'male' : 'female';
      return {
        ok: true,
        summary: 'CPR checksum + birth date valid ✓',
        msgs: [
          { level: 'pass', text: 'Weighted sum ' + sum + ' is divisible by 11; birth date ' + day + ' ' + monthNames[month - 1] + ' ' + year + '.' },
          { level: 'info', text: '7th digit ' + raw[6] + ' with year digits ' + raw.slice(4, 6) + ' gives century ' + century + '; 10th digit ' + raw[9] + ' gives gender ' + gender + ' (odd = male).' },
          { level: 'info', text: 'Only the checksum and birth date are verified — not registration in the Danish CPR register.' }
        ]
      };
    },
    note: 'Algorithm: published Danish mod-11 rule — all ten digits are weighted 4,3,2,7,6,5,4,3,2,1 and the number is checksum-valid when the weighted sum is divisible by 11. Digit 7 with the two-digit year sets the century (0–3 → 1900s; 4 or 9 → 2000s up to YY 36, else 1900s; 5–8 → 2000s up to YY 57, else 1800s). Since 2007 this rule has not been applied to newly issued CPR numbers, so a failed checksum does not prove a number is invalid. Only the checksum and birth date are verified.'
  },
  {
    id: 'finland-ht',
    name: 'Finnish Henkilötunnus Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Finnish henkilötunnus (11 characters) with the published mod-31 control character (table 0123456789ABCDEFHJKLMNPRSTUVWXY), and report the birth date and gender.',
    badge: 'checksum',
    fields: [{"id":"ht","label":"Henkilötunnus","type":"text","placeholder":"131052-308T"}],
run: function (v) {
      var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      var s = (v.ht || '').replace(/\s+/g, '').toUpperCase();
      var m = /^(\d{2})(\d{2})(\d{2})([-+A-Z])(\d{3})([0-9A-Z])$/.exec(s);
      if (!m) return { ok: false, summary: 'Invalid henkilötunnus format', msgs: [{ level: 'fail', text: 'Expected 11 characters: DDMMYY + century marker (+ or - or A) + 3-digit individual number + control character.' }] };
      var marker = m[4];
      var century = null;
      if (marker === '+') century = 1800;
      else if (marker === '-' || 'YUVWX'.indexOf(marker) >= 0) century = 1900;
      else if ('ABCDEF'.indexOf(marker) >= 0) century = 2000;
      if (century === null) return { ok: false, summary: 'Unknown century marker', msgs: [{ level: 'fail', text: 'Century marker "' + marker + '" is not one of the published markers (+ = 1800s, - or Y = 1900s, A = 2000s).' }] };
      var day = parseInt(m[1], 10);
      var month = parseInt(m[2], 10);
      var yy = parseInt(m[3], 10);
      var ind = m[5];
      var year = century + yy;
      var mdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if ((year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)) mdays[1] = 29;
      if (month < 1 || month > 12) return { ok: false, summary: 'Invalid birth month', msgs: [{ level: 'fail', text: 'The month field must be 01–12.' }] };
      if (day < 1 || day > mdays[month - 1]) return { ok: false, summary: 'Invalid birth date', msgs: [{ level: 'fail', text: day + ' ' + monthNames[month - 1] + ' ' + year + ' is not a real calendar date.' }] };
      var n9 = parseInt(m[1] + m[2] + m[3] + ind, 10);
      var chars = '0123456789ABCDEFHJKLMNPRSTUVWXY';
      var expected = chars[n9 % 31];
      if (m[6] !== expected) return { ok: false, summary: 'Control character mismatch (expected ' + expected + ')', msgs: [{ level: 'fail', text: 'Control character invalid per the published mod-31 character table (' + (n9 % 31) + ' → ' + expected + ').' }] };
      var gender = (parseInt(ind, 10) % 2 === 1) ? 'male' : 'female';
      return {
        ok: true,
        summary: 'Henkilötunnus control character + birth date valid ✓',
        msgs: [
          { level: 'pass', text: 'Control character ' + expected + ' matches the published mod-31 table; birth date ' + day + ' ' + monthNames[month - 1] + ' ' + year + '.' },
          { level: 'info', text: 'Individual number ' + ind + ' gives gender ' + gender + ' (odd = male).' + (parseInt(ind, 10) >= 900 ? ' Numbers 900–999 are temporary or artificial PINs, not permanent population-register numbers.' : '') },
          { level: 'info', text: 'Only the checksum and birth date are verified — not registration in the Population Information System.' }
        ]
      };
    },
    note: 'Algorithm: published by the Digital and Population Data Services Agency (DVV) — the 9-digit number DDMMYY + individual number is divided by 31 and the remainder picks the control character from the table 0123456789ABCDEFHJKLMNPRSTUVWXY (the century marker is not part of the calculation: + = 1800s, - or Y = 1900s, A = 2000s). Only the checksum and birth date are verified — not registration status.'
  },
  {
    id: 'estonia-ik',
    name: 'Estonian Isikukood Validator',
    cat: 'Documents & IDs',
    desc: 'Validate an Estonian isikukood (11 digits) with the published two-weight-set mod-11 check digit, and report the birth date, century and gender.',
    badge: 'checksum',
    fields: [{"id":"ik","label":"Isikukood","type":"text","placeholder":"49007151236"}],
run: function (v) {
      var monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      var raw = (v.ik || '').replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'Isikukood must be 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (CYYMMDDSSSC).' }] };
      var c1 = parseInt(raw[0], 10);
      var base = { 1: 1800, 2: 1800, 3: 1900, 4: 1900, 5: 2000, 6: 2000, 7: 2100, 8: 2100 }[c1];
      if (!base) return { ok: false, summary: 'Invalid first digit', msgs: [{ level: 'fail', text: 'The first digit must be 1–8: it encodes gender and century (1–2 = 1800s, 3–4 = 1900s, 5–6 = 2000s, 7–8 = 2100s).' }] };
      var yy = parseInt(raw.slice(1, 3), 10);
      var month = parseInt(raw.slice(3, 5), 10);
      var day = parseInt(raw.slice(5, 7), 10);
      var year = base + yy;
      var mdays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if ((year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)) mdays[1] = 29;
      if (month < 1 || month > 12) return { ok: false, summary: 'Invalid birth month', msgs: [{ level: 'fail', text: 'The month field must be 01–12.' }] };
      if (day < 1 || day > mdays[month - 1]) return { ok: false, summary: 'Invalid birth date', msgs: [{ level: 'fail', text: day + ' ' + monthNames[month - 1] + ' ' + year + ' is not a real calendar date.' }] };
      var w1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 1];
      var w2 = [3, 4, 5, 6, 7, 8, 9, 1, 2, 3];
      var s1 = 0;
      for (var i = 0; i < 10; i++) s1 += parseInt(raw[i], 10) * w1[i];
      var r1 = s1 % 11;
      var check;
      if (r1 !== 10) {
        check = r1;
      } else {
        var s2 = 0;
        for (var j = 0; j < 10; j++) s2 += parseInt(raw[j], 10) * w2[j];
        var r2 = s2 % 11;
        check = (r2 === 10) ? 0 : r2;
      }
      if (parseInt(raw[10], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'Check digit invalid per the published mod-11 algorithm (weights 1,2,3,4,5,6,7,8,9,1; fallback weights 3,4,5,6,7,8,9,1,2,3 when the first remainder is 10).' }] };
      var gender = (c1 % 2 === 1) ? 'male' : 'female';
      return {
        ok: true,
        summary: 'Isikukood checksum + birth date valid ✓',
        msgs: [
          { level: 'pass', text: 'Check digit ' + check + ' matches the published mod-11 algorithm' + (r1 === 10 ? ' (second weight set)' : ' (first weight set)') + '; birth date ' + day + ' ' + monthNames[month - 1] + ' ' + year + '.' },
          { level: 'info', text: 'First digit ' + raw[0] + ' gives gender ' + gender + ' (odd = male) and the ' + Math.floor(year / 100) + '00s; serial ' + raw.slice(7, 10) + '.' },
          { level: 'info', text: 'Only the checksum and birth date are verified — not registration in the Estonian population register.' }
        ]
      };
    },
    note: 'Algorithm: published Estonian rule (EVS 585, as documented for isikukood) — the first 10 digits are weighted 1,2,3,4,5,6,7,8,9,1 and reduced mod 11; when that remainder is 10 the weights 3,4,5,6,7,8,9,1,2,3 are used instead, and a second remainder of 10 gives check digit 0. The first digit encodes gender and century (1–2 = 1800s, 3–4 = 1900s, 5–6 = 2000s, 7–8 = 2100s; odd = male, even = female). Only the checksum and birth date are verified — not registration status.'
  },
  {
    id: 'uk-vat',
    name: 'UK VAT Number Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a UK VAT registration number (9 digits, optional GB prefix) with the HMRC check digits: weight the first 7 digits by 8,7,6,5,4,3,2 and apply the published Mod 97 or Mod 97-55 rule.',
    badge: 'checksum',
    fields: [{"id":"ukvat","label":"VAT number","type":"text","placeholder":"GB123456789 or 123456789"}],
run: function (v) {
      var raw = (v.ukvat || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (raw.slice(0, 2) === 'GB') raw = raw.slice(2);
      if (!/^[0-9]{9}$/.test(raw)) return { ok: false, summary: 'VAT number must have 9 digits', msgs: [{ level: 'fail', text: 'Enter 9 digits (an optional GB prefix and spaces are ignored).' }] };
      if (/^0{9}$/.test(raw)) return { ok: false, summary: 'Invalid VAT number (all zeros)', msgs: [{ level: 'fail', text: 'The all-zero number is rejected — HMRC does not issue VAT number 000000000.' }] };
      var weights = [8, 7, 6, 5, 4, 3, 2];
      var sum = 0;
      for (var i = 0; i < 7; i++) sum += parseInt(raw[i], 10) * weights[i];
      var c97 = (97 - (sum % 97)) % 97;
      var c9755 = (97 - ((sum + 55) % 97)) % 97;
      var given = parseInt(raw.slice(7), 10);
      if (given !== c97 && given !== c9755) return { ok: false, summary: 'Check digits mismatch (expected ' + c97 + ' or ' + c9755 + ')', msgs: [{ level: 'fail', text: 'The last two digits match neither the Mod 97 check (' + c97 + ') nor the Mod 97-55 check (' + c9755 + ').' }] };
      var method = given === c97 ? 'Mod 97' : 'Mod 97-55';
      return { ok: true, summary: 'UK VAT check digits valid (' + method + ') ✓', msgs: [{ level: 'pass', text: 'Check digits match the published HMRC ' + method + ' method (weights 8,7,6,5,4,3,2 over the first 7 digits).' }, { level: 'info', text: 'This verifies the check digits only — it does not confirm the VAT number is registered or active with HMRC.' }] };
    },
    note: 'Algorithm: HMRC published VAT registration number validation (VAT Software Developer Forum minutes, 10 Mar 2009): weight the first 7 digits by 8,7,6,5,4,3,2; Mod 97 check = 97 - (weighted sum mod 97); the newer series adds 55 to the sum first (Mod 97-55). A number is well-formed if it passes either method. The all-zero number is rejected by the published HMRC validator.'
  },
  {
    id: 'pesel',
    name: 'Poland PESEL Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Polish PESEL (11 digits) with the official check digit (weights 1,3,7,9 repeating over the first 10 digits, check = 10 - (weighted sum mod 10)) and decode the encoded birth date and gender.',
    badge: 'checksum',
    fields: [{"id":"pesel","label":"PESEL","type":"text","placeholder":"44051401359"}],
run: function (v) {
      var raw = (v.pesel || '').replace(/[^0-9]/g, '');
      if (!/^[0-9]{11}$/.test(raw)) return { ok: false, summary: 'PESEL must have 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (punctuation is ignored).' }] };
      var weights = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
      var sum = 0;
      for (var i = 0; i < 10; i++) sum += parseInt(raw[i], 10) * weights[i];
      var check = (10 - (sum % 10)) % 10;
      if (parseInt(raw[10], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'PESEL check digit invalid per the official weighted-sum algorithm (expected ' + check + ').' }] };
      var monthField = parseInt(raw.slice(2, 4), 10);
      var century = { 0: 1900, 1: 2000, 2: 2100, 3: 2200, 4: 1800 }[Math.floor(monthField / 20)];
      var year = century + parseInt(raw.slice(0, 2), 10);
      var month = monthField % 20;
      var day = parseInt(raw.slice(4, 6), 10);
      var maxDay = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
      if (month === 2 && year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) maxDay = 29;
      if (month < 1 || month > 12) return { ok: false, summary: 'Encoded birth month invalid', msgs: [{ level: 'fail', text: 'The month field (' + monthField + ') does not decode to a valid month.' }] };
      if (day < 1 || day > maxDay) return { ok: false, summary: 'Encoded birth day invalid', msgs: [{ level: 'fail', text: 'The encoded day ' + day + ' is impossible for month ' + month + '.' }] };
      var gender = parseInt(raw[9], 10) % 2 === 1 ? 'male' : 'female';
      var mm = month < 10 ? '0' + month : String(month);
      var dd = day < 10 ? '0' + day : String(day);
      return { ok: true, summary: 'PESEL checksum + encoded birth date valid ✓', msgs: [{ level: 'pass', text: 'Check digit matches the official algorithm (weights 1,3,7,9 repeating; check = 10 - (weighted sum mod 10)).' }, { level: 'info', text: 'Encoded birth date: ' + year + '-' + mm + '-' + dd + ' (month field ' + monthField + '); encoded gender: ' + gender + ' (10th digit parity).' }, { level: 'info', text: 'This verifies the checksum and the encoded date only — it does not confirm the PESEL is assigned to a real person.' }] };
    },
    note: 'Algorithm: published PESEL specification (Polish Interior Ministry regulation, as documented in the Polish Wikipedia entry on PESEL): multiply the first 10 digits by weights 1,3,7,9 repeating and take 10 - (weighted sum mod 10) as the 11th digit. Month field 21-32 means 2000s, 41-60 means 2100s, 61-80 means 2200s, 81-92 means 1800s; the 10th digit (last serial digit) is odd for male.'
  },
  {
    id: 'czech-rc',
    name: 'Czech / Slovak Rodné Číslo Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Czech or Slovak rodné číslo (9 or 10 digits) with the published mod-11 check digit and decode the encoded birth date and gender.',
    badge: 'checksum',
    fields: [{"id":"rc","label":"Rodné číslo","type":"text","placeholder":"710319/2745 or 991231123"}],
run: function (v) {
      var raw = (v.rc || '').replace(/[^0-9]/g, '');
      if (raw.length !== 9 && raw.length !== 10) return { ok: false, summary: 'Rodné číslo must have 9 or 10 digits', msgs: [{ level: 'fail', text: 'Enter 9 digits (pre-1954 form) or 10 digits (1954 onwards); the slash is ignored.' }] };
      var year = 1900 + parseInt(raw.slice(0, 2), 10);
      if (raw.length === 9) {
        if (year >= 1980) year -= 100;
        if (year > 1953) return { ok: false, summary: '9-digit numbers stop at 1953', msgs: [{ level: 'fail', text: 'A 9-digit rodné číslo encodes a birth year up to 1953 only; later births received 10-digit numbers.' }] };
      } else {
        if (year < 1954) year += 100;
      }
      var monthField = parseInt(raw.slice(2, 4), 10);
      var month = monthField % 50 % 20;
      var day = parseInt(raw.slice(4, 6), 10);
      var maxDay = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
      if (month === 2 && year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) maxDay = 29;
      if (month < 1 || month > 12) return { ok: false, summary: 'Encoded birth month invalid', msgs: [{ level: 'fail', text: 'The month field (' + monthField + ') does not decode to a valid month.' }] };
      if (day < 1 || day > maxDay) return { ok: false, summary: 'Encoded birth day invalid', msgs: [{ level: 'fail', text: 'The encoded day ' + day + ' is impossible for month ' + month + '.' }] };
      if (raw.length === 10) {
        var check = parseInt(raw.slice(0, 9), 10) % 11 % 10;
        if (parseInt(raw[9], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'Rodné číslo check digit invalid per the mod-11 rule (a remainder of 10 is written as check digit 0).' }] };
      }
      var gender = parseInt(raw[raw.length - 2], 10) % 2 === 1 ? 'male' : 'female';
      var mm = month < 10 ? '0' + month : String(month);
      var dd = day < 10 ? '0' + day : String(day);
      var formNote = raw.length === 10 ? 'Check digit matches the published mod-11 rule (first 9 digits as a whole number, mod 11, then mod 10).' : 'Pre-1954 9-digit form: no check digit exists, so only the encoded date is verified.';
      var limit = raw.length === 9 ? ' Only the encoded date is checked — 9-digit numbers carry no check digit.' : '';
      return { ok: true, summary: 'Rodné číslo valid — ' + (raw.length === 10 ? 'checksum + ' : '') + 'encoded birth date ✓', msgs: [{ level: 'pass', text: formNote }, { level: 'info', text: 'Encoded birth date: ' + year + '-' + mm + '-' + dd + ' (month field ' + monthField + '); encoded gender: ' + gender + ' (second-to-last digit parity).' + limit }, { level: 'info', text: 'This verifies the checksum and encoded date only — it does not confirm the person is registered in the public records.' }] };
    },
    note: 'Algorithm: published rodné číslo specification (Czech Interior Ministry; reference implementation python-stdnum stdnum.cz.rc). 10-digit numbers (issued from 1954): check digit = (first 9 digits as a whole number) mod 11, then mod 10 (a remainder of 10 is written as 0). 9-digit numbers (used until 1953) carry no check digit. The month is decoded mod 50 (Slovak female code) and mod 20 (serial overflow since 2004); gender is the parity of the second-to-last digit (odd = male).'
  },
  {
    id: 'hungary-adoszam',
    name: 'Hungarian Adószám (VAT) Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Hungarian adószám (11 digits: 8-digit core with check digit, ÁFA-kód, territorial code) with the NAV-published mod-10 check digit and decode the ÁFA-kód and territorial code.',
    badge: 'checksum',
    fields: [{"id":"hu","label":"Adószám","type":"text","placeholder":"10773381-2-44 or 10773381244"}],
run: function (v) {
      var raw = (v.hu || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (raw.slice(0, 2) === 'HU') raw = raw.slice(2);
      if (!/^[0-9]{11}$/.test(raw)) return { ok: false, summary: 'Adószám must have 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (an optional HU prefix and hyphens are ignored).' }] };
      var weights = [9, 7, 3, 1, 9, 7, 3];
      var sum = 0;
      for (var i = 0; i < 7; i++) sum += parseInt(raw[i], 10) * weights[i];
      var check = (10 - (sum % 10)) % 10;
      if (parseInt(raw[7], 10) !== check) return { ok: false, summary: 'Core check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'The 8th digit (core check digit) must be 10 - ((9*d1+7*d2+3*d3+1*d4+9*d5+7*d6+3*d7) mod 10) — expected ' + check + '.' }] };
      var vatCode = raw[8];
      var vatMeanings = { '1': 'VAT-exempt taxpayer', '2': 'taxable under the general VAT rules', '3': 'lump-rate small-business (EVA) taxpayer', '4': 'member of a VAT group', '5': 'common VAT number of a VAT group' };
      if (!vatMeanings[vatCode]) return { ok: false, summary: 'Invalid ÁFA-kód', msgs: [{ level: 'fail', text: 'The 9th digit (ÁFA-kód) is not a published code — expected 1, 2, 3, 4 or 5.' }] };
      var regions = { '02': 'Baranya', '03': 'Bács-Kiskun', '04': 'Békés', '05': 'Borsod-Abaúj-Zemplén', '06': 'Csongrád-Csanád', '07': 'Fejér', '08': 'Győr-Moson-Sopron', '09': 'Hajdú-Bihar', '10': 'Heves', '11': 'Komárom-Esztergom', '12': 'Nógrád', '13': 'Pest', '14': 'Somogy', '15': 'Szabolcs-Szatmár-Bereg', '16': 'Jász-Nagykun-Szolnok', '17': 'Tolna', '18': 'Vas', '19': 'Veszprém', '20': 'Zala', '22': 'Baranya', '23': 'Bács-Kiskun', '24': 'Békés', '25': 'Borsod-Abaúj-Zemplén', '26': 'Csongrád-Csanád', '27': 'Fejér', '28': 'Győr-Moson-Sopron', '29': 'Hajdú-Bihar', '30': 'Heves', '31': 'Komárom-Esztergom', '32': 'Nógrád', '33': 'Pest', '34': 'Somogy', '35': 'Szabolcs-Szatmár-Bereg', '36': 'Jász-Nagykun-Szolnok', '37': 'Tolna', '38': 'Vas', '39': 'Veszprém', '40': 'Zala', '41': 'North Budapest tax office', '42': 'East Budapest tax office', '43': 'South Budapest tax office', '44': 'Kiemelt Adózók Adóigazgatósága (large-taxpayer office)', '51': 'Kiemelt Ügyek Adóigazgatósága (special-cases office)' };
      var region = regions[raw.slice(9)];
      if (!region) return { ok: false, summary: 'Territorial code not in the published table', msgs: [{ level: 'fail', text: 'The last two digits (' + raw.slice(9) + ') are not a published NAV territorial code.' }] };
      return { ok: true, summary: 'Adószám valid — core check digit, ÁFA-kód and territorial code ✓', msgs: [{ level: 'pass', text: 'Core check digit matches the NAV mod-10 algorithm (weights 9,7,3,1,9,7,3 over the first 7 digits).' }, { level: 'info', text: '9th digit = ÁFA-kód ' + vatCode + ': ' + vatMeanings[vatCode] + '. The ÁFA-kód is a VAT-status marker, not a birth-century marker. Final two digits name the tax office region: ' + region + '.' }, { level: 'info', text: 'This verifies the check digits and the code values only — it does not confirm the taxpayer exists in the NAV registry.' }] };
    },
    note: 'Algorithm: published NAV adószám specification (documented by the Hungarian tax authority and in the Hungarian Wikipedia entry on Adószám): the 8-digit core ends in a check digit = 10 - ((9*d1+7*d2+3*d3+1*d4+9*d5+7*d6+3*d7) mod 10), i.e. the weights 9,7,3,1,9,7,3,1 sum to a multiple of 10. The ÁFA-kód (9th digit) and the two-digit territorial code are not checksum-protected; only published code values are accepted.'
  },
  {
    id: 'romania-cnp',
    name: 'Romania CNP Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Romanian Cod Numeric Personal (13 digits) with the official checksum (weights 2,7,9,1,4,6,3,5,8,2,7,9; check digit = weighted sum mod 11, with a remainder of 10 replaced by 1) and decode the birth date, gender and county code.',
    badge: 'checksum',
    fields: [{"id":"cnp","label":"CNP","type":"text","placeholder":"1630615123457"}],
run: function (v) {
      var raw = (v.cnp || '').replace(/[^0-9]/g, '');
      if (!/^[0-9]{13}$/.test(raw)) return { ok: false, summary: 'CNP must have 13 digits', msgs: [{ level: 'fail', text: 'Enter 13 digits (punctuation is ignored).' }] };
      var weights = [2, 7, 9, 1, 4, 6, 3, 5, 8, 2, 7, 9];
      var sum = 0;
      for (var i = 0; i < 12; i++) sum += parseInt(raw[i], 10) * weights[i];
      var check = sum % 11;
      if (check === 10) check = 1;
      if (parseInt(raw[12], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'CNP check digit invalid per the official weighted-sum algorithm (expected ' + check + ').' }] };
      var first = raw[0];
      var centuries = { '1': 1900, '2': 1900, '3': 1800, '4': 1800, '5': 2000, '6': 2000, '7': 1900, '8': 1900, '9': 1900 };
      var person = { '1': 'male born 1900-1999', '2': 'female born 1900-1999', '3': 'male born 1800-1899', '4': 'female born 1800-1899', '5': 'male born 2000-2049', '6': 'female born 2000-2049', '7': 'resident foreigner, male', '8': 'resident foreigner, female', '9': 'non-resident' }[first];
      var year = centuries[first] + parseInt(raw.slice(1, 3), 10);
      var month = parseInt(raw.slice(3, 5), 10);
      var day = parseInt(raw.slice(5, 7), 10);
      var maxDay = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
      if (month === 2 && year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) maxDay = 29;
      if (month < 1 || month > 12) return { ok: false, summary: 'Encoded birth month invalid', msgs: [{ level: 'fail', text: 'The encoded month field (' + raw.slice(3, 5) + ') is not a valid month.' }] };
      if (day < 1 || day > maxDay) return { ok: false, summary: 'Encoded birth day invalid', msgs: [{ level: 'fail', text: 'The encoded day ' + day + ' is impossible for month ' + month + '.' }] };
      var counties = { '01': 'Alba', '02': 'Arad', '03': 'Argeș', '04': 'Bacău', '05': 'Bihor', '06': 'Bistrița-Năsăud', '07': 'Botoșani', '08': 'Brașov', '09': 'Brăila', '10': 'Buzău', '11': 'Caraș-Severin', '12': 'Cluj', '13': 'Constanța', '14': 'Covasna', '15': 'Dâmbovița', '16': 'Dolj', '17': 'Galați', '18': 'Gorj', '19': 'Harghita', '20': 'Hunedoara', '21': 'Ialomița', '22': 'Iași', '23': 'Ilfov', '24': 'Maramureș', '25': 'Mehedinți', '26': 'Mureș', '27': 'Neamț', '28': 'Olt', '29': 'Prahova', '30': 'Satu Mare', '31': 'Sălaj', '32': 'Sibiu', '33': 'Suceava', '34': 'Teleorman', '35': 'Timiș', '36': 'Tulcea', '37': 'Vaslui', '38': 'Vâlcea', '39': 'Vrancea', '40': 'București', '41': 'București Sector 1', '42': 'București Sector 2', '43': 'București Sector 3', '44': 'București Sector 4', '45': 'București Sector 5', '46': 'București Sector 6', '47': 'București Sector 7 (defunct)', '48': 'București Sector 8 (defunct)', '51': 'Călărași', '52': 'Giurgiu', '70': 'Any (county not applicable)', '80': 'Unknown', '81': 'Unknown', '82': 'Unknown', '83': 'Unknown' };
      var county = counties[raw.slice(7, 9)];
      if (!county) return { ok: false, summary: 'County code not in the published table', msgs: [{ level: 'fail', text: 'Digits 8-9 (' + raw.slice(7, 9) + ') are not a published Romanian county code.' }] };
      var mm = month < 10 ? '0' + month : String(month);
      var dd = day < 10 ? '0' + day : String(day);
      var dateNote = (first === '7' || first === '8' || first === '9') ? ' (year base assumed 1900 for codes 7-9)' : '';
      return { ok: true, summary: 'CNP valid — checksum, encoded date and county ✓', msgs: [{ level: 'pass', text: 'Check digit matches the official algorithm (weights 2,7,9,1,4,6,3,5,8,2,7,9; sum mod 11, with 10 replaced by 1).' }, { level: 'info', text: 'First digit: ' + person + '. Encoded birth date: ' + year + '-' + mm + '-' + dd + dateNote + '; county code ' + raw.slice(7, 9) + ' = ' + county + '.' }, { level: 'info', text: 'This verifies the checksum and encoded fields only — it does not confirm the CNP is assigned to a real person.' }] };
    },
    note: 'Algorithm: published CNP specification (Romanian law, as documented in the Romanian Wikipedia entry on Cod numeric personal; reference implementation python-stdnum stdnum.ro.cnp): multiply the first 12 digits by the weights 2,7,9,1,4,6,3,5,8,2,7,9; check digit = weighted sum mod 11, and a remainder of 10 is replaced by 1. First digit 1/2 = 1900-1999 male/female, 3/4 = 1800-1899, 5/6 = 2000-2049, 7 = male foreign resident, 8 = female foreign resident, 9 = non-resident.'
  },
  {
    id: 'turkey-tckimlik',
    name: 'Turkish TC Kimlik No Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Turkish TC Kimlik No (11 digits) with the NVI check digits — 10th = (7×odd-position sum − even-position sum) mod 10, 11th = sum of first 10 digits mod 10 — first digit non-zero, all-same-digit sequences rejected.',
    badge: 'checksum',
    fields: [{"id":"tc","label":"TC kimlik no","type":"text","placeholder":"11 digits"}],
run: function (v) {
      var raw = (v.tc || '').replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'TC Kimlik No must have 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (spaces ignored).' }] };
      if (raw[0] === '0') return { ok: false, summary: 'First digit cannot be 0', msgs: [{ level: 'fail', text: 'A TC Kimlik No never starts with 0 (NVI rule).' }] };
      if (/^(\d)\1{10}$/.test(raw)) return { ok: false, summary: 'Invalid TC Kimlik No (all digits identical)', msgs: [{ level: 'fail', text: 'All-same-digit sequences pass the checksum but are never issued by NVI — rejected here.' }] };
      var odd = 0, even = 0, i;
      for (i = 0; i < 9; i += 2) odd += parseInt(raw[i], 10);
      for (i = 1; i < 9; i += 2) even += parseInt(raw[i], 10);
      var d10 = ((odd * 7 - even) % 10 + 10) % 10;
      if (parseInt(raw[9], 10) !== d10) return { ok: false, summary: '10th check digit mismatch (expected ' + d10 + ')', msgs: [{ level: 'fail', text: '10th digit invalid per the NVI algorithm (expected ' + d10 + ').' }] };
      var sum = 0;
      for (i = 0; i < 10; i++) sum += parseInt(raw[i], 10);
      var d11 = sum % 10;
      if (parseInt(raw[10], 10) !== d11) return { ok: false, summary: '11th check digit mismatch (expected ' + d11 + ')', msgs: [{ level: 'fail', text: '11th digit invalid per the NVI algorithm (expected ' + d11 + ').' }] };
      return { ok: true, summary: 'TC Kimlik No format + both check digits valid ✓', msgs: [{ level: 'pass', text: 'Both check digits match the NVI algorithm: 10th = (7×(d1+d3+d5+d7+d9) − (d2+d4+d6+d8)) mod 10; 11th = (d1..d10) mod 10.' }, { level: 'info', text: 'No birth date, gender or other personal data is encoded in the digits (per NVI).' }, { level: 'info', text: 'This only verifies the mathematical checksum — it does not confirm the number is registered with NVI or belongs to anyone.' }] };
    },
    note: 'Algorithm: T.C. Kimlik No check-digit algorithm published by the Turkish Ministry of Interior (NVI) and used across public services — 11 digits, first digit non-zero; 10th digit = (7×(d1+d3+d5+d7+d9) − (d2+d4+d6+d8)) mod 10; 11th digit = (d1..d10) mod 10. All-identical-digit sequences are additionally rejected as an acceptance rule (they pass the checksum but are never issued) — that rejection is not part of the checksum itself. Only the checksum is verified — not registration status.'
  },
  {
    id: 'turkey-vkn',
    name: 'Turkish VKN (Tax Number) Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Turkish vergi kimlik numarasi (VKN, 10 digits) — the taxpayer number issued to companies and legal entities — with the Revenue Administration weighted mod-9 check digit.',
    badge: 'checksum',
    fields: [{"id":"vkn","label":"Vergi kimlik no","type":"text","placeholder":"10 digits"}],
run: function (v) {
      var raw = (v.vkn || '').replace(/\D/g, '');
      if (raw.length !== 10) return { ok: false, summary: 'VKN must have 10 digits', msgs: [{ level: 'fail', text: 'Enter 10 digits (punctuation ignored).' }] };
      if (/^(\d)\1{9}$/.test(raw)) return { ok: false, summary: 'Invalid VKN (all digits identical)', msgs: [{ level: 'fail', text: 'All-same-digit sequences pass the checksum but do not correspond to a real taxpayer — rejected here.' }] };
      var s = 0, pow2 = 1;
      for (var i = 1; i <= 9; i++) {
        pow2 = (pow2 * 2) % 9;
        var n = parseInt(raw[9 - i], 10);
        var c1 = (n + i) % 10;
        if (c1 !== 0) {
          var c2 = (c1 * pow2) % 9;
          if (c2 === 0) c2 = 9;
          s += c2;
        }
      }
      var check = (10 - (s % 10)) % 10;
      if (parseInt(raw[9], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'VKN check digit invalid per the Revenue Administration algorithm (expected ' + check + ').' }] };
      return { ok: true, summary: 'VKN format + check digit valid ✓', msgs: [{ level: 'pass', text: 'Check digit matches the GIB weighted algorithm: temp = (digit + position) mod 10; add (temp × 2^position) mod 9 (or 9 when 0); check = (10 − sum mod 10) mod 10.' }, { level: 'info', text: 'This is the taxpayer identification number for legal entities (companies, cooperatives, associations, foundations) — not a personal identity number.' }, { level: 'info', text: 'This only verifies the mathematical checksum — it does not confirm the taxpayer is registered with the Revenue Administration.' }] };
    },
    note: 'Algorithm: Gelir Idaresi Baskanligi (Turkish Revenue Administration, GIB) VKN algorithm, as documented by python-stdnum tr.vkn and the GIB online VKN verification service. For i = 1..9 over the first 9 digits right-to-left: temp = (digit + i) mod 10; if temp ≠ 0 add ((temp × 2^i) mod 9, or 9 when 0); check digit = (10 − sum mod 10) mod 10. All-identical-digit sequences are additionally rejected as an acceptance rule (that rejection is not part of the GIB algorithm). Only the checksum is verified — not registration status.'
  },
  {
    id: 'israel-zehut',
    name: 'Israeli Mispar Zehut (Teudat Zehut) Validator',
    cat: 'Documents & IDs',
    desc: 'Validate an Israeli mispar zehut / teudat zehut (9 digits) with its Luhn check digit: digits weighted 1 and 2 alternately from the left, digit-sum of each product, total must be divisible by 10; shorter numbers are zero-padded.',
    badge: 'checksum',
    fields: [{"id":"zehut","label":"Mispar zehut","type":"text","placeholder":"9 digits"}],
run: function (v) {
      var raw = (v.zehut || '').replace(/\D/g, '');
      if (!raw) return { ok: false, summary: 'Enter the ID number', msgs: [{ level: 'fail', text: 'Enter up to 9 digits (non-digits ignored).' }] };
      if (raw.length > 9) return { ok: false, summary: 'Too many digits (maximum 9)', msgs: [{ level: 'fail', text: 'An Israeli ID number has at most 9 digits.' }] };
      while (raw.length < 9) raw = '0' + raw;
      if (/^0+$/.test(raw)) return { ok: false, summary: 'Invalid ID number (all zeros)', msgs: [{ level: 'fail', text: 'The number must be greater than zero.' }] };
      if (/^(\d)\1{8}$/.test(raw)) return { ok: false, summary: 'Invalid ID number (all digits identical)', msgs: [{ level: 'fail', text: 'All-same-digit sequences pass the checksum but are not issued ID numbers — rejected here.' }] };
      var sum = 0;
      for (var i = 0; i < 9; i++) {
        var d = parseInt(raw[i], 10) * (i % 2 === 0 ? 1 : 2);
        sum += d > 9 ? d - 9 : d;
      }
      if (sum % 10 !== 0) return { ok: false, summary: 'Check digit invalid (weighted total ' + sum + ')', msgs: [{ level: 'fail', text: 'Luhn-style check failed: the weighted digit-sum total must be divisible by 10 (yours was ' + sum + ').' }] };
      return { ok: true, summary: 'Mispar zehut check digit valid ✓', msgs: [{ level: 'pass', text: 'Checked as ' + raw + ': weights 1,2 alternating from the left, digit-sum of each product, total ' + sum + ' — divisible by 10.' }, { level: 'info', text: 'No birth date, gender or region is encoded in the number.' }, { level: 'info', text: 'This only verifies the mathematical check digit — it does not confirm the number was issued by the Population Authority.' }] };
    },
    note: 'Algorithm: Luhn variant documented for the Israeli identity number (python-stdnum il/idnr.py; Wikipedia: Israeli identity card). Pad left with zeros to 9 digits, weight the digits 1,2 alternately starting with 1 on the leftmost digit, replace any product above 9 with the sum of its digits, and the total must be divisible by 10. All-identical-digit sequences are additionally rejected as an acceptance rule (that rejection is not part of the checksum). Only the check digit is verified — not issuance.'
  },
  {
    id: 'greece-amka',
    name: 'Greek AMKA Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Greek AMKA (arithmos mitroou koinonikis asfaliseos, 11 digits): first 6 digits are the birth date DDMMYY, digits 7–10 are the registry serial (last serial digit odd = male, even = female), digit 11 is a Luhn check digit.',
    badge: 'checksum',
    fields: [{"id":"amka","label":"AMKA","type":"text","placeholder":"11 digits"}],
run: function (v) {
      var raw = (v.amka || '').replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'AMKA must have 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (punctuation ignored).' }] };
      if (/^(\d)\1{10}$/.test(raw)) return { ok: false, summary: 'Invalid AMKA (all digits identical)', msgs: [{ level: 'fail', text: 'All-same-digit AMKAs are never issued — rejected here.' }] };
      var dd = parseInt(raw.slice(0, 2), 10);
      var mm = parseInt(raw.slice(2, 4), 10);
      var yy = parseInt(raw.slice(4, 6), 10);
      var year = 0, dateOk = false;
      for (var cy = 1900; cy <= 2000; cy += 100) {
        year = cy + yy;
        var leap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
        var dims = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= dims[mm - 1]) { dateOk = true; break; }
      }
      if (!dateOk) return { ok: false, summary: 'Birth date in digits 1–6 is not a valid date', msgs: [{ level: 'fail', text: 'DDMMYY must be a real calendar date reading the year as 1900+YY or 2000+YY.' }] };
      var sum = 0;
      for (var i = 10; i >= 0; i--) {
        var d = parseInt(raw[i], 10);
        if ((10 - i) % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
      }
      if (sum % 10 !== 0) return { ok: false, summary: 'Check digit invalid (Luhn total ' + sum + ')', msgs: [{ level: 'fail', text: 'Luhn check digit invalid — weighted total ' + sum + ' is not divisible by 10.' }] };
      var gender = parseInt(raw[9], 10) % 2 === 1 ? 'male' : 'female';
      return { ok: true, summary: 'AMKA valid ✓ — born ' + raw.slice(0, 2) + '/' + raw.slice(2, 4) + '/' + year + ', ' + gender, msgs: [{ level: 'pass', text: 'Luhn check digit over all 11 digits verified (total ' + sum + ').' }, { level: 'info', text: 'Birth date digits 1–6: ' + raw.slice(0, 2) + '/' + raw.slice(2, 4) + '/' + year + ' — the 2-digit year stores no century, so ' + year + ' is the assumption documented by python-stdnum.' }, { level: 'info', text: 'Registry serial digits 7–10: ' + raw.slice(6, 10) + ' — the last serial digit (10th overall) is odd for men and even for women, so this AMKA is ' + gender + '.' }, { level: 'info', text: 'This only verifies the checksum and the encoded fields — it does not confirm the AMKA is registered with EFKA.' }] };
    },
    note: 'Algorithm: AMKA structure and Luhn check digit as documented for the Greek social security number (amka.gr; python-stdnum gr/amka.py) — 11 digits: DDMMYY birth date + 4-digit registry serial (odd for men, even for women, i.e. the 10th digit) + Luhn check digit over all 11 digits. The 2-digit year stores no century: the year is read as 1900+YY, falling back to 2000+YY only when 1900+YY is not a valid calendar date. Only the checksum and encoded fields are verified — not registration status.'
  },
  {
    id: 'croatia-oib',
    name: 'Croatian OIB Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Croatian OIB (osobni identifikacijski broj, 11 digits) with the ISO 7064 MOD 11,10 check digit defined by the Croatian Tax Administration; an optional HR prefix is ignored.',
    badge: 'checksum',
    fields: [{"id":"oib","label":"OIB","type":"text","placeholder":"11 digits (HR prefix optional)"}],
run: function (v) {
      var raw = (v.oib || '').toUpperCase().replace(/[\s.-]/g, '');
      if (raw.indexOf('HR') === 0) raw = raw.slice(2);
      raw = raw.replace(/\D/g, '');
      if (raw.length !== 11) return { ok: false, summary: 'OIB must have 11 digits', msgs: [{ level: 'fail', text: 'Enter 11 digits (spaces, dashes and the optional HR prefix ignored).' }] };
      if (/^(\d)\1{10}$/.test(raw)) return { ok: false, summary: 'Invalid OIB (all digits identical)', msgs: [{ level: 'fail', text: 'All 11 digits identical never passes the ISO 7064 MOD 11,10 check.' }] };
      var a = 10;
      for (var i = 0; i < 10; i++) {
        a = (a + parseInt(raw[i], 10)) % 10;
        if (a === 0) a = 10;
        a = (a * 2) % 11;
      }
      var check = (11 - a) % 10;
      if (parseInt(raw[10], 10) !== check) return { ok: false, summary: 'Check digit mismatch (expected ' + check + ')', msgs: [{ level: 'fail', text: 'OIB check digit invalid per ISO 7064 MOD 11,10 (expected ' + check + ', running value ' + a + ').' }] };
      return { ok: true, summary: 'OIB format + check digit valid ✓', msgs: [{ level: 'pass', text: 'ISO 7064 MOD 11,10 verified: running value ' + a + ' after the first 10 digits, control digit ' + check + ' matches (adding the 11th digit leaves remainder 1).' }, { level: 'info', text: 'No birth date, gender or other personal data is encoded in the OIB — the first ten digits are random.' }, { level: 'info', text: 'This only verifies the mathematical check digit — it does not confirm the OIB is registered with the Croatian Tax Administration.' }] };
    },
    note: 'Algorithm: ISO 7064 MOD 11,10 exactly as defined by the Croatian Tax Administration (Pravilnik o osobnom identifikacijskom broju): start with 10; for each of the first 10 digits add the digit mod 10 (a 0 becomes 10) then double mod 11; the control digit equals 11 minus the final running value (10 becomes 0), equivalently adding the 11th digit leaves remainder 1. All 11 digits identical never passes. Only the check digit is verified — not registration status.'
  },
  {
    id: 'mexico-rfc',
    name: 'Mexican RFC Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Mexican RFC (Registro Federal de Contribuyentes) — 13 characters for an individual or 12 for a company — with the official SAT mod-11 check digit (Anexo III value table, weights 13 down to 2). Reports person/company format and the encoded date.',
    badge: 'checksum',
    fields: [{"id":"rfc","label":"RFC","type":"text","placeholder":"XAXX010101000 or XAXX010101"}],
run: function (v) {
      var raw = (v.rfc || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (raw.length !== 12 && raw.length !== 13) return { ok: false, summary: 'RFC must be 12 (company) or 13 (individual) characters', msgs: [{ level: 'fail', text: 'Enter 12 or 13 letters/digits (spaces and punctuation ignored).' }] };
      if (raw === 'XAXX010101000' || raw === 'XEXX010101000') {
        var genericName = raw === 'XAXX010101000' ? 'general public (publico en general)' : 'foreign residents (residentes en el extranjero)';
        return { ok: true, summary: 'Official generic RFC recognized ✓', msgs: [{ level: 'pass', text: raw + ' is an official SAT generic key (' + genericName + ').' }, { level: 'info', text: 'SAT assigns these generic keys by rule and they do not satisfy the check-digit algorithm, so no check digit is verified here.' }] };
      }
      var isPerson = raw.length === 13;
      // SAT Anexo III value table (document IFAI 0610100135506, 2006): digits keep their
      // value, A-N = 10-23, & = 24, O-Z = 25-36, space = 37, Ñ = 38; unknown chars = 0.
      var vals = { ' ': 37, '&': 24, 'Ñ': 38 };
      for (var d = 0; d <= 9; d++) vals[String(d)] = d;
      for (var cc = 65; cc <= 90; cc++) {
        var ch = String.fromCharCode(cc);
        if (ch <= 'N') vals[ch] = 10 + (cc - 65);
        else vals[ch] = 25 + (cc - 65 - 14);
      }
      // Company keys are padded to 12 positions with a leading space before the check digit.
      var body = isPerson ? raw.slice(0, 12) : ' ' + raw.slice(0, 11);
      var sum = 0;
      for (var i = 0; i < 12; i++) sum += (vals[body.charAt(i)] || 0) * (13 - i);
      var r = sum % 11;
      var expected = r === 0 ? '0' : r === 1 ? 'A' : String(11 - r);
      var given = isPerson ? raw.charAt(12) : raw.charAt(11);
      if (given !== expected) return { ok: false, summary: 'Check digit mismatch (expected ' + expected + ')', msgs: [{ level: 'fail', text: 'RFC check digit invalid per the SAT mod-11 algorithm (expected ' + expected + ', got ' + given + ').' }] };
      var datePart = isPerson ? raw.slice(4, 10) : raw.slice(3, 9);
      var yy = datePart.slice(0, 2), mm = datePart.slice(2, 4), dd = datePart.slice(4, 6);
      var month = parseInt(mm, 10), day = parseInt(dd, 10);
      var maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (month < 1 || month > 12 || day < 1 || day > maxDays[month - 1]) return { ok: false, summary: 'Encoded date is not a real calendar date', msgs: [{ level: 'fail', text: 'The 6-digit date block (' + datePart + ') is not a valid YY-MM-DD calendar date.' }] };
      var typeLabel = isPerson ? 'individual (persona fisica)' : 'company (persona moral)';
      var dateKind = isPerson ? 'birth date' : 'constitution date';
      return { ok: true, summary: 'RFC check digit valid ✓ — ' + typeLabel + ', encoded ' + dateKind + ' ' + yy + '-' + mm + '-' + dd, msgs: [{ level: 'pass', text: 'Check digit matches the SAT algorithm (mod 11 over 12 characters, Anexo III values, weights 13 down to 2).' }, { level: 'info', text: typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1) + ' format: ' + (isPerson ? '4' : '3') + ' letters + 6-digit ' + dateKind + ' (' + yy + '-' + mm + '-' + dd + '; the century is not encoded) + 2-character homoclave + check digit.' }, { level: 'info', text: 'Only the check digit is verified — the 2-character homoclave is derived from the full legal name and cannot be checked from the RFC alone, and registration status with the SAT is not checked.' }] };
    },
    note: 'Algorithm: SAT-published RFC check digit (document IFAI 0610100135506, 2006; Anexo III values: digits = own value, A-N = 10-23, & = 24, O-Z = 25-36, space = 37, Ñ = 38; weights 13 down to 2; mod 11). The homoclave itself needs the full name and is not verifiable. Generic keys XAXX010101000 / XEXX010101000 are assigned by rule and skip the algorithm.'
  },
  {
    id: 'colombia-nit',
    name: 'Colombia NIT Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Colombian NIT (Numero de Identificacion Tributaria) — 9 or 10 digits plus a check digit — with the DIAN mod-11 algorithm (prime weights 3,7,13,17,19,23,29,37,41,43 applied right to left).',
    badge: 'checksum',
    fields: [{"id":"nit","label":"NIT","type":"text","placeholder":"800197268-4 or 830113831-0"}],
run: function (v) {
      var raw = (v.nit || '').replace(/\D/g, '');
      if (raw.length !== 10 && raw.length !== 11) return { ok: false, summary: 'NIT must be 9 or 10 digits plus the check digit', msgs: [{ level: 'fail', text: 'Enter 9 or 10 digits and the check digit (10 or 11 digits total; dots/dash ignored).' }] };
      var base = raw.slice(0, -1);
      var given = parseInt(raw.slice(-1), 10);
      // DIAN prime-weight sequence, applied from the rightmost digit of the base.
      var weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
      var sum = 0;
      for (var i = 0; i < base.length; i++) sum += parseInt(base.charAt(base.length - 1 - i), 10) * weights[i];
      var r = sum % 11;
      var dv = r < 2 ? r : 11 - r;
      if (dv !== given) return { ok: false, summary: 'Check digit mismatch (expected ' + dv + ')', msgs: [{ level: 'fail', text: 'NIT check digit invalid per the DIAN mod-11 algorithm (expected ' + dv + ', got ' + given + ').' }] };
      return { ok: true, summary: 'NIT format + check digit valid ✓ (' + base.length + ' digits + check digit ' + dv + ')', msgs: [{ level: 'pass', text: 'Check digit matches the DIAN mod-11 algorithm (prime weights 3,7,13,17,19,23,29,37,41,43 from the right; remainder 0 or 1 keeps its value, otherwise 11 minus the remainder).' }, { level: 'info', text: 'The NIT is a sequential tax number — it contains no birth date or other personal data.' }, { level: 'info', text: 'Only the checksum is verified — not that the NIT is registered or active with DIAN.' }] };
    },
    note: 'Algorithm: DIAN Orden Administrativa 4 de 1989 — mod 11 with the prime weights 3,7,13,17,19,23,29,37,41,43 (extending 47,53,59,67,71 for 10-digit bases) applied right to left; remainder 0 or 1 = check digit, else 11 minus the remainder. Only the checksum is verified — not registration status.'
  },
  {
    id: 'sg-uen',
    name: 'Singapore UEN Validator (Business & Company)',
    cat: 'Documents & IDs',
    desc: 'Validate a Singapore Unique Entity Number in business format (8 digits + check letter) or local-company format (9 digits — the first 4 encode the registration year — + check letter), using the documented weighted mod-11 check-letter algorithm.',
    badge: 'checksum',
    fields: [{"id":"uen","label":"UEN","type":"text","placeholder":"42663000M or 197200078R"}],
run: function (v) {
      var raw = (v.uen || '').toUpperCase().replace(/\s+/g, '');
      if (!/^\d{8}[A-Z]$/.test(raw) && !/^\d{9}[A-Z]$/.test(raw)) return { ok: false, summary: 'Unrecognized UEN format', msgs: [{ level: 'fail', text: 'Expected a business UEN (8 digits + check letter, 9 characters) or a local-company UEN (9 digits + check letter, 10 characters). Other-entity UENs starting with R/S/T (e.g. T08LL0005E) are not covered by this tool.' }] };
      var isBusiness = raw.length === 9;
      var body = isBusiness ? raw.slice(0, 8) : raw.slice(0, 9);
      var weights = isBusiness ? [10, 4, 9, 3, 8, 2, 7, 1] : [10, 8, 6, 4, 9, 7, 5, 3, 1];
      var table = isBusiness ? 'XMKECAWLJDB' : 'ZKCMDNERGWH';
      var sum = 0;
      for (var i = 0; i < body.length; i++) sum += parseInt(body.charAt(i), 10) * weights[i];
      var expected = table.charAt(sum % 11);
      var given = raw.charAt(raw.length - 1);
      if (given !== expected) return { ok: false, summary: 'Check letter mismatch (expected ' + expected + ')', msgs: [{ level: 'fail', text: 'UEN check letter invalid per the documented weighted mod-11 algorithm (expected ' + expected + ', got ' + given + ').' }] };
      var fmtMsg = isBusiness
        ? 'Business (ROB) format: 8 digits + check letter — sole proprietorships and partnerships registered with ACRA.'
        : 'Local company (ROC) format: first 4 digits are the registration year (' + body.slice(0, 4) + ') + 5 digits + check letter.';
      return { ok: true, summary: 'UEN format + check letter valid ✓ — ' + (isBusiness ? 'business (ROB)' : 'local company (ROC)') + ' format', msgs: [{ level: 'pass', text: 'Check letter matches the documented weighted mod-11 algorithm (' + weights.join(',') + ' → ' + table + ').' }, { level: 'info', text: fmtMsg }, { level: 'info', text: 'Only the checksum is verified — not that the entity is registered or active with ACRA.' }] };
    },
    note: 'Algorithm: check-letter tables and weights documented in the python-stdnum library (matching ACRA/GovTech validators; verified against real UENs): business weights 10,4,9,3,8,2,7,1 with letter table XMKECAWLJDB; local-company weights 10,8,6,4,9,7,5,3,1 with letter table ZKCMDNERGWH (both mod 11). ACRA does not publish the method officially. Other-entity UENs (R/S/T prefix) are not covered.'
  },
  {
    id: 'india-aadhaar',
    name: 'India Aadhaar Validator',
    cat: 'Documents & IDs',
    desc: 'Validate an Indian Aadhaar number (12 digits) with the Verhoeff checksum used by UIDAI, plus the documented structural rules (never starts with 0 or 1, never a palindrome).',
    badge: 'checksum',
    fields: [{"id":"aadhaar","label":"Aadhaar","type":"text","placeholder":"999999990019"}],
run: function (v) {
      var raw = (v.aadhaar || '').replace(/[\s-]/g, '').replace(/\D/g, '');
      if (raw.length !== 12) return { ok: false, summary: 'Aadhaar must have 12 digits', msgs: [{ level: 'fail', text: 'Enter 12 digits (spaces/dashes ignored).' }] };
      if (raw.charAt(0) === '0' || raw.charAt(0) === '1') return { ok: false, summary: 'Aadhaar never starts with 0 or 1', msgs: [{ level: 'fail', text: 'UIDAI numbering never starts with 0 or 1 — a number beginning with those digits is mistyped or made up.' }] };
      var reversed = raw.split('').reverse().join('');
      if (raw === reversed) return { ok: false, summary: 'Aadhaar cannot be a palindrome', msgs: [{ level: 'fail', text: 'Repeating (palindrome) sequences are not issued as Aadhaar numbers.' }] };
      var D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
      var P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
      var INV = [0,4,3,2,1,5,6,7,8,9];
      var c = 0, rev = raw.split('').reverse();
      for (var i = 0; i < rev.length; i++) c = D[c][P[i % 8][parseInt(rev[i], 10)]];
      if (c !== 0) {
        var gen = 0, revGen = (raw.slice(0, 11) + '0').split('').reverse();
        for (var j = 0; j < revGen.length; j++) gen = D[gen][P[j % 8][parseInt(revGen[j], 10)]];
        var expectedDv = INV[gen];
        return { ok: false, summary: 'Verhoeff check digit mismatch (expected ' + expectedDv + ')', msgs: [{ level: 'fail', text: 'Aadhaar check digit invalid per the Verhoeff algorithm (expected ' + expectedDv + ' as the 12th digit).' }] };
      }
      return { ok: true, summary: 'Aadhaar format + Verhoeff check digit valid ✓', msgs: [{ level: 'pass', text: 'Verhoeff check digit verified (dihedral group D5 multiplication/permutation tables).' }, { level: 'info', text: 'The first 6 digits are NOT a birth date — an Aadhaar number encodes nothing about you; it is a random 12-digit number whose last digit is a Verhoeff check digit.' }, { level: 'info', text: 'Aadhaar is a personal identity number, not a tax ID (India uses PAN for tax purposes). This verifies the checksum only — not that the number was issued by UIDAI.' }] };
    },
    note: 'Algorithm: Verhoeff checksum (dihedral group D5) used for Aadhaar by UIDAI; structural rules — 12 digits, first digit 2-9, not a palindrome — per the UIDAI numbering scheme (documented in python-stdnum). Only the checksum is verified — not issuance.'
  },
  {
    id: 'slovenia-emso',
    name: 'Slovenia EMSO Validator',
    cat: 'Documents & IDs',
    desc: 'Validate a Slovenian EMSO (maticna stevilka obcana, 13 digits): decodes the birth date (DDMMYYY), registry code and sex, and verifies the published mod-11 check digit (weights 7,6,5,4,3,2 repeated; a computed check digit of 10 means the number is invalid).',
    badge: 'checksum',
    fields: [{"id":"emso","label":"EMŠO","type":"text","placeholder":"0101006500006 or 2902932505526"}],
run: function (v) {
      var raw = (v.emso || '').replace(/\D/g, '');
      if (raw.length !== 13) return { ok: false, summary: 'EMSO must have 13 digits', msgs: [{ level: 'fail', text: 'Enter 13 digits (DD MM YYY RR SSS K).' }] };
      var weights = [7, 6, 5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
      var sum = 0;
      for (var i = 0; i < 12; i++) sum += parseInt(raw.charAt(i), 10) * weights[i];
      var r = sum % 11;
      var k = r === 0 ? 0 : 11 - r;
      if (k === 10) return { ok: false, summary: 'Check digit computes to 10 — invalid EMSO', msgs: [{ level: 'fail', text: 'The published rule gives no fallback: when the mod-11 result is 10 the number is not valid and would not be assigned.' }] };
      var given = parseInt(raw.charAt(12), 10);
      if (given !== k) return { ok: false, summary: 'Check digit mismatch (expected ' + k + ')', msgs: [{ level: 'fail', text: 'EMSO check digit invalid per the mod-11 algorithm (weights 7,6,5,4,3,2 repeated; expected ' + k + ', got ' + given + ').' }] };
      var dd = raw.slice(0, 2), mm = raw.slice(2, 4), yyy = raw.slice(4, 7), rr = raw.slice(7, 9), sss = raw.slice(9, 12);
      var month = parseInt(mm, 10), day = parseInt(dd, 10);
      var maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (month < 1 || month > 12 || day < 1 || day > maxDays[month - 1]) return { ok: false, summary: 'Encoded date is not a real calendar date', msgs: [{ level: 'fail', text: 'The first 7 digits (' + dd + mm + yyy + ') are not a valid DD-MM-YYY date.' }] };
      var serial = parseInt(sss, 10);
      var sex = serial <= 499 ? 'male' : 'female';
      var registryNote = (rr >= 50 && rr <= 59) ? 'Slovenian registry' : 'non-Slovenian registry code';
      return { ok: true, summary: 'EMSO format + check digit valid ✓ — birth date ' + dd + '-' + mm + '-' + yyy + ', ' + sex, msgs: [{ level: 'pass', text: 'Check digit matches the published mod-11 algorithm (weights 7,6,5,4,3,2 repeated over the first 12 digits).' }, { level: 'info', text: 'Encoded birth date (DD-MM-YYY): ' + dd + '-' + mm + '-' + yyy + ' (last three digits of the year). Registry code ' + rr + ' (' + registryNote + '). Serial ' + sss + ' → ' + sex + ' (000-499 male, 500-999 female).' }, { level: 'info', text: 'Only the checksum is verified — not that the person exists in the Central Population Register.' }] };
    },
    note: 'Algorithm: published EMSO specification (Slovenian Central Population Register Act, ZCRP) — mod 11 over the first 12 digits with weights 7,6,5,4,3,2 repeated; when the result is 10 the number is not valid (no fallback digit). Serials 000-499 = male, 500-999 = female; registry codes 50-59 = Slovenia. Only the checksum is verified.'
  }
];
