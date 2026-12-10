/* node tests/mv640.test.js - 6.40: Rajiv's three phone fixes.
 *  1. drawer labels fit at phone width (no wrapping, no mid-word break, no label running over its card)
 *  2. the star is gone: the side-panel opener is a plain thin handle with the same tap target
 *  3. the dial ring glows in place instead of spinning round
 * plus the 6.40 version sync and the compatibility identifiers that must not move. */
'use strict';
var fs = require('fs'), path = require('path');
var root = path.join(__dirname, '..');
function rd(p) { return fs.readFileSync(path.join(root, p), 'utf8'); }
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }
function assert(c, m) { if (!c) throw new Error(m || 'assertion failed'); }

var late = rd('css/layout-dial.css');
var nav = rd('js/app/nav.js');
var app = rd('css/app.css');

check('1. the drawer label gets the room, and the small controls stop growing', function () {
  var m = late.match(/@media \(max-width: 480px\) \{[\s\S]*?#drawer button\[data-tab\] > span:not\(\.pin-btn\)[^}]*\}/);
  assert(m, 'the phone rule is there');
  assert(/white-space: nowrap/.test(m[0]), 'the label stays on one line');
  assert(/flex: 1 1 auto; min-width: 0/.test(m[0]), 'and takes what is left');
  assert(/#drawer \.pin-btn \{[^}]*flex: 0 0 20px; width: 20px; min-width: 20px/.test(late), 'the pin no longer grows');
  assert(/#drawer \.nav-chev, #drawer \.cz-chev \{[^}]*flex: 0 0 22px/.test(late), 'the chevron has a fixed size');
});

check('1. the All reports hint stays inside its card', function () {
  assert(/#drawer \.drawer-rp-h small \{[^}]*white-space: nowrap; overflow: hidden; text-overflow: ellipsis/.test(late), 'one line, clipped only if it ever overflows');
  assert(/#drawer \.drawer-rp-h \.grow \{ min-width: 0; \}/.test(late), 'the header can shrink around it');
  assert(nav.indexOf('= side panel</small>') < 0, 'the long hint is gone');
  assert(/volume \+' \+ \(ds\.length - 3\) \+ '</.test(nav), 'it still says how many more reports there are');
});

check('2. the star is gone and a plain handle takes its place', function () {
  assert(/html body \.side-panel \.sp-tab::before \{ content: none !important; \}/.test(late), 'the star shape is not drawn');
  assert(/html body \.side-panel \.sp-tab \{[^}]*width: 5px !important; height: 56px !important/.test(late), 'a thin handle instead');
  assert(/html body \.side-panel \.sp-tab \{[^}]*animation: none !important/.test(late), 'and it does not move');
  assert(/html body \.side-panel \.sp-tab \{[^}]*box-shadow: none !important/.test(late), 'no glow of its own');
  assert(late.indexOf('clip-path: polygon') < 0, 'no replacement ornament');
  assert(late.indexOf('\u2728') < 0 && late.indexOf('\u2605') < 0 && late.indexOf('\u2b50') < 0, 'no star character either');
});

check('2. the tap target is the same as before', function () {
  assert(/\.sp-tab::after \{ content: ''; position: absolute; inset: -12px; \}/.test(app), 'the finger target from app.css still applies');
  assert(/html body \.side-panel \.sp-tab::after \{ inset: -12px -20px !important; \}/.test(late), 'and the thin handle keeps a 45 px wide target, not a 29 px one');
  assert(/\$\('#spTab', box\)\.onclick/.test(nav), 'and tapping the handle still opens and closes the panel');
});

check('3. nothing on the screen spins any more', function () {
  var all = [app, rd('css/themes2.css'), rd('css/kits-4-21.css'), rd('css/kits-6-01.css'), rd('css/kits-6-37.css'), late].join('\n');
  var users = all.split('\n').filter(function (l) { return /animation:\s*ddSpin/.test(l); });
  assert(users.length === 0, 'ddSpin is no longer applied: ' + users.join(' | '));
  assert(/@keyframes ddGlow \{ 0%, 100% \{ opacity: \.45; \} 50% \{ opacity: 1; \} \}/.test(late), 'a soft glow replaces it');
  assert(/body\.layout-dial \.dial-disc::after[^{]*\{[^}]*animation: ddGlow 7s ease-in-out infinite/.test(late), 'on the dial ring');
  assert(/html\[data-theme="lavpill"\] body\.layout-dial \.dd-clock::after[^{]*\{[^}]*ddGlow/.test(late), 'on the Lavender Pill clock ring');
  assert(/html\[data-theme="mintarc"\] body\.layout-dial \.dial-disc::after[^{]*\{[^}]*ddGlow/.test(late), 'on the Mint Arc highlight');
  assert(!/rotate\(360deg\)/.test(late), 'no rotate keyframe is left in the dial stylesheet');
  assert(!/@keyframes ddSpin|@keyframes ddSweep/.test(late), 'the spinning and sweeping keyframes are gone');
});

check('3. reduced motion and low-end phones still switch it off', function () {
  assert(/@media \(prefers-reduced-motion: reduce\) \{ body\.layout-dial \.dial-disc::after, body\.layout-dial \.dd-clock::after \{ animation: none !important; \} \}/.test(late), 'reduced motion');
  assert(/html\.no-blur body\.layout-dial \.dial-disc::after, html\.no-blur body\.layout-dial \.dd-clock::after \{ animation: none !important; \}/.test(late), 'no-blur phones');
});

check('the identifiers that carry saved data did not move', function () {
  assert(rd('js/app.js').indexOf("var STATE_KEY = 'fp_state_v1'") > 0, 'the saved-state key');
  assert(rd('js/config.js').indexOf("DRIVE_FILE: 'dugar-portfolio.enc'") > 0, 'the Drive file name');
  assert(rd('js/secure.js').indexOf("'dugar-enc'") > 0, 'the encryption envelope tag');
  assert(rd('sw.js').indexOf("k.indexOf('b2-web-') === 0") > 0, 'the service-worker cache prefix');
  assert(rd('js/appname.js').indexOf("const DEFAULT_NAME = 'MarketPulse Pro'") > 0, 'the display name');
});

check('version 6.40 everywhere, with this build in the notes', function () {
  var v = JSON.parse(rd('version.json'));
  assert(v.version === '6.40', 'version.json');
  assert(v.history[0].version === '6.40', 'history carries it first');
  var notes = v.notes[0];
  assert(/MarketPulse Pro/.test(notes), 'the note names the app');
  assert(/star/.test(notes) && /glow/.test(notes) && /drawer/.test(notes), 'and says what changed');
  assert(rd('js/app.js').indexOf("var APP_VERSION = '6.40'") > 0, 'APP_VERSION');
  assert(rd('sw.js').indexOf("var VERSION = 'b2-web-v6.40'") > 0, 'sw.js VERSION');
  assert(rd('README.md').indexOf('# MarketPulse Pro (web app) v6.40') === 0, 'README title');
  assert(rd('README.md').indexOf('## New in 6.40') > 0, 'README release notes');
  var g = rd('UPLOAD-GUIDE.txt');
  assert(g.indexOf('MarketPulse Pro 6.40') === 0, 'UPLOAD-GUIDE header');
  assert(g.indexOf('"version": "6.40"') > 0, 'UPLOAD-GUIDE version line');
});

if (fails) { console.log('\n' + fails + ' check(s) failed'); process.exit(1); }
console.log('\nall 6.40 checks passed');
