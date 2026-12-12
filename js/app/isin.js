/* MarketPulse Pro · fill a holding's ISIN from the exchange list (js/stocklist.js), 6.77
 *
 * Why: the Screener and the fundamentals read a company by ISIN. A broker CSV has no ISIN column, so an import used to
 * leave every holding without one and the Screener had nothing to work on.
 *
 * Rules:
 *  - the list is the one that already ships with the app (data/stock-list.json) and refreshes weekly, so this needs no
 *    network of its own and works on a phone with no signal;
 *  - a match is exact on the NSE symbol, the BSE ticker, the BSE scrip code or an ISIN - never on a name, never fuzzy;
 *  - one exact match is written; no match or two different companies is left blank, and the holding says why.
 */
'use strict';
var ISIN_JOB = null;

function isinMissing() {
  return (S.holdings || []).filter(h => { return (h.type === 'stock' || h.type === 'other') && !C.isIsin(String(h.isin || '')); });
}

// one holding -> { isin, why }. Never guesses.
function isinForHolding(SL, h) {
  if (!SL || !h) return { isin: '', why: 'noList' };
  const tries = [];
  const sym = C.normIsinSym(h.symbol);
  if (sym) tries.push(sym);
  if (h.bseCode) tries.push(String(h.bseCode).trim());
  const tick = C.normIsinSym(h.symbol);
  if (tick && tick !== sym) tries.push(tick);
  const found = [];
  tries.forEach(k => {
    const c = SL.info(k);
    if (c && /^IN[A-Z0-9]{9}\d$/.test(String(c.isin || '')) && found.indexOf(c.isin) < 0) found.push(c.isin);
  });
  if (found.length === 1) return { isin: found[0], why: '' };
  if (found.length > 1) return { isin: '', why: 'ambiguous' };
  return { isin: '', why: (tries.length ? 'noMatch' : 'noSymbol') };
}

function isinApply(SL, opts) {
  opts = opts || {};
  const list = isinMissing();
  if (!list.length) return { filled: 0, left: 0, rows: [] };
  let filled = 0;
  const left = [];
  doChange('Fill ISINs', () => {
    list.forEach(h => {
      const r = isinForHolding(SL, h);
      if (r.isin) { h.isin = r.isin; delete h.isinWhy; filled++; }
      else { h.isinWhy = r.why; left.push(h); }
    });
  }, (filled ? `ISIN filled for ${filled} holding${(filled === 1 ? '' : 's')}` : 'No ISIN could be matched') + (left.length ? ` · ${left.length} left blank` : ''));
  return { filled: filled, left: left.length, rows: left };
}

// runs after an import (and from the Holdings button). quiet: no toast while it loads.
function fillIsinsFlow(opts) {
  opts = opts || {};
  if (ISIN_JOB) return ISIN_JOB;
  const list = isinMissing();
  if (!list.length) { if (!opts.quiet) toast('Every holding already has an ISIN'); return Promise.resolve({ filled: 0, left: 0, rows: [] }); }
  if (!window.StockList || !window.StockList.load) { if (!opts.quiet) toast('The exchange list is not available on this build'); return Promise.resolve({ filled: 0, left: list.length, rows: [] }); }
  if (!opts.quiet) toast(`Looking up ISINs for ${list.length} holding${(list.length === 1 ? '' : 's')}…`);
  ISIN_JOB = window.StockList.load().then(SL => {
    const res = isinApply(SL, opts);
    ISIN_JOB = null;
    if (opts.report !== false) {
      if (res.filled && res.left) toast(`ISIN filled for ${res.filled} · ${res.left} left blank (the holding says why)`);
      else if (!res.filled && res.left) toast(`${res.left} holding${(res.left === 1 ? '' : 's')} could not be matched to an exchange listing`);
    }
    return res;
  }).catch(e => {
    ISIN_JOB = null;
    if (!opts.quiet) toast('Could not read the exchange list: ' + ((e && e.message) || 'no connection'));
    return { filled: 0, left: list.length, rows: [], error: true };
  });
  return ISIN_JOB;
}
