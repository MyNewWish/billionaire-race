// Fetches daily closes (2 years) and the latest price for every ticker in data/tickers.json
// from Yahoo's public chart API (no key), aligns them on one trading calendar, and writes
// data/market.json. Run by .github/workflows/data.yml every 15 minutes in US market hours.
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const tickers = JSON.parse(await readFile(new URL('data/tickers.json', root), 'utf8'));
const RANGE = process.env.RANGE || '2y';

async function chart(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${RANGE}&interval=1d`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (billionaire-race data job)' } });
    if (res.ok) return (await res.json()).chart.result[0];
    if (attempt >= 4) throw new Error(`${symbol}: HTTP ${res.status}`);
    await new Promise(r => setTimeout(r, 1000 * 2 ** attempt));
  }
}

// New York calendar date of a unix timestamp, as YYYY-MM-DD.
const nyDate = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t * 1000));

const raw = {};
for (const t of tickers) {
  const r = await chart(t.symbol);
  const byDate = {};
  r.timestamp.forEach((ts, i) => {
    const c = r.indicators.quote[0].close[i];
    if (c != null) byDate[nyDate(ts)] = c;
  });
  raw[t.symbol] = { byDate, last: r.meta.regularMarketPrice, lastTime: r.meta.regularMarketTime };
  process.stdout.write(`${t.symbol} `);
}

// The calendar is every date on which the reference index (SPY) traded.
const dates = Object.keys(raw.SPY.byDate).sort();
const round = x => Math.round(x * 10000) / 10000;
const out = { updated: new Date().toISOString(), source: 'Yahoo Finance chart API, daily closes', dates, tickers: {} };
for (const t of tickers) {
  const { byDate, last, lastTime } = raw[t.symbol];
  let prev = null;
  // Forward-fill a missing day; before the first trade the price is null (not tradable yet).
  const closes = dates.map(d => (prev = byDate[d] ?? prev) == null ? null : round(prev));
  out.tickers[t.symbol] = { name: t.name, closes, last: round(last), lastTime };
}
await writeFile(new URL('data/market.json', root), JSON.stringify(out));
console.log(`\nwrote ${dates.length} days x ${tickers.length} tickers, ${dates[0]} .. ${dates.at(-1)}`);
