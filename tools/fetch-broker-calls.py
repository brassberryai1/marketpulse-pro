#!/usr/bin/env python3
"""6.104: collect free, public broker calls for the Live Calls screen.

Sources (both public pages, no account, no key):
  - Trendlyne broker research, buy list, paged
  - Moneycontrol broker research table

Only facts are kept: broker, call date, stock, target, price when the call was made, and the page it came from.
No report text is copied. Nothing here computes upside: the app does that from its own live price, so a stale
website number can never be shown as today's.
"""
import re, json, subprocess, sys, datetime, collections, os

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
MONTHS = {m: i for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], 1)}
MONTHS_FULL = {m: i for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july',
                                           'august', 'september', 'october', 'november', 'december'], 1)}


def get(url):
    r = subprocess.run(['curl', '-s', '-L', '--max-time', '25', '-A', UA, url], capture_output=True, text=True)
    return r.stdout or ''


def clean(s):
    s = re.sub(r'<[^>]+>', ' ', s or '')
    s = s.replace('&nbsp;', ' ').replace('&amp;', '&').replace('&#39;', "'")
    return re.sub(r'\s+', ' ', s).strip()


def num(s):
    s = clean(s).replace(',', '').replace('%', '').replace('\u20b9', '').strip()
    m = re.match(r'^-?\d+(\.\d+)?$', s)
    return float(s) if m else None


def iso_from_dmy(s):
    m = re.match(r'(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})', clean(s))
    if not m:
        return None
    return '%s-%02d-%02d' % (m.group(3), MONTHS[m.group(2).lower()], int(m.group(1)))


def iso_from_dm(s, year):
    m = re.match(r'(\d{1,2}) ([A-Za-z]+)', clean(s))
    if not m:
        return None
    mi = MONTHS_FULL.get(m.group(2).lower()) or MONTHS.get(m.group(2).lower()[:3])
    if not mi:
        return None
    return '%s-%02d-%02d' % (year, mi, int(m.group(1)))


