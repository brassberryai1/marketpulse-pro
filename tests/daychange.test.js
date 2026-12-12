/* node tests/daychange.test.js — today's P&L (2.8.0 fix) */
'use strict';
var assert = require('assert');
var C = require('../js/core.js');
var now = Date.now(), fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }
var sess = C.lastSessionKey(now);
var tSess = Date.parse(sess + 'T10:00:00Z'); // 15:30 IST on the latest session day
function q(o) { return Object.assign({ price: 100, prevClose: 98, time: tSess }, o); }
var long = { type: 'stock', qty: 1000, avgPrice: 50 };

check('normal long: qty x (price - prev close)', function () { assert.strictEqual(C.stockMetrics(long, q()).dayChange, 2000); });
check('short position: sign flipped', function () { assert.strictEqual(C.stockMetrics({ type: 'stock', qty: 1000, avgPrice: 50, position: 'short' }, q()).dayChange, -2000); });
check('prevClose null after JSON cache round-trip (the ₹39 L bug) -> 0', function () {
  var cached = JSON.parse(JSON.stringify(q({ prevClose: NaN }))); // NaN -> null
  assert.strictEqual(cached.prevClose, null);
  assert.strictEqual(C.stockMetrics(long, cached).dayChange, 0);
});
check('prevClose 0 -> 0', function () { assert.strictEqual(C.stockMetrics(long, q({ prevClose: 0 })).dayChange, 0); });
check('stale quote from mid-session -> 0', function () { assert.strictEqual(C.stockMetrics(long, q({ stale: true, time: Date.parse(sess + 'T05:30:00Z') })).dayChange, 0); });
check('stale quote with the closing price (refresh failed after close) still counts (2.19.8)', function () { assert.strictEqual(C.stockMetrics(long, q({ stale: true })).dayChange, 2000); });
check('quote from an older session -> 0', function () { assert.strictEqual(C.stockMetrics(long, q({ time: tSess - 7 * 86400000 })).dayChange, 0); });
check('paise vs rupees (prev 9800 vs price 100) -> excluded and flagged', function () { var m = C.stockMetrics(long, q({ prevClose: 9800 })); assert.strictEqual(m.dayChange, 0); assert.ok(m.dayFlag); });
check('+30% day move -> excluded and flagged', function () { var m = C.stockMetrics(long, q({ price: 130, prevClose: 100 })); assert.strictEqual(m.dayChange, 0); assert.ok(m.dayFlag); });
check('+20% upper circuit still counted', function () { assert.strictEqual(C.stockMetrics(long, q({ price: 120, prevClose: 100 })).dayChange, 20000); });
check('statement / manual price -> 0', function () { assert.strictEqual(C.stockMetrics({ type: 'stock', qty: 10, avgPrice: 5, lastPrice: 50 }, null).dayChange, 0); });
var d = new Date(Date.parse(sess + 'T00:00:00Z')), navDate = ('0' + d.getUTCDate()).slice(-2) + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + d.getUTCFullYear();
check('MF with current NAV', function () { assert.ok(Math.abs(C.mfMetrics({ units: 100, invested: 1000 }, { nav: 21, prevNav: 20, date: navDate }).dayChange - 100) < 1e-9); });
check('MF with NAV from weeks ago -> 0', function () { assert.strictEqual(C.mfMetrics({ units: 100, invested: 1000 }, { nav: 21, prevNav: 20, date: '01-01-2020' }).dayChange, 0); });
check('MF prevNav null (AMFI, cached) -> 0', function () { assert.strictEqual(C.mfMetrics({ units: 100, invested: 1000 }, JSON.parse(JSON.stringify({ nav: 21, prevNav: NaN, date: navDate }))).dayChange, 0); });
check('FD / PPF never move today; summary adds only real moves', function () {
  var st = { members: [{ id: 'm', name: 'A' }], holdings: [
    { id: '1', type: 'stock', symbol: 'ABC', exchange: 'NSE', qty: 1000, avgPrice: 50, memberId: 'm' },
    { id: '2', type: 'stock', symbol: 'XYZ', exchange: 'NSE', qty: 50000, avgPrice: 50, memberId: 'm' },
    { id: '3', type: 'fd', principal: 400000, rate: 7, startDate: '2024-01-01', tenureMonths: 24, memberId: 'm' },
    { id: '4', type: 'other', subtype: 'ppf', invested: 100000, currentValue: 150000, memberId: 'm' }] };
  var quotes = {}; quotes[C.yahooSymbol('ABC', 'NSE')] = q(); quotes[C.yahooSymbol('XYZ', 'NSE')] = JSON.parse(JSON.stringify(q({ prevClose: NaN })));
  var t = C.summarize(st, { quotes: quotes, navs: {} });
  assert.strictEqual(t.dayChange, 2000);
});
check('a matured FD leaves net worth on its maturity date (6.75) and waits as credit pending', function () {
  var st = { members: [{ id: 'm', name: 'A' }], holdings: [{ id: 'f', type: 'fd', principal: 410000, rate: 7.1, startDate: '2023-02-05', tenureMonths: 24, maturityAmount: 471968, memberId: 'm' }] };
  var t = C.summarize(st, { quotes: {}, navs: {} });
  // 6.75: it is money in the bank, not money invested, so it leaves net worth by itself on the maturity date and
  // waits as credit pending until the amount received is recorded
  assert.strictEqual(t.value, 0); assert.strictEqual(t.rows.length, 0);
  assert.strictEqual(C.fdPendingCredit(st.holdings[0]), 471968, 'and the amount waiting is the maturity amount');
  var all = C.summarize(st, { quotes: {}, navs: {} }, { includeClosed: true });
  assert.strictEqual(all.rows.length, 1, 'it is still in the data');
  assert.ok(all.rows[0].m.fd.matured);
});
console.log(fails ? fails + ' check(s) failed' : 'all checks passed'); process.exit(fails ? 1 : 0);
