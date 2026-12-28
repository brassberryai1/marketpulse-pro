/* MarketPulse Pro · 7.186: a holding card that says what it is worth and what it cost, on one screen.
 *
 * He sent a card from another app on 28 Dec with "Sab is type ke chaye" - the same shape for every class he holds. Four
 * lines per holding: symbol with the overall gain; ATP (average cost) beside LTP (last price) with today's percentage;
 * shares or units beside today's gain; then a hairline and invested beside current value. Green with an up arrow when
 * it is up, red with a down arrow when it is down, and the dots beside the symbol stay.
 *
 * Every figure is one the app already holds for the row - no new arithmetic, no derived guess. A row without a price
 * shows a dash for LTP and for today, a row without a cost shows a dash for ATP and for the overall gain rather than a
 * fake 100%, and a mutual fund says Units where a share says Shares and NAV where a share says LTP.
 *
 * Layout only: this replaces the row markup on phone widths, nothing else. The list, its order, its filters and every
 * figure underneath are the same objects the table and the desktop row already use. */
'use strict';
(function () {
  var PHONE = '(max-width: 699px)';
  function phone() { try { return !!(window.matchMedia && window.matchMedia(PHONE).matches); } catch (e) { return false; } }
  function inr(v) { try { return C.fmtINR(v, 0); } catch (e) { return String(v); } }
  function inr2(v) { try { return C.fmtINR(v); } catch (e) { return String(v); } }
  function pct(v) { try { return C.fmtPct(v); } catch (e) { return String(v); } }
  function klass(n) { return (isFinite(n) && n > 0) ? 'gain' : ((isFinite(n) && n < 0) ? 'loss' : ''); }
  function arrow(n) { return (isFinite(n) && n > 0) ? '↑ ' : ((isFinite(n) && n < 0) ? '↓ ' : ''); }
  // the arrow already carries the direction, so the amount carries no second plus sign
  function signed(n) { return (isFinite(n) && n < 0 ? '−' : '') + inr(Math.abs(n)); }

  function card(r) {
    if (!r) return '';
    var ac = (C && C.assetClass) ? C.assetClass(r.h) : r.type;
    var isMf = ac === 'mf';
    var isStock = ac === 'stock';
    var isMetal = ac === 'sgb';
    var m = r.m || {};
    var h = r.h || {};
    var price = m.hasPrice ? +m.price : NaN;
    var units = isStock ? +h.qty : (isMf ? +(h.units || h.qty) : (+h.units || +h.qty || 0));
    var avg = isStock ? +h.avgPrice : (units > 0 && +r.invested > 0 ? +r.invested / units : +h.avgPrice || 0);
    var dayKnown = m.hasPrice && m.dayKnown !== false && isFinite(r.dayChange);
    var val = (isStock && h.position === 'short') ? m.marketValue : r.value;
    // a holding with nothing invested has no cost to measure a gain against: it says so instead of showing ₹0 (0.00%)
    var pnlKnown = isFinite(r.pnl) && +r.invested > 0;
    var sym = isStock ? (C.stockLabel ? C.stockLabel(h) : h.symbol) : (r.name || '');
    var dot = (typeof memberDot === 'function') ? memberDot(r.memberId) : '';

    // line 1: the symbol, its dots, and the overall gain or loss
    var ov = pnlKnown
      ? '<span class="hc-ov ' + klass(r.pnl) + '">' + arrow(r.pnl) + signed(r.pnl) + ' (' + pct(r.pnlPct) + ')</span>'
      : '<span class="hc-ov muted" title="This holding has no saved cost, so there is no gain to show against one">no cost saved</span>';
    // line 2: average cost, last price with today's percentage
    var atp = avg > 0 ? inr2(avg) : '—';
    var ltpTxt = m.hasPrice ? (isMf ? C.fmtNum(price, 4) : inr2(price)) : '—';
    var ltpPct = dayKnown ? ' <i class="' + klass(r.dayChangePct) + '">(' + pct(r.dayChangePct) + ')</i>' : '';
    // line 3: shares or units, today's gain
    var qtyLbl = isStock ? 'Shares' : (isMetal ? 'Grams' : (units ? 'Units' : ''));
    var dayTxt = dayKnown
      ? '<b class="' + klass(r.dayChange) + '">' + arrow(r.dayChange) + signed(r.dayChange) + ' (' + pct(r.dayChangePct) + ')</b>'
      : '<b class="muted">—</b>';
    var qtyTxt = qtyLbl ? '<span>' + qtyLbl + ' ' + (isFinite(units) ? C.fmtNum(units, isStock ? 0 : 3) : '—') + '</span>' : '<span></span>';
    return '<div class="hcard" data-id="' + esc(r.id) + '">'
      + '<div class="hc-l1"><b class="hc-sym">' + esc(sym) + '</b>' + (dot ? ' ' + dot : '') + ov + '</div>'
      + '<div class="hc-l2"><span class="hc-k">' + (isMf ? 'ATP' : 'ATP') + ' ' + atp + '</span><span class="hc-k">' + (isMf ? 'NAV' : 'LTP') + ' ' + ltpTxt + ltpPct + '</span></div>'
      + '<div class="hc-l3">' + qtyTxt + '<span class="hc-k">Today\'s gain ' + dayTxt + '</span></div>'
      + '<div class="hc-l4"><span>Invested ' + inr(r.invested) + '</span><span>Current ' + (isFinite(val) ? inr(val) : '—') + '</span></div>'
      + '</div>';
  }

  // installed only on phone widths; the desktop row and every table stay exactly as they are
  var base = window.rowHtml;
  if (typeof base === 'function') {
    window.rowHtml = function (r, mode) {
      try {
        // every class he holds gets the card: equity, mutual funds, SGB and bonds. A fixed deposit keeps its own row,
        // which carries its rate and maturity - a card that hid those would be a worse screen, not a better one.
        var ac = r ? ((C && C.assetClass) ? C.assetClass(r.h) : r.type) : '';
        if (phone() && mode !== 'day' && r && (ac === 'stock' || ac === 'mf' || ac === 'sgb' || ac === 'bond')) {
          var h = card(r);
          if (typeof isinFlag === 'function') h = isinFlag(h, r.h);
          return h;
        }
      } catch (e) { }
      return base.apply(this, arguments);
    };
  }
  window.HoldCard = { html: card, phone: phone };
})();
