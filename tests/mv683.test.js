/* node tests/mv683.test.js - 6.83: the same figure is printed under different words on different receipts.
 *
 * He said it plainly: "kuch FD me kuch likha hoga kuch me kuch, sam ko pehchan sake asa karo" - one receipt writes
 * Deposit Amount, another Amount Deposited, another Principal Amount, another Deposit Rs; one says Payable on
 * Maturity where his says Maturity Amount; one says Duration or Tenor where his says Tenure. The scanner now knows
 * every one of those wordings for principal, maturity value, rate and tenure, reads them through the punctuation OCR
 * leaves behind (dots, stray commas, brackets, a "t" where the colon was) and keeps reading the three layouts it
 * already handled: label and value on one line, a table with the label row above the value row, and the sparse
 * column layout where the labels come first and the values after them.
 *
 * A field the page does not carry is still left blank. Nothing is guessed to fill it, and a principal worked out from
 * the page's own maturity amount is marked as worked out (his 6.82 rule).
 *
 * The HDFC, SBI and NBFC advices under tests/fixtures/ are CONSTRUCTED: written by hand in the label wordings above,
 * in the shape OCR returns them, because no real advice of those banks was available to test against. They are not
 * photographs of real receipts and carry no real name, number or account.
 */
'use strict';
var assert = require('assert'), fs = require('fs'), path = require('path');
var FP = require('../js/fdparse.js');
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }
function fixture(n) { return fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8'); }
function day(d) { return d instanceof Date ? d.toDateString() : String(d); }
var D = function (y, m, d) { return new Date(y, m - 1, d).toDateString(); };

// ---------- the three constructed advices ----------
var HDFC = FP.parseFdText(fixture('fd-hdfc-advice-ocr.txt'));
check('HDFC advice: institution from the letterhead', function () { assert.strictEqual(HDFC.bank, 'HDFC Bank'); });
check('HDFC advice: Deposit Amount is the principal, printed not derived', function () {
  assert.strictEqual(HDFC.principal, 200000); assert.ok(!HDFC.principalDerived);
});
check('HDFC advice: Maturity Value', function () { assert.strictEqual(HDFC.maturityAmount, 230000); });
check('HDFC advice: Rate of Interest', function () { assert.strictEqual(HDFC.rate, 7.1); });
check('HDFC advice: Tenure (Months)', function () { assert.strictEqual(HDFC.tenureMonths, 24); });
check('HDFC advice: dates', function () {
  assert.strictEqual(day(HDFC.startDate), D(2026, 12, 12)); assert.strictEqual(day(HDFC.maturityDate), D(2028, 12, 12));
});
check('HDFC advice: deposit number and holder', function () {
  assert.strictEqual(HDFC.fdNo, '50100000001'); assert.strictEqual(HDFC.holder, 'MR SAMPLE KUMAR');
});

var SBI = FP.parseFdText(fixture('fd-sbi-advice-ocr.txt'));
check('SBI advice: institution from the letterhead', function () { assert.strictEqual(SBI.bank, 'State Bank of India'); });
check('SBI advice: Principal Amount (Rs.)', function () { assert.strictEqual(SBI.principal, 500000); assert.ok(!SBI.principalDerived); });
check('SBI advice: Amount at Maturity', function () { assert.strictEqual(SBI.maturityAmount, 650000); });
check('SBI advice: Rate of Int. (% p.a.) with the % before the number', function () { assert.strictEqual(SBI.rate, 6.8); });
check('SBI advice: Duration in months', function () { assert.strictEqual(SBI.tenureMonths, 36); });
check('SBI advice: Value Date and Due Date', function () {
  assert.strictEqual(day(SBI.startDate), D(2026, 4, 1)); assert.strictEqual(day(SBI.maturityDate), D(2029, 4, 1));
});
check('SBI advice: term deposit number', function () { assert.strictEqual(SBI.fdNo, '3SB0001234'); });

var NBFC = FP.parseFdText(fixture('fd-nbfc-advice-ocr.txt'));
check('NBFC advice: the company on the letterhead is the institution', function () { assert.strictEqual(NBFC.bank, 'SAMPLE FINANCE LIMITED'); });
check('NBFC advice: the collecting bank is NOT the institution', function () {
  assert.notStrictEqual(NBFC.bank, 'HDFC Bank'); assert.ok(!NBFC.bankWhy, 'institution should not be blank: ' + NBFC.bankWhy);
});
check('NBFC advice: Amount Deposited / ROI / Payable on Maturity / Term, read as a table row', function () {
  assert.strictEqual(NBFC.principal, 250000); assert.strictEqual(NBFC.maturityAmount, 320000);
  assert.strictEqual(NBFC.rate, 9.25); assert.strictEqual(NBFC.tenureMonths, 18);
});
check('NBFC advice: Date of Deposit and Date of Maturity', function () {
  assert.strictEqual(day(NBFC.startDate), D(2026, 6, 1)); assert.strictEqual(day(NBFC.maturityDate), D(2027, 12, 1));
});
check('NBFC advice: the covering sentence gives the principal when a cell does not survive', function () {
  var r = FP.parseFdText('SAMPLE FINANCE LIMITED\nDeposit No. SFL-90000000\nWe confirm your Term Deposit No. SFL-90000000 for Rs.1,50,000.00\nMaturity Value 1,80,000.00');
  assert.strictEqual(r.principal, 150000);
});

// ---------- every wording of every field ----------
var PRIN = ['Deposit Amount : 50,000', 'Amount Deposited 50,000', 'Principal Amount (Rs.) 50,000', 'Deposit Rs 50,000',
  'Amount of Deposit : 50,000', 'DEPOSIT.AMOUNT : 50,000', 'Principal 50,000', 'Deposit Amt 50,000',
  'Investment Amount 50,000', 'Sum Deposited : 50,000', 'Term Deposit Amount 50,000'];
PRIN.forEach(function (t) {
  check('principal wording: ' + t, function () { assert.strictEqual(FP.parseFdText(t).principal, 50000); });
});
var MAT = ['Maturity Value 60,000', 'Payable on Maturity : 60,000', 'Amount at Maturity 60,000',
  'Amount Payable on Maturity 60,000', 'Maturity Amount (Rs.) 60,000', 'Redemption Value : 60,000',
  'MATURITY.AMOUNT : 60,000', 'Amount on Maturity 60,000'];
MAT.forEach(function (t) {
  check('maturity wording: ' + t, function () { assert.strictEqual(FP.parseFdText(t).maturityAmount, 60000); });
});
var RATE = ['Rate of Interest 7.25%', 'Interest Rate : 7.25 % p.a.', 'ROI 7.25%', 'Rate (%) 7.25',
  'Rate of Int. 7.25%p.a.', 'RATE.OF.INTEREST : 7.25%', 'Rate 7.25 %', 'Int Rate 7.25%'];
RATE.forEach(function (t) {
  check('rate wording: ' + t, function () { assert.strictEqual(FP.parseFdText(t).rate, 7.25); });
});
var TEN = [['Tenure (Months) 12', 12], ['Duration 12 Months', 12], ['Tenor : 24 Months', 24],
  ['Term of Deposit: 36 months', 36], ['Period 12 months', 12], ['Tenure (Years) 3', 36], ['Deposit Period 18 Months', 18]];
TEN.forEach(function (c) {
  check('tenure wording: ' + c[0], function () { assert.strictEqual(FP.parseFdText(c[0]).tenureMonths, c[1]); });
});
check('tenure (days): Tenure (Days) 456', function () {
  var r = FP.parseFdText('Tenure (Days) 456'); assert.strictEqual(r.tenureDays, 456); assert.strictEqual(r.tenureMonths, 0);
});

// ---------- a field the page does not carry stays blank ----------
check('no principal and no rate on the page: the principal stays blank, nothing is guessed', function () {
  var r = FP.parseFdText('Maturity Value 60,000'); assert.strictEqual(r.principal, undefined);
});
check('one date only: the maturity date and the tenure stay blank', function () {
  var r = FP.parseFdText('Date of Deposit 01-04-2026\nMaturity Value 60,000');
  assert.strictEqual(day(r.startDate), D(2026, 4, 1));
  assert.ok(!r.maturityDate, 'maturity date should be blank'); assert.ok(!r.tenureMonths, 'tenure should be blank');
});
check('a principal worked out from the maturity amount is marked as worked out', function () {
  var r = FP.parseFdText('Maturity Value 60,000\nRate of Interest 7.25%\nTenure (Months) 12');
  assert.ok(r.principalDerived, 'should be marked derived'); assert.ok(r.principal > 50000 && r.principal < 60000, 'got ' + r.principal);
});
check('a word the parser does not know is not taken as a label', function () {
  var r = FP.parseFdText('Deposit Box 50,000\nMaturity Value 60,000'); assert.notStrictEqual(r.principal, 50000);
});

// ---------- the layouts that already worked still work ----------
var BLOCK = ['Union Bank of India', 'FIXED DEPOSIT DETAILS', 'Maturity Amount | INR 471968.00', 'Tenure | 2 Years',
  'Maturity Date | 05 Feb 2027', 'Interest Rate | 7.1 %P.A', 'Start Date | 05 Feb 2025'].join('\n');
var SPARSE = ['Name', ': MEERA DEVI SHARMA', 'Maturity Amount', 'Tenure', 'Maturity Date', 'Interest Rate', 'Start Date',
  'INR 471968.00', '2 Years', '05 Feb 2027', '7.1 %P.A', '05 Feb 2025'].join('\n');
var WRAPPED = ['Maturity Amount Tenure Maturity Date 05 Feb 2027 Interest Rate 7.1 %P.A',
  'Start Date 05 Feb 2025 INR 471968.00 2 Years'].join('\n');
[['label and value on one line', BLOCK], ['labels first, values after', SPARSE], ['row wrapped over two lines', WRAPPED]].forEach(function (c) {
  check('layout still read: ' + c[0], function () {
    var r = FP.parseFdText(c[1]);
    assert.strictEqual(r.maturityAmount, 471968); assert.strictEqual(r.rate, 7.1);
    assert.strictEqual(r.tenureMonths, 24); assert.ok(r.principal > 400000 && r.principal < 420000, 'principal ' + r.principal);
  });
});
check('his own receipt still reads the same after 6.83', function () {
  var r = FP.parseFdText(fixture('fd-shriram-advice-ocr.txt'));
  assert.strictEqual(r.bank, 'Shriram Finance'); assert.strictEqual(r.principal, 93514);
  assert.strictEqual(r.rate, 7.7); assert.strictEqual(r.maturityAmount, 100714);
  assert.strictEqual(r.tenureMonths, 12); assert.strictEqual(r.fdNo, 'SFL-70000000');
});

console.log(fails ? fails + ' check(s) failed' : 'all checks passed');
process.exit(fails ? 1 : 0);
