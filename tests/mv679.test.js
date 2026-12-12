/* node tests/mv679.test.js - 6.79: the FD scan on a real deposit advice (Shriram Finance, 09-12-2026).
 *
 * The receipt that found the bugs: a Shriram Finance deposit advice whose Bank/Branch field says
 * "HDFC BANK/NAVRANGPURA" - the account the money came from - while the letterhead says SHRIRAM FINANCE LIMITED.
 * The parser took HDFC as the institution, missed the tenure (its unit sits in brackets: "Tenure (Months) 12") and,
 * when the photo gave the label row and the value row apart, missed both dates.
 *
 * Rules proved here:
 *  - the issuer is the letterhead or the deposit company, never a Bank/Branch, Bank A/c or IFSC field; when the page
 *    names only the bank, the institution is left blank and says why, because a wrong institution is a wrong asset;
 *  - "Tenure (Months) 12" is read as 12 months whether the value is on the same line or the next one;
 *  - a deposit date is read as DD-MM-YYYY (his format) and the earlier of the two dates is the deposit date;
 *  - the deposit's own number is kept, not the masked bank account;
 *  - the depositor is the holder, the nominee is not;
 *  - "Renew Principal And Interest On Maturity" is an auto-renewal instruction.
 */
'use strict';
var assert = require('assert');
var FP = require('../js/fdparse.js');
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }
function ymd(d) { return d ? [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-') : ''; }

// what a text layer / clean OCR gives: label and value on the same row
var ROWS = [
  'SHRIRAM FINANCE LIMITED',
  'Regd. Office: Sri Towers, Plot No.14A, South Phase, Industrial Estate, Guindy, Chennai - 600032.',
  'Name of Depositor : MS INDRADEVI DUGAR',
  'Customer ID : 10029707',
  'Date of Birth : 19-04-1956',
  'Bank A/c Number : 00XXXXXXXXXX4085 IFSC/MICR Code : HDFC0000006/380240002',
  'Bank/Branch : HDFC BANK/NAVRANGPURA',
  'We are extremely happy to send your Deposit No. SFL-70060646 for Rs 93514.00.',
  'SHRIRAM FINANCE LIMITED',
  'DEPOSIT ADVICE',
  'Customer ID 10029707 PAN XXXXX5257X Deposit No. SFL-70060646 Scheme Cumulative',
  'Date of Deposit 09-12-2026 Tenure (Months) 12 Rate of Interest 7.70 % p.a. Maturity Amount (Rs) *100714.00 Date of Maturity 09-12-2027',
  'Received with thanks from MS INDRADEVI DUGAR',
  'Deposit Repayable To : Sole or First Applicant',
  'The Sum of Rupees : Ninety Three Thousand Five Hundred and Fourteen only',
  'Deposit Amount : Rs 93514.00',
  'Maturity Instructions : Renew Principal And Interest On Maturity',
  'Renewal Details : DEP/SFL/6181712',
  'Bank/Branch : HDFC BANK/NAVRANGPURA',
  'Nominee : SAMRIDDHI R DUGAR'
].join('\n');

// what a photo of the same advice gives: the whole label row, then the whole value row
var COLUMNS = [
  'SHRIRAM', 'FINANCE', 'SHRIRAM FINANCE LIMITED',
  'Name of Depositor : MS INDRADEVI DUGAR',
  'Bank A/c Number : 00XXXXXXXXXX4085', 'IFSC/MICR Code : HDFC0000006/380240002',
  'Bank/Branch : HDFC BANK/NAVRANGPURA',
  'We are extremely happy to send your Deposit No. SFL-70060646 for Rs 93514.00.',
  'SHRIRAM FINANCE LIMITED', 'DEPOSIT ADVICE', 'NON TRANSFERABLE',
  'Customer ID', '10029707', 'PAN', 'XXXXX5257X', 'Deposit No.', 'SFL-70060646', 'Scheme', 'Cumulative',
  'Date of Deposit', 'Tenure (Months)', 'Rate of Interest', 'Maturity Amount (Rs)', 'Date of Maturity',
  '09-12-2026', '12', '7.70 % p.a.', '*100714.00', '09-12-2027',
  'Received with thanks from', 'MS INDRADEVI DUGAR',
  'Deposit Repayable To : Sole or First Applicant',
  'The Sum of Rupees : Ninety Three Thousand Five Hundred and Fourteen only',
  'Deposit Amount :', 'Rs 93514.00',
  'Maturity Instructions : Renew Principal And Interest On Maturity',
  'Renewal Details : DEP/SFL/6181712',
  'Bank A/c Number : 00XXXXXXXXXX4085', 'Bank/Branch : HDFC BANK/NAVRANGPURA',
  'Nominee : SAMRIDDHI R DUGAR'
].join('\n');

[['row layout', ROWS], ['label row above the values', COLUMNS]].forEach(function (c) {
  var label = c[0], r = FP.parseFdText(c[1]);
  check(label + ': the institution is the letterhead, never the Bank/Branch field', function () {
    assert.strictEqual(r.bank, 'Shriram Finance');
  });
  check(label + ': principal Rs 93,514 from Deposit Amount', function () {
    assert.strictEqual(r.principal, 93514);
    assert.ok(!r.principalDerived, 'read from the page, not worked out');
  });
  check(label + ': tenure 12 months from "Tenure (Months)"', function () {
    assert.strictEqual(r.tenureMonths, 12);
    assert.strictEqual(r.tenureDays, 0);
  });
  check(label + ': rate 7.70% and maturity Rs 1,00,714', function () {
    assert.strictEqual(r.rate, 7.7);
    assert.strictEqual(r.maturityAmount, 100714);
  });
  check(label + ': dates read DD-MM-YYYY, deposit before maturity', function () {
    assert.strictEqual(ymd(r.startDate), '2026-12-9');
    assert.strictEqual(ymd(r.maturityDate), '2027-12-9');
  });
  check(label + ': the deposit number is kept, not the masked bank account', function () {
    assert.strictEqual(r.fdNo, 'SFL-70060646');
  });
  check(label + ': the depositor is the holder, the nominee is not', function () {
    assert.ok(/INDRADEVI DUGAR/.test(r.holder || ''), 'holder: ' + r.holder);
    assert.ok(/samriddhi r dugar/i.test(r.nominee || ''), 'nominee: ' + r.nominee);
    assert.ok(!/samriddhi/i.test(r.holder || ''), 'the nominee was not taken as the holder');
  });
  check(label + ': "Renew Principal And Interest On Maturity" is an auto-renewal', function () {
    assert.strictEqual(r.maturityInstr, 'renew');
  });
});

// ---- the same advice as his phone actually read it: the app's own preprocessing (2.4x upscale, grey, histogram
// stretch, light grey darkened) and tesseract page mode 3, which is the first pass the app runs. The fixture is that
// output with every identifier replaced (name, PAN, customer ID, deposit number, mobile, email, address).
var fs = require('fs');
var path = require('path');
var OCR = fs.readFileSync(path.join(__dirname, 'fixtures', 'fd-shriram-advice-ocr.txt'), 'utf8');
var o = FP.parseFdText(OCR);
check('his photo, as his phone read it: institution', function () { assert.strictEqual(o.bank, 'Shriram Finance'); });
check('his photo: principal Rs 93,514 read from the page, not calculated', function () {
  assert.strictEqual(o.principal, 93514);
  assert.ok(!o.principalDerived, 'the covering sentence carries it when the table cell is lost');
});
check('his photo: tenure 12 months', function () { assert.strictEqual(o.tenureMonths, 12); });
check('his photo: rate 7.70% and maturity Rs 1,00,714', function () {
  assert.strictEqual(o.rate, 7.7);
  assert.strictEqual(o.maturityAmount, 100714);
});
check('his photo: deposit 09-12-2026, maturity 09-12-2027', function () {
  assert.strictEqual(ymd(o.startDate), '2026-12-9');
  assert.strictEqual(ymd(o.maturityDate), '2027-12-9');
});
check('his photo: the holder is the depositor, with no stray character from the label', function () {
  assert.strictEqual(o.holder, 'MS SAMPLE DEVI');
  assert.ok(/SAMPLE R DEVI/i.test(o.nominee || ''), 'nominee: ' + o.nominee);
});

// the rule itself: a page that names a bank only inside the Bank/Branch field leaves the institution blank
check('a bank named only in a bank field leaves the institution blank and says why', function () {
  var r = FP.parseFdText([
    'DEPOSIT ADVICE',
    'Bank/Branch : HDFC BANK/NAVRANGPURA',
    'IFSC/MICR Code : HDFC0000006/380240002',
    'Deposit Amount : Rs 50000.00',
    'Date of Deposit 01-04-2026 Tenure (Months) 12 Date of Maturity 01-04-2027'
  ].join('\n'));
  assert.strictEqual(r.bank, undefined, 'no institution was invented: ' + r.bank);
  assert.strictEqual(r.bankWhy, 'bankFieldOnly');
});

// a real bank's own advice still names its bank from the letterhead
check('a bank advice still reads its own name from the letterhead', function () {
  var r = FP.parseFdText([
    'HDFC BANK LIMITED',
    'FD Advice',
    'Bank/Branch : HDFC BANK/NAVRANGPURA',
    'Deposit Amount : Rs 50000.00'
  ].join('\n'));
  assert.strictEqual(r.bank, 'HDFC Bank');
});

if (fails) { console.log('\n' + fails + ' failed'); process.exit(1); }
console.log('\nall ' + 'mv679 checks passed');
