import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';

const market = {
  dates: ['2026-01-02', '2026-01-05', '2026-01-06', '2026-01-07'],
  tickers: {
    TSLA: { closes: [100, 110, 90, 120], last: 125, lastTime: Date.UTC(2026, 0, 8, 15) / 1000 },
    SPY: { closes: [500, 505, 510, 515], last: 520, lastTime: Date.UTC(2026, 0, 8, 15) / 1000 },
    NEW: { closes: [null, null, 10, 12], last: 12, lastTime: 0 },
  },
};
const rival = { id: 'r', short: 'Rival', holdings: { TSLA: 1e9 }, other: 50e9 };
const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('rival worth is holdings at price plus the fixed private part', () => {
  near(E.rivalWorth(rival, market, 0), 150e9);
  near(E.rivalWorth(rival, market, 4), 175e9); // index past the last close = live quote
});

test('a replay match starts with the rival worth that day and holds still in cash', () => {
  const m = E.newMatch(rival, market, { mode: 'replay', startDate: '2026-01-02' });
  near(m.startCash, 150e9);
  E.advance(m, market, 1);
  near(E.worth(m, market), 150e9);
  const s = E.score(m, market, rival);
  assert.equal(s.ahead, false); // rival went to 160B
  near(s.themPct, 160 / 150 - 1);
});

test('mirror ties the rival exactly, all the way through', () => {
  const m = E.newMatch(rival, market, { mode: 'replay', startDate: '2026-01-02' });
  E.mirror(m, market, rival);
  for (const p of (E.advance(m, market, 3), E.series(m, market, rival))) near(p.you, p.rival);
  assert.equal(m.finished, true);
});

test('buying the dip beats the rival', () => {
  const m = E.newMatch(rival, market, { mode: 'replay', startDate: '2026-01-02' });
  E.advance(m, market, 2); // TSLA at 90
  E.trade(m, market, 'TSLA', 'buy', m.cash);
  E.advance(m, market, 1); // 120
  const s = E.score(m, market, rival);
  near(s.you, 200e9);
  assert.ok(s.ahead && s.gap > 0);
  const ser = E.series(m, market, rival);
  assert.equal(ser.length, 4);
  near(ser[2].you, 150e9); near(ser[3].you, 200e9);
});

test('trades refuse bad input and selling everything leaves no dust', () => {
  const m = E.newMatch(rival, market, { mode: 'replay', startDate: '2026-01-02' });
  assert.throws(() => E.trade(m, market, 'TSLA', 'buy', m.cash * 2), /Not enough cash/);
  assert.throws(() => E.trade(m, market, 'TSLA', 'sell', 10), /don't own/);
  assert.throws(() => E.trade(m, market, 'NEW', 'buy', 10), /no price/);
  E.trade(m, market, 'TSLA', 'buy', 1000);
  E.trade(m, market, 'TSLA', 'sell', 999.9999);
  assert.deepEqual(m.positions, {});
  near(m.cash, m.startCash);
});

test('live match: trades fill at the latest quote and are dated by the quote day', () => {
  const m = E.newMatch(rival, market, { mode: 'live' });
  near(m.startCash, 175e9);
  const t = E.trade(m, market, 'SPY', 'buy', 52e9);
  assert.equal(t.price, 520);
  assert.equal(t.date, '2026-01-08');
  const ser = E.series(m, market, rival);
  assert.equal(ser.at(-1).date, 'now');
  near(ser.at(-1).you, 175e9);
  // the 01-07 close point is before the trade, so all cash
  near(ser[0].you, 175e9);
});

test('advance stops at the last day and the match is then closed to trading', () => {
  const m = E.newMatch(rival, market, { mode: 'replay', startDate: '2026-01-05' });
  E.advance(m, market, 99);
  assert.equal(m.cursor, '2026-01-07');
  assert.throws(() => E.trade(m, market, 'TSLA', 'buy', 1), /over/);
});

test('achievements', () => {
  const m = E.newMatch(rival, market, { mode: 'replay', startDate: '2026-01-02' });
  assert.deepEqual(E.achievements(m, market, rival), []);
  E.advance(m, market, 2);
  E.trade(m, market, 'TSLA', 'buy', m.cash);
  E.advance(m, market, 1);
  const ids = E.achievements(m, market, rival).map(a => a.id);
  assert.ok(ids.includes('first-trade') && ids.includes('took-lead') && ids.includes('billion-up'));
});

test('real data files are consistent', async () => {
  const { readFile } = await import('node:fs/promises');
  const real = JSON.parse(await readFile(new URL('../data/market.json', import.meta.url)));
  const rivals = JSON.parse(await readFile(new URL('../data/rivals.json', import.meta.url))).rivals;
  for (const t of Object.values(real.tickers)) assert.equal(t.closes.length, real.dates.length);
  for (const r of rivals) {
    for (const s of Object.keys(r.holdings)) assert.ok(real.tickers[s], `${r.id} holds ${s}, which is not fetched`);
    assert.ok(E.rivalWorth(r, real, real.dates.length) > 50e9);
  }
});

test('a live match that copies the rival is an exact tie', () => {
  const m = E.newMatch(rival, market, { mode: 'live' });
  E.mirror(m, market, rival);
  near(E.score(m, market, rival).gap, 0, 1e-12);
});
