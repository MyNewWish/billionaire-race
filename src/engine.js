// Pure game logic: no DOM, no storage. Prices come from data/market.json, rivals from data/rivals.json.
// A match is plain JSON so it can live in localStorage and be replayed from its trades.

/** New York date (YYYY-MM-DD) of the newest live quote: "today" for a live match. */
export function liveDate(market) {
  const t = Math.max(...Object.values(market.tickers).map(x => x.lastTime || 0));
  const d = t ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t * 1000)) : '';
  return d > market.dates.at(-1) ? d : market.dates.at(-1);
}

/** Index of a YYYY-MM-DD date in the market calendar, or -1. */
export const dayIndex = (market, date) => market.dates.indexOf(date);

/**
 * Price of a ticker on day i. Day i past the last close (i === dates.length) means "now":
 * the latest quote. Returns null before the ticker first traded.
 */
export function price(market, sym, i) {
  const t = market.tickers[sym];
  if (!t) return null;
  if (i >= market.dates.length) return t.last ?? t.closes.at(-1);
  return t.closes[Math.max(0, i)];
}

/** A rival's modeled worth on day i: public holdings at that day's price, plus the fixed private part. */
export function rivalWorth(rival, market, i) {
  let v = rival.other || 0;
  for (const [sym, n] of Object.entries(rival.holdings)) v += n * (price(market, sym, i) ?? 0);
  return v;
}

/** Per-holding change of a rival's worth from day a to day b, largest swing first. */
export function rivalMoves(rival, market, a, b) {
  return Object.entries(rival.holdings)
    .map(([sym, n]) => {
      const p0 = price(market, sym, a), p1 = price(market, sym, b);
      return { sym, pct: p0 ? p1 / p0 - 1 : 0, dollars: n * (p1 - p0) };
    })
    .sort((x, y) => Math.abs(y.dollars) - Math.abs(x.dollars));
}

/**
 * Start a match. mode 'live' starts today and moves with real prices as the data refreshes;
 * mode 'replay' (time machine) starts on a past date and the player steps through history.
 */
export function newMatch(rival, market, { mode = 'live', startDate } = {}) {
  const last = market.dates.length - 1;
  const start = mode === 'live' ? market.dates[last] : startDate;
  const si = dayIndex(market, start);
  if (si < 0) throw new Error(`no market data for ${start}`);
  // In live mode the stake is today's worth at the latest quote; in replay, at that day's close.
  const at = mode === 'live' ? market.dates.length : si;
  const cash = rivalWorth(rival, market, at); // exact, so copying their bet is an exact tie
  return {
    id: `${rival.id}-${mode}-${start}`,
    rivalId: rival.id, mode, start, cursor: start,
    startCash: cash, cash, positions: {}, trades: [], createdAt: Date.now(),
  };
}

/** The day index a match is "at": for live, now (past the last close); for replay, its cursor. */
export const nowIndex = (match, market) =>
  match.mode === 'live' ? market.dates.length : dayIndex(market, match.cursor);

export function worth(match, market, i = nowIndex(match, market)) {
  let v = match.cash;
  for (const [sym, n] of Object.entries(match.positions)) v += n * (price(market, sym, i) ?? 0);
  return v;
}

/**
 * Buy or sell `dollars` worth of a ticker at the match's current price. Fractional shares,
 * no fees, no slippage (issue 18, decision 7). Selling more than you hold sells everything.
 * Returns the trade, or throws with a message meant for the player.
 */
export function trade(match, market, sym, side, dollars) {
  if (match.finished) throw new Error('This match is over. Start a new one.');
  const i = nowIndex(match, market);
  const p = price(market, sym, i);
  if (!p) throw new Error(`${sym} has no price on this day.`);
  if (!(dollars > 0)) throw new Error('Enter an amount above $0.');
  const held = match.positions[sym] || 0;
  let shares;
  if (side === 'buy') {
    if (dollars > match.cash + 0.005) throw new Error('Not enough cash for that.');
    dollars = Math.min(dollars, match.cash);
    shares = dollars / p;
    match.cash -= dollars;
    match.positions[sym] = held + shares;
  } else {
    if (!held) throw new Error(`You don't own any ${sym}.`);
    shares = Math.min(held, dollars / p);
    if (held - shares < 1e-9 * held || (held - shares) * p < 1) shares = held; // don't leave dust
    match.cash += shares * p;
    const left = held - shares;
    if (left > 0) match.positions[sym] = left; else delete match.positions[sym];
  }
  // A live trade is dated by the latest quote's New York day, which may be newer than the last close.
  const date = i >= market.dates.length ? liveDate(market) : market.dates[i];
  const t = { date, at: Date.now(), sym, side, shares, price: p };
  match.trades.push(t);
  return t;
}

