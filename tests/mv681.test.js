/* node tests/mv681.test.js - 6.81: the same FD cannot go in twice.
 *
 * He asked what happens if he scans one receipt twice. Before this build: nothing stopped it. The FD form pushed a new
 * holding with a fresh id, so a second scan made a second identical card and every FD total counted both - the FDs
 * screen, the portfolio breakdown, net worth and the interest at maturity - and the scan said only "Added".
 *
 * The rule now: an FD is identified by its own deposit number; a receipt that prints none is identified by company +
 * principal + deposit date together. A match adds nothing, is never merged or overwritten, and he is shown the FD that
 * is already there. A renewal is exempt, because it is a new FD on purpose and may carry the old number.
 */
'use strict';
var assert = require('assert'), fs = require('fs'), path = require('path');
var C = require('../js/core.js');
var root = path.join(__dirname, '..'), rd = function (f) { return fs.readFileSync(path.join(root, f), 'utf8'); };
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }

var EXISTING = [
  { id: 'fd1', type: 'fd', bank: 'Shriram Finance', fdNo: 'SFL-70060646', principal: 93514, startDate: '2026-12-09', maturityAmount: 100714, rate: 7.7 },
  { id: 's1', type: 'stock', symbol: 'BPCL', qty: 94 },
  { id: 'fd2', type: 'fd', bank: 'HDFC Bank', fdNo: 'FD-2026-0001', principal: 200000, startDate: '2026-04-01' }
];

check('the same deposit number in another spelling is the same FD', function () {
  var d = C.fdDuplicateIn(EXISTING, { id: 'new', type: 'fd', fdNo: ' sfl/70060646 ' });
  assert.ok(d && d.id === 'fd1', 'matched: ' + (d && d.id));
});
check('a different deposit number is a different FD', function () {
  assert.strictEqual(C.fdDuplicateIn(EXISTING, { id: 'new', type: 'fd', fdNo: 'SFL-70060647' }), null);
});
check('no deposit number: company + principal + deposit date identifies it', function () {
  var d = C.fdDuplicateIn(EXISTING, { id: 'new', type: 'fd', bank: 'SHRI RAM  finance', principal: 93514, startDate: '2026-12-09' });
  assert.ok(d && d.id === 'fd1', 'matched: ' + (d && d.id));
});
check('no deposit number: a different amount is not the same FD', function () {
  assert.strictEqual(C.fdDuplicateIn(EXISTING, { id: 'new', type: 'fd', bank: 'Shriram Finance', principal: 93515, startDate: '2026-12-09' }), null);
});
check('no deposit number: a different date is not the same FD', function () {
  assert.strictEqual(C.fdDuplicateIn(EXISTING, { id: 'new', type: 'fd', bank: 'Shriram Finance', principal: 93514, startDate: '2026-12-10' }), null);
});
check('a holding that is not an FD is never matched', function () {
  assert.strictEqual(C.fdDuplicateIn(EXISTING, { id: 'new', type: 'stock', symbol: 'BPCL' }), null);
});
check('editing an FD does not match itself', function () {
  assert.strictEqual(C.fdDuplicateIn(EXISTING, { id: 'fd1', type: 'fd', fdNo: 'SFL-70060646' }), null);
});
check('two real FDs at the same bank stay two', function () {
  assert.strictEqual(C.fdDuplicateIn(EXISTING, { id: 'new', type: 'fd', bank: 'HDFC Bank', fdNo: 'FD-2026-0002', principal: 200000, startDate: '2026-04-01' }), null);
});

// the form must actually consult it, before it writes, and must not overwrite anything when it matches
var forms = rd('js/app/forms.js');
check('the FD form checks for the duplicate before it saves', function () {
  var at = forms.indexOf("if (type === 'fd' && isNew && !h.renewedFrom)");
  assert.ok(at > 0, 'the guard is in the save path');
  var pushAt = forms.indexOf('S.holdings.push(h)', at);
  assert.ok(pushAt > at, 'and it runs before the holding is pushed');
  assert.ok(forms.slice(at, at + 900).indexOf('C.fdDuplicateIn(S.holdings, h)') > 0, 'it asks core for the match');
});
check('a match adds nothing and shows him the one already there', function () {
  var at = forms.indexOf("if (type === 'fd' && isNew && !h.renewedFrom)");
  var block = forms.slice(at, forms.indexOf('const i = S.holdings.findIndex', at));
  assert.ok(/return;/.test(block), 'the save stops');
  assert.ok(/openHolding\(dup\.id\)/.test(block), 'and offers the existing FD');
  assert.ok(/already in the app/.test(block), 'and says so plainly');
  assert.ok(!/S\.holdings\[i\] = h/.test(block) && !/S\.holdings\.push/.test(block), 'nothing is added or overwritten in that path');
});
check('a renewal is exempt: it is a new FD on purpose', function () {
  assert.ok(/!h\.renewedFrom/.test(forms), 'the guard skips a renewal');
});

if (fails) { console.log('\n' + fails + ' failed'); process.exit(1); }
console.log('\nall mv681 checks passed');
