/* 6.104: Live calls - broker calls that the brokers themselves published, read once when this build was made.
 *
 * The rules this screen lives by, all of them from things he has said:
 *   - Nothing here is our opinion. Every row names the broker and the date of the call, and links the page it came
 *     from. A call without a published target shows no upside at all.
 *   - The upside is worked out here, from the target the broker published and the app's own live price. We never
 *     print the source's own upside number: that one is frozen on the day of the call and would read as today's.
 *   - No price on this device means no upside, said in words, never a zero and never a borrowed figure.
 *   - The list is a snapshot. The screen says the day it was taken, and that it refreshes with each app update.
 *   - No term and no derivatives. Neither is published by a free source, so neither is shown - see the footer.
 */
var CALLS = { data: null, err: '', filter: 'new', broker: '', busy: false, priced: 0 };

function callsLoad() {
  if (CALLS.data) return Promise.resolve(CALLS.data);
  return fetch('data/broker-calls.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (d) { CALLS.data = d; CALLS.err = ''; return d; },
      function (e) { CALLS.err = (e && e.message) || 'could not be read'; return null; });
}

// upside % from the broker's target and a price: null when either side is missing, so a blank stays blank
function callsUpside(target, price) {
  var t = +target, p = +price;
  if (!isFinite(t) || !isFinite(p) || t <= 0 || p <= 0) return null;
  return (t / p - 1) * 100;
}