/** Put the whole stake in the rival's own mix: public holdings in proportion, the private part kept as cash. */
export function mirror(match, market, rival) {
  sellAll(match, market);
  const i = nowIndex(match, market);
  const total = rivalWorth(rival, market, i);
  const stake = match.cash;
  const buys = Object.entries(rival.holdings).map(([sym, n]) => [sym, stake * n * price(market, sym, i) / total]);
  for (const [sym, dollars] of buys) trade(match, market, sym, 'buy', dollars);
}

export function sellAll(match, market) {
  for (const sym of Object.keys(match.positions)) trade(match, market, sym, 'sell', Infinity);
}

/** Replay (time machine) only: move the cursor forward n trading days. Finishes at the last close. */
export function advance(match, market, n = 1) {
  if (match.mode !== 'replay' || match.finished) return match;
  const i = Math.min(dayIndex(market, match.cursor) + n, market.dates.length - 1);
  match.cursor = market.dates[i];
  if (i === market.dates.length - 1) match.finished = true;
  return match;
}

/**
 * Daily series from the match start to now: your worth (rebuilt from trades) and the rival's.
 * Live matches end with a "now" point at the latest quote.
 */
export function series(match, market, rival) {
  const si = dayIndex(market, match.start);
  const end = nowIndex(match, market);
  const trades = [...match.trades].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.at - b.at));
  let k = 0, cash = match.startCash; const pos = {};
  const applyUpTo = date => {
    for (; k < trades.length && trades[k].date <= date; k++) {
      const t = trades[k], v = t.shares * t.price, sgn = t.side === 'buy' ? 1 : -1;
      cash -= sgn * v; pos[t.sym] = (pos[t.sym] || 0) + sgn * t.shares;
    }
  };
  const valueAt = i => Object.entries(pos).reduce((v, [s, n]) => v + n * (price(market, s, i) ?? 0), cash);
  const out = [];
  for (let i = si; i <= Math.min(end, market.dates.length - 1); i++) {
    applyUpTo(market.dates[i]);
    out.push({ date: market.dates[i], you: valueAt(i), rival: rivalWorth(rival, market, i) });
  }
  if (end >= market.dates.length) {
    applyUpTo('9999');
    out.push({ date: 'now', you: valueAt(end), rival: rivalWorth(rival, market, end) });
  }
  return out;
}

/** Score card: gap in dollars, both returns, and who is ahead. */
export function score(match, market, rival) {
  const i = nowIndex(match, market);
  const si = dayIndex(market, match.start);
  const startAt = match.mode === 'live' ? null : si;
  const you = worth(match, market, i);
  const them = rivalWorth(rival, market, i);
  const themStart = startAt == null ? match.startCash : rivalWorth(rival, market, startAt);
  return {
    you, them, gap: you - them,
    youPct: you / match.startCash - 1,
    themPct: them / themStart - 1,
    ahead: you >= them,
    days: (match.mode === 'live' ? market.dates.length - 1 : i) - si,
  };
}

/** Achievements earned by a match. Each: id, title, how it was earned. */
export function achievements(match, market, rival) {
  const s = score(match, market, rival);
  const ser = series(match, market, rival);
  const held = new Set(match.trades.filter(t => t.side === 'buy').map(t => t.sym));
  const list = [];
  if (match.trades.length) list.push({ id: 'first-trade', title: 'First trade', how: 'Made a trade' });
  if (ser.some(p => p.you > p.rival)) list.push({ id: 'took-lead', title: 'Took the lead', how: `Got ahead of ${rival.short} at least once` });
  if (s.ahead && s.days >= 5) list.push({ id: 'held-lead', title: 'Still ahead', how: `Ahead of ${rival.short} after 5+ trading days` });
  if (held.size >= 5) list.push({ id: 'spread', title: 'Spread it out', how: 'Owned 5 or more different stocks' });
  if (s.ahead && held.size >= 5 && match.finished) list.push({ id: 'beat-the-bet', title: 'Beat the big bet', how: `Beat ${rival.short}'s concentrated bet with a spread-out portfolio` });
  if (s.gap > 1e9) list.push({ id: 'billion-up', title: 'A billion up', how: `Ahead of ${rival.short} by more than $1B` });
  return list;
}
