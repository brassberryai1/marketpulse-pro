/* node tests/holdingsummary.test.js — 4.02: broker "Holdings Summary" PDFs (Angel One and others) list stocks, demat
 * mutual funds, SGBs and FDs in one file. Each section goes to its own class: shares -> Stocks, funds -> Mutual Funds
 * (plan / option kept so the scheme search finds the Direct Growth code), SGB -> SGBs, FD rows -> FDs.
 * Synthetic input with the broker table structure only. */
'use strict';
var assert = require('assert');
var C = require('../js/core.js');
var MFC = require('../js/mfcodes.js');
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }
function sum(list) { return Math.round(list.reduce(function (s, d) { return s + (+d.value || 0); }, 0)); }

var text = [
  'Holdings Summary, SAMPLE',
  'Stocks', 'Name  Qty  Price/unit  Value', 'Tata Consultancy Services  2  1,500.00  3,000',
  'Mutual Funds', 'Name  Units  NAV  Value', 'HDFC Mid Cap D-Gr  10  50.00  500',
  'Sovereign Gold Bonds', 'Security  Qty  Price  Value', 'GOI SGB 2031  1  12,000  12,000'
].join('\n');
var drafts = C.parsePlainText(text);
check('Synthetic summary keeps the stock, fund and SGB sections separate', function () {
  assert.strictEqual(drafts.length, 3);
  const s = drafts.find(d => d.type === 'stock' && !C.debtKind(d));
  const m = drafts.find(d => d.type === 'mf');
  const g = drafts.find(d => C.debtKind(d) === 'sgb');
  assert.strictEqual(s.qty, 2); assert.strictEqual(s.value, 3000);
  assert.strictEqual(m.qty, 10); assert.strictEqual(m.value, 500);
  assert.strictEqual(g.name, 'GOI SGB 2031'); assert.strictEqual(g.qty, 1); assert.strictEqual(g.value, 12000);
});
check('scheme picker gets the Direct Growth plan from the expanded name', function () {
  var res = [{ schemeCode: '1', schemeName: 'HDFC Mid Cap Fund - Growth Option' }, { schemeCode: '2', schemeName: 'HDFC Mid Cap Fund - Direct Plan - Growth Option' }, { schemeCode: '3', schemeName: 'HDFC Mid Cap Fund - Direct Plan - IDCW Option' }];
  assert.strictEqual(MFC.pickScheme(res, 'HDFC Mid Cap D-Gr').schemeCode, '2');
  assert.strictEqual(MFC.expandName('PPFAS Flexi Cap D-Gr'), 'Parag Parikh Flexi Cap Direct Growth');
});
check('another broker layout: sections by title, FD rows go to FDs', function () {
  var t = [
    'Equity', 'Scrip Name  Quantity  LTP  Market Value', 'RELIANCE  10  1,300.00  13,000', 'TCS  2  3,500.00  7,000',
    'Mutual Funds', 'Scheme Name  Units  NAV  Current Value', 'Axis Bluechip Fund Direct Growth  100.5  50.00  5,025',
    'Sovereign Gold Bonds', 'Security  Qty  Price  Value', 'SGB 2028 Sr IV  5  12,000.00  60,000',
    'Fixed Deposits', 'Bank  Principal  Rate  Start Date  Maturity Date', 'SBI Term Deposit  1,00,000  7.10%  01/04/2025  01/04/2027'
  ].join('\n');
  var d = C.parsePlainText(t);
  var by = function (k) { return d.filter(function (x) { return (x.type === 'stock' ? (C.debtKind(x) || 'stock') : x.type) === k; }); };
  assert.strictEqual(by('stock').length, 2);
  assert.strictEqual(by('mf').length, 1);
  assert.strictEqual(by('sgb').length, 1);
  assert.strictEqual(by('sgb')[0].qty, 5);
  var fd = by('fd');
  assert.strictEqual(fd.length, 1);
  assert.strictEqual(fd[0].name, 'SBI Term Deposit');
  assert.strictEqual(fd[0].avgPrice, 100000);
  assert.strictEqual(fd[0].rate, 7.1);
  assert.strictEqual(fd[0].date, '2025-04-01');
  assert.strictEqual(fd[0].maturityDate, '2027-04-01');
});
check('plain lists without section titles parse as before', function () {
  var d = C.parsePlainText('INFY 10 1500\nHDFCBANK 5 1600');
  assert.strictEqual(d.length, 2);
  assert.ok(d.every(function (x) { return x.type === 'stock'; }));
});

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all checks passed');
