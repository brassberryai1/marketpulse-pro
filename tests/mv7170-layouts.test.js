/* node tests/mv7170-layouts.test.js - 7.170: focus, cockpit, and wealth layouts */
'use strict';
var assert = require('assert'), fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
var rd = function (f) { return fs.readFileSync(path.join(root, f), 'utf8'); };
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }

var IDS = ['focus', 'cockpit', 'wealth'];

check('shell.js registers focus, cockpit, and wealth in LAYOUTS and HOME_LAYOUTS', function () {
  var sh = rd('js/app/shell.js');
  var layoutsBlock = (sh.match(/var LAYOUTS = \[[\s\S]*?\];/) || [''])[0];
  var homeBlock = (sh.match(/var HOME_LAYOUTS = \[[\s\S]*?\];/) || [''])[0];
  IDS.forEach(function (id) {
    assert.ok(layoutsBlock.indexOf("'" + id + "'") >= 0, id + ' in LAYOUTS');
    assert.ok(homeBlock.indexOf("'" + id + "'") >= 0, id + ' in HOME_LAYOUTS');
  });
});

check('css/app.css defines preview and layout styles for focus, cockpit, and wealth', function () {
  var css = rd('css/app.css');
  ['.lo-focus', '.lo-cockpit', '.lo-wealth'].forEach(function (sel) {
    assert.ok(css.indexOf(sel) >= 0, sel + ' defined in css/app.css');
  });
  ['.focus-hero', '.cockpit-grid', '.wealth-stack'].forEach(function (sel) {
    assert.ok(css.indexOf(sel) >= 0, sel + ' defined in css/app.css');
  });
});

check('js/app/home.js wires focusHeroHtml, cockpitHtml, and wealthHtml into renderDashboard', function () {
  var home = rd('js/app/home.js');
  ['focusHeroHtml', 'cockpitHtml', 'wealthHtml'].forEach(function (fn) {
    assert.ok(home.indexOf('function ' + fn + '(t)') >= 0, fn + ' defined');
    assert.ok(home.indexOf(fn + '(t)') >= 0, fn + ' called');
  });
  assert.ok(home.indexOf("curLayout === 'focus'") >= 0, 'focus branch wired');
  assert.ok(home.indexOf("curLayout === 'cockpit'") >= 0, 'cockpit branch wired');
  assert.ok(home.indexOf("curLayout === 'wealth'") >= 0, 'wealth branch wired');
});

console.log(fails ? (fails + ' failed') : 'all 7.170 layout checks passed');
process.exit(fails ? 1 : 0);