def trendlyne(pages=10):
    out, seen = [], set()
    for p in range(1, pages + 1):
        url = 'https://trendlyne.com/research-reports/buy/' if p == 1 else 'https://trendlyne.com/research-reports/buy/?page=%d' % p
        h = get(url)
        if not h:
            print('  trendlyne page %d: empty' % p, file=sys.stderr)
            continue
        rows = re.findall(r'<tr[^>]*>(.*?)</tr>', h, re.S)
        got = 0
        for r in rows:
            cells = [clean(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', r, re.S)]
            if len(cells) < 9:
                continue
            date = iso_from_dmy(cells[1])
            if not date:
                continue
            stock, broker = cells[2], re.sub(r'\s*(Target|Reco)$', '', cells[3]).strip()
            ltp, target = num(cells[4]), num(cells[5])
            call = cells[8] if len(cells) > 8 else ''
            key = (broker.lower(), stock.lower(), date, target)
            if not stock or not broker or key in seen:
                continue
            seen.add(key)
            out.append({'broker': broker, 'date': date, 'stock': stock, 'call': call or 'Buy',
                        'target': target, 'priceAtCall': ltp, 'src': 'Trendlyne',
                        'url': 'https://trendlyne.com/research-reports/buy/'})
            got += 1
        print('  trendlyne page %d: %d rows' % (p, got), file=sys.stderr)
        if not got:
            break
    return out


def moneycontrol():
    url = 'https://www.moneycontrol.com/broker-research/myStocksAll/'
    h = get(url)
    if not h:
        print('  moneycontrol: empty', file=sys.stderr)
        return []
    year = datetime.date.today().year
    out, seen = [], set()
    for r in re.findall(r'<tr[^>]*>(.*?)</tr>', h, re.S):
        cells = [clean(c) for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', r, re.S)]
        if len(cells) < 8:
            continue
        date = iso_from_dm(cells[0], year)
        if not date:
            continue
        stock, broker, call = cells[1], cells[2], cells[3]
        price_at, target = num(cells[4]), num(cells[6])
        key = (broker.lower(), stock.lower(), date, target)
        if not stock or not broker or key in seen:
            continue
        seen.add(key)
        out.append({'broker': broker, 'date': date, 'stock': stock, 'call': call or 'BUY',
                    'target': target, 'priceAtCall': price_at, 'src': 'Moneycontrol', 'url': url})
    print('  moneycontrol: %d rows' % len(out), file=sys.stderr)
    return out


BROKER_TAIL = re.compile(r'\s+(reco|rec|limited|ltd\.?|inc\.?|global financial services|institutional equities|'
                         r'capital markets ltd\.?|capital markets|financial services|securities ltd\.?)$', re.I)


def broker_name(s):
    """One house, one name: the two sites label the same firm differently."""
    n = clean(s)
    while True:
        m = BROKER_TAIL.search(n)
        if not m:
            break
        n = n[:m.start()].strip()
    fix = {'emkay': 'Emkay', 'icici securities': 'ICICI Securities', 'icici direct': 'ICICI Direct',
           'prabhudas lilladher': 'Prabhudas Lilladher', 'bob capital markets': 'BOB Capital Markets',
           'idbi capital': 'IDBI Capital', 'axis direct': 'Axis Direct', 'motilal oswal': 'Motilal Oswal',
           'invest4edu': 'invest4Edu', 'anand rathi': 'Anand Rathi', 'ventura': 'Ventura',
           'sushil finance': 'Sushil Finance', 'joindre capital services': 'Joindre Capital Services',
           'choice institutional equities': 'Choice Institutional Equities'}
    return fix.get(n.lower(), n)


def norm(s):
    s = (s or '').lower()
    s = re.sub(r'\b(ltd|limited|co|company|corp|corporation|india|industries|the)\b', ' ', s)
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def master():
    """Name -> NSE symbol, from the instrument list the app already carries."""
    path = os.path.join(os.path.dirname(__file__), '..', 'data', 'stock-codes.csv')
    rows = []
    with open(path, encoding='utf-8', errors='replace') as f:
        for i, line in enumerate(f):
            if i == 0:
                continue
            parts = line.rstrip('\n').split(',')
            if len(parts) < 2:
                continue
            name, sym = parts[0], parts[1].strip()
            if not sym:
                continue
            k = norm(name)
            if k:
                rows.append((k, set(k.split()), sym))
    return rows


def resolve(rows, stock):
    """Broker page's stock name -> the NSE symbol the app prices. Every token must appear in the instrument's own
    name and the shortest match wins, so 'Adani Ports' finds ADANIPORTS. No match means no symbol, and the screen
    shows no upside for that row rather than a guess."""
    q = set(norm(stock).split())
    if not q:
        return None
    best = None
    for k, toks, sym in rows:
        if q <= toks and (best is None or len(k) < best[0]):
            best = (len(k), sym)
    if best:
        return best[1]
    if len(q) > 1:
        q2 = q - {sorted(q)[-1]}
        for k, toks, sym in rows:
            if q2 and q2 <= toks and (best is None or len(k) < best[0]):
                best = (len(k), sym)
    return best[1] if best else None


def main():
    print('fetching', file=sys.stderr)
    calls = trendlyne(10) + moneycontrol()
    rows = master()
    unresolved = []
    for c in calls:
        c['broker'] = broker_name(c['broker'])
    dedup, order = {}, []
    for c in calls:
        k = (c['broker'].lower(), norm(c['stock']), c['date'])
        if k in dedup:
            if c.get('target') and not dedup[k].get('target'):
                dedup[k] = c
            continue
        dedup[k] = c
        order.append(k)
    calls = [dedup[k] for k in order]
    cutoff = (datetime.date.today() - datetime.timedelta(days=45)).isoformat()
    calls = [c for c in calls if c['date'] >= cutoff]
    for c in calls:
        c['symbol'] = resolve(rows, c['stock'])
        if not c['symbol']:
            unresolved.append(c['stock'])
    # newest first, then broker
    calls.sort(key=lambda c: (c['date'], c['broker']), reverse=True)
    payload = {
        'asOf': datetime.date.today().isoformat(),
        'builtAt': datetime.datetime.now().isoformat(timespec='seconds'),
        'sources': [{'name': 'Trendlyne', 'url': 'https://trendlyne.com/research-reports/buy/'},
                    {'name': 'Moneycontrol', 'url': 'https://www.moneycontrol.com/broker-research/myStocksAll/'}],
        'note': ('Free public broker research pages, read once when this build was made. Broker, date, target and the '
                 'price on the day of the call are as published; the upside is worked out in the app from its own '
                 'live price. No term or horizon is published by these sources, so none is shown.'),
        'calls': calls,
    }
    out = os.path.join(os.path.dirname(__file__), '..', 'data', 'broker-calls.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
    brokers = collections.Counter(c['broker'] for c in calls)
    with_target = sum(1 for c in calls if c['target'])
    print('calls %d, brokers %d, with target %d, symbol resolved %d' %
          (len(calls), len(brokers), with_target, sum(1 for c in calls if c['symbol'])), file=sys.stderr)
    print('brokers: %s' % brokers.most_common(), file=sys.stderr)
    if unresolved:
        print('unresolved names (%d): %s' % (len(unresolved), sorted(set(unresolved))[:12]), file=sys.stderr)
    print('written %s' % os.path.abspath(out), file=sys.stderr)


if __name__ == '__main__':
    main()