function callsDays(dateStr, today) {
  var a = new Date(dateStr + 'T00:00:00'), b = new Date((today || new Date().toISOString().slice(0, 10)) + 'T00:00:00');
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

// filter: 'new' (newest 25), 'week' (last 7 days), 'month' (last 30 days), 'all'
function callsFiltered(list, filter, today) {
  var rows = (list || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
  if (filter === 'week' || filter === 'month') {
    var max = filter === 'week' ? 7 : 30;
    rows = rows.filter(function (c) { var d = callsDays(c.date, today); return d !== null && d >= 0 && d <= max; });
  } else if (filter === 'new') {
    rows = rows.slice(0, 25);
  }
  return rows;
}

function callsBrokers(list) {
  var seen = {}, out = [];
  (list || []).forEach(function (c) { if (c.broker && !seen[c.broker]) { seen[c.broker] = 1; out.push(c.broker); } });
  return out.sort();
}

function callsPrice(c) {
  if (!c.symbol) return null;
  try {
    var q = CACHE.quotes[C.yahooSymbol(c.symbol, 'NSE')];
    return (q && +q.price > 0) ? +q.price : null;
  } catch (e) { return null; }
}

function callsFmtDate(d) {
  try {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch (e) { return d; }
}

function callsFmtLong(d) {
  try {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (e) { return d; }
}

function callsRowHtml(c) {
  var price = callsPrice(c);
  var up = callsUpside(c.target, price);
  var met = (price !== null && c.target) ? price >= +c.target : false;
  var h = '<div class="cl-row">';
  h += '<div class="cl-main"><div class="cl-name">' + esc(c.stock) + (c.symbol ? ' <span class="cl-sym">' + esc(c.symbol) + '</span>' : '') + '</div>';
  h += '<div class="cl-meta">' + esc(c.broker) + ' · ' + esc(callsFmtDate(c.date)) + (c.call ? ' · ' + esc(c.call) : '') + '</div>';
  var bits = [];
  if (c.target) bits.push('target ' + C.fmtINR(+c.target, 2));
  if (c.priceAtCall) bits.push('was ' + C.fmtINR(+c.priceAtCall, 2) + ' when the call was made');
  h += '<div class="cl-nums">' + esc(bits.join(' · ') || 'no target published') + '</div>';
  h += '<div class="cl-src">from ' + (c.url
    ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.src) + '</a>'
    : esc(c.src)) + '</div></div>';
  if (up === null) {
    h += '<div class="cl-up none"><span>upside</span><b>' + (c.target ? (price === null ? 'no price here' : '—') : 'no target') + '</b></div>';
  } else {
    h += '<div class="cl-up ' + (up >= 0 ? 'pos' : 'neg') + '"><span>upside</span><b>' + (up >= 0 ? '+' : '') + up.toFixed(1) + '%</b>'
      + '<i>' + esc(price !== null ? 'now ' + C.fmtINR(price, 2) : '') + '</i></div>';
  }
  h += '</div>';
  if (met) h += '<div class="cl-met">target met at the price on this device</div>';
  return h;
}

function callsChips() {
  var defs = [['new', 'Newest'], ['week', 'This week'], ['month', 'This month'], ['all', 'All']];
  return defs.map(function (d) {
    return '<button type="button" class="cl-chip' + (CALLS.filter === d[0] ? ' on' : '') + '" data-clfilter="' + d[0] + '">' + esc(d[1]) + '</button>';
  }).join('');
}

function callsDraw(main) {
  var d = CALLS.data;
  if (!d) {
    main.innerHTML = '<div class="card"><b>Live calls</b><div class="hint">' + esc(CALLS.err
      ? 'The calls list could not be read (' + CALLS.err + '). Nothing else is affected.'
      : 'Reading the calls list…') + '</div></div>';
    return;
  }
  var list = d.calls || [];
  var rows = callsFiltered(list, CALLS.filter, d.asOf);
  if (CALLS.broker) rows = rows.filter(function (c) { return c.broker === CALLS.broker; });
  var withTarget = list.filter(function (c) { return c.target; }).length;
  var brokers = callsBrokers(list);
  var x = '<div class="card cl-head"><b>Live calls</b>'
    + '<div class="hint">' + esc('Broker calls that the brokers published themselves. Every row names the firm and the date, and the upside is worked out here from the target they published and the price on this device. Nothing on this screen is our own opinion.') + '</div>'
    + '<div class="cl-cov">' + esc(list.length + ' calls · ' + brokers.length + ' brokers · ' + withTarget + ' with a published target') + '</div>'
    + '<div class="cl-cov">' + esc('List taken on ' + callsFmtLong(d.asOf) + ' and refreshed with each app update. Newest call: ' + (list[0] ? callsFmtLong(list[0].date) : '—') + '.') + '</div>'
    + '<div class="cl-filters">' + callsChips() + '</div>'
    + '<div class="cl-brokers">' + ['<button type="button" class="cl-chip' + (CALLS.broker ? '' : ' on') + '" data-clbroker="">All brokers</button>']
      .concat(brokers.map(function (b) { return '<button type="button" class="cl-chip' + (CALLS.broker === b ? ' on' : '') + '" data-clbroker="' + esc(b) + '">' + esc(b) + '</button>'; })).join('') + '</div>'
    + '</div>';

  if (!rows.length) {
    x += '<div class="card"><div class="hint">' + esc('No call in this filter. ' + (CALLS.broker ? 'Try All brokers, or ' : '') + 'the list covers ' + list.length + ' calls taken on ' + callsFmtLong(d.asOf) + '.') + '</div></div>';
  } else {
    x += '<div class="card cl-list">' + rows.map(callsRowHtml).join('') + '</div>';
  }

  var noPrice = rows.filter(function (c) { return c.target && callsPrice(c) === null; }).length;
  x += '<div class="card"><div class="hint">' + esc('What this screen does not have, and why: it carries no long term, mid term or short term filter, because the free sources that publish these calls do not publish a holding period, and a term would then be our word on another firm\'s call. It carries no derivatives calls, because no free source publishes those with a date and a target.') + '</div>'
    + (noPrice ? '<div class="hint mt">' + esc(noPrice + ' of these ' + rows.length + ' have no live price on this device yet, so their upside is left blank rather than borrowed from a website.') + '</div>' : '')
    + '<div class="hint mt">' + esc('Read from ' + (d.sources || []).map(function (s) { return s.name; }).join(' and ') + ' when this build was made.') + '</div></div>';

  main.innerHTML = x;
  Array.prototype.forEach.call(main.querySelectorAll('[data-clfilter]'), function (b) {
    b.onclick = function () { CALLS.filter = b.getAttribute('data-clfilter'); callsDraw(main); };
  });
  Array.prototype.forEach.call(main.querySelectorAll('[data-clbroker]'), function (b) {
    b.onclick = function () { CALLS.broker = b.getAttribute('data-clbroker'); callsDraw(main); };
  });
}

function renderCalls(main) {
  main = main || document.getElementById('main');
  if (!main) return;
  callsDraw(main);
  callsLoad().then(function () {
    callsDraw(main);
    // ask the app's own price loader for the symbols on screen, then paint again; a failure just leaves them blank
    var rows = callsFiltered((CALLS.data && CALLS.data.calls) || [], CALLS.filter, CALLS.data && CALLS.data.asOf);
    if (CALLS.broker) rows = rows.filter(function (c) { return c.broker === CALLS.broker; });
    var syms = rows.filter(function (c) { return c.symbol && callsPrice(c) === null; }).map(function (c) { return c.symbol; });
    syms = syms.filter(function (s, i) { return syms.indexOf(s) === i; }).slice(0, 40);
    if (!syms.length || typeof fetchQuotesWeb !== 'function') return;
    fetchQuotesWeb(syms.map(function (s) { return C.yahooSymbol(s, 'NSE'); })).then(function () {
      callsDraw(main);
    }, function () { });
  });
}
