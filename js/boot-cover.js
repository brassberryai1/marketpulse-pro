/* MarketPulse Pro · splash cover updater, splash title reveal, and service worker registration
 * Extracted from inline <body> scripts in index.html so CSP can disallow 'unsafe-inline' in script-src. */
(function () {
  'use strict';
  var o = window.__cover;
  var splash = document.getElementById('splash');
  var pic = splash && splash.querySelector('picture');
  if (o && o.id !== 'orig' && pic) {
    var s = pic.querySelectorAll('source'), img = pic.querySelector('img');
    if (o.pd) {
      s.forEach(function (n) { n.remove(); });
      var wide = matchMedia('(min-width: 700px) and (min-aspect-ratio: 1/1)').matches;
      img.src = wide ? o.wd : o.pd;
    } else {
      s[0].srcset = o.w + '.webp';
      s[1].srcset = o.w + '.jpg';
      s[2].srcset = o.p + '.webp';
      img.src = o.p + '.jpg';
    }
  }

  try {
    var h = JSON.parse(localStorage.getItem('fp_ui_hint') || 'null') || {}, el = document.getElementById('splashTitle');
    if (el) {
      var clean = function (v, d) {
        v = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
        v = Array.from(v).slice(0, 30).join('').trim();
        return v || d;
      };
      var name = clean(h.appName === 'MarketView' ? '' : h.appName, 'MarketPulse Pro'), sub = clean(h.appSub === 'Dugar Family' ? '' : h.appSub, 'Portfolio tracker'), i = 0, total = Array.from(name + sub).length;
      var fill = function (line, text, fitAt) {
        line.textContent = '';
        text.split(' ').forEach(function (w, wi) {
          if (wi) line.appendChild(document.createTextNode(' '));
          var cw = document.createElement('span'); cw.className = 'cw';
          Array.from(w).forEach(function (c) {
            var sp = document.createElement('span');
            sp.style.setProperty('--i', i++);
            sp.textContent = c;
            cw.appendChild(sp);
          });
          line.appendChild(cw);
        });
        var n = Array.from(text).length;
        line.style.setProperty('--fit', n > fitAt ? Math.max(0.5, fitAt / n).toFixed(3) : 1);
      };
      if (name !== 'MarketPulse Pro' || sub !== 'Portfolio tracker') {
        fill(el.querySelector('.splash-l1'), name, 12);
        fill(el.querySelector('.splash-l2'), sub, 14);
      }
      if (total > 22) el.style.setProperty('--step', Math.round(70 * 22 / total) + 'ms');
      el.setAttribute('aria-label', name + ' · ' + sub);
    }
  } catch (e) { }

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function (e) {
        console.warn('SW registration failed', e);
      });
    });
  }
})();
