import { expect, test } from 'vitest'
import { TICKERS, type Bars } from '../data/market'
import { battle as battleOrNull, canStart, replayOpen, deleteBattle, evaluate, liveBattles, pendingResults, playableDays, record, rivalLoadout, validateLoadout } from './game'

// The fixtures below always hold the start day, so the view is never null.
const battle = (...a: Parameters<typeof battleOrNull>) => battleOrNull(...a)!
const near = (a: number, b: number, eps = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(eps)
const flat = (p: number): Bars => [p, p, p, p, p, p, p, p]
// One trading day with every ticker flat at 1, then overrides.
const day = (over: Record<string, Bars | undefined> = {}) => {
  const d: Record<string, Bars> = Object.fromEntries(TICKERS.map((t) => [t, flat(1)]))
  for (const [t, b] of Object.entries(over)) if (b) d[t] = b; else delete d[t]
  return d
}

test('rivalLoadout weights the stock by shares x open price against the fixed other (Shield)', () => {
  const musk = { id: 'musk', holdings: { TSLA: 715e6 }, other: 400e9 }
  const market = { days: { '2026-12-14': day({ TSLA: [400, 410, 1, 1, 1, 1, 1, 1] }) } }
  const r = rivalLoadout(musk, market, '2026-12-14')
  near(r.worth, 686e9, 1)
  expect(r.slots.map((s) => s.symbol)).toEqual(['TSLA'])
  near(r.slots[0].weight, 286 / 686)
  near(r.shield, 400 / 686)
})

test('playableDays lists, oldest first, only days where all 20 tickers have data', () => {
  const market = { days: { '2026-12-14': day(), '2026-12-11': day(), '2026-12-10': day({ NVDA: undefined }) } }
  expect(playableDays(market)).toEqual(['2026-12-11', '2026-12-14'])
})

test('validateLoadout accepts up to 5 distinct slots plus Cash summing to 100 in steps of 5', () => {
  const s = (symbol: string, hp: number) => ({ symbol, hp })
  expect(validateLoadout({ slots: [s('NVDA', 50), s('AMD', 25)], cashHp: 25 })).toBeNull()
  expect(validateLoadout({ slots: [], cashHp: 100 })).toBeNull()
  expect(validateLoadout({ slots: ['NVDA', 'AMD', 'PLTR', 'GLD', 'SPY', 'QQQ'].map((t) => s(t, 15)), cashHp: 10 })).toMatch(/5/)
  expect(validateLoadout({ slots: [s('NVDA', 50), s('NVDA', 50)], cashHp: 0 })).toMatch(/twice/)
  expect(validateLoadout({ slots: [s('NVDA', 47)], cashHp: 53 })).toMatch(/5/)
  expect(validateLoadout({ slots: [s('NVDA', 50)], cashHp: 45 })).toMatch(/100/)
  expect(validateLoadout({ slots: [s('XYZ', 50)], cashHp: 50 })).toMatch(/XYZ/)
})

// Rival: 1 TSLA share + 100 other; worth 200 at the start open (TSLA 100).
// You: 50 HP NVDA (open 10 -> 10 shares) + 50 HP Cash.
const rival = { id: 'r', holdings: { TSLA: 1 }, other: 100 }
const loadout = { slots: [{ symbol: 'NVDA', hp: 50 }], cashHp: 50 }
const now = Date.UTC(2026, 11, 20, 12) // local wall clock (Sun Dec 20 noon): every session so far has replayed
const d1 = day({ TSLA: flat(100), NVDA: flat(10) })

test('battle is Live part-way, with day number, ratio and day/total moves for both sides', () => {
  const market = { days: { '2026-12-14': d1, '2026-12-15': day({ TSLA: flat(100), NVDA: [10, 11, 11, 11, 11, 11, 11, 12] }) } }
  const b = battle(market, rival, loadout, '2026-12-14', now)
  expect(b.state).toBe('live')
  expect(b.day).toBe(2)
  expect(b.sessionDate).toBe('2026-12-15')
  near(b.ratio, 1.1)
  near(b.you.fortune, 220)
  near(b.you.dayPct, 0.1)
  near(b.you.dayDollars, 20)
  near(b.you.totalPct, 0.1)
  near(b.rival.fortune, 200)
  near(b.rival.dayPct, 0)
  const cash = b.slots.find((s) => s.symbol === 'CASH')!
  near(cash.totalDollars, 0)
  near(cash.totalPct, 0)
  const nvda = b.slots.find((s) => s.symbol === 'NVDA')!
  near(nvda.totalPct, 0.2)
  near(nvda.dayPct, 0.2)
  near(b.slots.reduce((t, s) => t + s.totalDollars, 0), b.you.fortune - 200)
})

test('battle is Won at the first bar where the ratio reaches 1.5 and stays frozen there', () => {
  const market = { days: { '2026-12-14': d1, '2026-12-15': day({ TSLA: flat(100), NVDA: [10, 15, 20, 30, 5, 5, 5, 5] }), '2026-12-16': day({ TSLA: flat(100), NVDA: flat(5) }) } }
  const b = battle(market, rival, loadout, '2026-12-14', now)
  expect(b.state).toBe('won')
  expect(b.day).toBe(2)
  near(b.ratio, 1.5)
  near(b.you.fortune, 300)
})

test('battle is Lost at the first bar where the ratio falls to 0.5', () => {
  const market = { days: { '2026-12-14': d1, '2026-12-15': day({ TSLA: [100, 200, 300, 400, 100, 100, 100, 100], NVDA: flat(10) }) } }
  const b = battle(market, rival, loadout, '2026-12-14', now)
  expect(b.state).toBe('lost')
  near(b.ratio, 0.5)
  near(b.rival.fortune, 400)
})

test('a ticker missing on a day holds its last price', () => {
  const market = { days: { '2026-12-14': day({ TSLA: flat(100), NVDA: [10, 10, 10, 10, 10, 10, 10, 12] }), '2026-12-15': day({ NVDA: undefined, TSLA: flat(100) }) } }
  const b = battle(market, rival, loadout, '2026-12-14', now)
  expect(b.day).toBe(2)
  near(b.you.fortune, 220)
  near(b.you.dayPct, 0)
})

// Local wall clock in ms (local fields written as UTC), the time base battle() reads.
const at = (day: number, h: number, m = 0) => Date.UTC(2026, 11, day, h, m)

test('a session replays on the next weekday: previous close before 09:30, smoothed during, close after 16:00', () => {
  const market = { days: { '2026-12-14': day({ TSLA: flat(100), NVDA: [10, 12, 12, 12, 12, 12, 12, 14] }) } }
  const view = (t: number) => battle(market, rival, loadout, '2026-12-14', t) // Mon Dec 14 replays Tue Dec 15
  const pre = view(at(15, 9, 0))
  expect([pre.state, pre.day, pre.sessionDate]).toEqual(['live', 1, '2026-12-14'])
  near(pre.you.fortune, 200)
  near(pre.you.dayPct, 0)
  near(view(at(15, 10, 0)).you.fortune, 210) // halfway from the open (10) to the 10:30 bar (12)
  near(view(at(15, 15, 45)).you.fortune, 230) // halfway from the 15:30 bar (12) to the 16:00 close (14)
  near(view(at(15, 17, 0)).you.fortune, 240)
  near(view(at(15, 17, 0)).you.dayDollars, 40)
})

test('a value halfway between two hourly bars is halfway between their prices, to the second', () => {
  const market = { days: { '2026-12-14': day({ TSLA: flat(100), NVDA: [10, 10, 10, 16, 10, 10, 10, 10] }) } }
  const b = battle(market, rival, loadout, '2026-12-14', at(15, 11, 30) + 20 * 60_000 + 30_000) // 11:50:30
  near(b.slots[0].dayPct, (10 + 6 * (20.5 / 60)) / 10 - 1)
})

test('day N is the Nth session from the start day; a past start day catches up at once', () => {
  const market = { days: {
    '2026-12-11': day({ TSLA: flat(100), NVDA: flat(10) }), // Fri, replays Mon
    '2026-12-14': day({ TSLA: flat(100), NVDA: [10, 10, 10, 10, 10, 10, 10, 11] }), // Mon, replays Tue
    '2026-12-15': day({ TSLA: flat(100), NVDA: [11, 11, 11, 11, 11, 11, 11, 13] }), // Tue, replays Wed
  } }
  const view = (t: number) => battle(market, rival, loadout, '2026-12-11', t)
  expect([view(at(12, 12)).day, view(at(12, 12)).sessionDate]).toEqual([1, '2026-12-11']) // Sat: day 1 not yet replayed
  const caught = view(at(16, 8)) // Wed before the open: days 1 and 2 counted, day 3 at the previous close
  expect([caught.day, caught.sessionDate]).toEqual([3, '2026-12-15'])
  near(caught.you.fortune, 210)
  near(caught.you.dayPct, 0)
  const after = view(at(17, 8)) // Thu: no newer session yet, day 3 holds its close
  expect(after.day).toBe(3)
  near(after.you.fortune, 230)
})

test('the finish moment is found on the smoothed curve, and battle() read at finishAt is on the line', () => {
  const market = { days: { '2026-12-14': d1, '2026-12-15': day({ TSLA: flat(100), NVDA: [10, 15, 18, 22, 5, 5, 5, 5] }) } }
  const finishAt = at(16, 12) // NVDA 20 = ratio 1.5, halfway from the 11:30 bar to the 12:30 bar of Tue's replay on Wed
  expect(battle(market, rival, loadout, '2026-12-14', finishAt - 1000).state).toBe('live')
  const b = battle(market, rival, loadout, '2026-12-14', finishAt)
  expect([b.state, b.finishAt]).toEqual(['won', finishAt])
  near(b.ratio, 1.5)
  expect(battle(market, rival, loadout, '2026-12-14', Infinity).finishAt).toBe(finishAt)
})

test('the battle log has the bell and one line per hourly bar replayed so far', () => {
  const market = { days: { '2026-12-14': day({ TSLA: flat(100), NVDA: [10, 9, 12, 12, 12, 12, 12, 12] }) } }
  const b = battle({ ...market }, { ...rival, short: 'Musk' }, loadout, '2026-12-14', at(15, 12))
  expect(b.log.map((l) => l.time)).toEqual(['09:30', '10:30', '11:30'])
  expect(b.log[1].text).toMatch(/Your NVDA .*−10\.00%.*Musk takes the lead/)
  expect(b.log[2].text).toMatch(/Your NVDA .*\+20\.00%.*You take the lead/)
})

// Won at local Wed Dec 16 12:00 (Tue's session replayed on Wed), as in the finish-moment test above.
const winning = { days: { '2026-12-14': d1, '2026-12-15': day({ TSLA: flat(100), NVDA: [10, 15, 18, 22, 5, 5, 5, 5] }) } }
const saved = { id: 'b', rivalId: 'r', startDay: '2026-12-14', loadout }

test('evaluate: a finishAt in the past means Won or Lost now', () => {
  expect(evaluate(saved, winning, rival, at(17, 8))).toEqual({ state: 'won', outcome: 'won', finishAt: at(16, 12) })
  const losing = { days: { '2026-12-14': d1, '2026-12-15': day({ TSLA: [100, 200, 300, 400, 100, 100, 100, 100], NVDA: flat(10) }) } }
  expect(evaluate(saved, losing, rival, at(17, 8))).toMatchObject({ state: 'lost', outcome: 'lost' })
})

test('evaluate: a finishAt later today means Live until then', () => {
  expect(evaluate(saved, winning, rival, at(16, 10))).toEqual({ state: 'live', outcome: 'won', finishAt: at(16, 12) })
})

test('evaluate: no line crossed in the data means Live with no finishAt', () => {
  expect(evaluate(saved, { days: { '2026-12-14': d1 } }, rival, at(17, 8))).toEqual({ state: 'live' })
})

test('a finished Battle stays Won or Lost even if later data would change it', () => {
  const won = { ...saved, finishAt: at(16, 12), outcome: 'won' as const }
  expect(evaluate(won, { days: { '2026-12-14': d1 } }, rival, at(17, 8))).toEqual({ state: 'won', outcome: 'won', finishAt: at(16, 12) })
})

test('the damage report at the finish sums to the total gain', () => {
  const b = battle(winning, rival, { slots: [{ symbol: 'NVDA', hp: 50 }, { symbol: 'AMD', hp: 20 }], cashHp: 30 }, '2026-12-14', Infinity)
  expect(b.state).toBe('won')
  near(b.slots.reduce((t, s) => t + s.totalDollars, 0), b.you.fortune - 200)
})

test('the record counts Won and Lost Battles, including deleted finished ones, once their finish has passed', () => {
  const now = at(17, 8)
  const list = [
    { ...saved, outcome: 'won' as const, finishAt: at(16, 12) },
    { ...saved, outcome: 'won' as const, finishAt: at(16, 12), deleted: true },
    { ...saved, outcome: 'lost' as const, finishAt: at(15, 12) },
    { ...saved, outcome: 'lost' as const, finishAt: at(18, 12) }, // still Live until Fri
    saved,
  ]
  expect(record(list, now)).toEqual({ won: 2, lost: 1 })
})

test('deleting a Live Battle drops it and it counts as neither a win nor a loss', () => {
  const now = at(17, 8)
  const list = [{ ...saved, id: 'a', outcome: 'won' as const, finishAt: at(18, 12) }, { ...saved, id: 'b' }]
  const after = deleteBattle(list, 'a', now)
  expect(after.map((b) => b.id)).toEqual(['b'])
  expect(record(after, at(19, 8))).toEqual({ won: 0, lost: 0 })
})

test('deleting a finished Battle keeps it in the record', () => {
  const now = at(17, 8)
  const list = [{ ...saved, id: 'a', outcome: 'lost' as const, finishAt: at(16, 12) }]
  const after = deleteBattle(list, 'a', now)
  expect(after).toMatchObject([{ id: 'a', deleted: true }])
  expect(record(after, now)).toEqual({ won: 0, lost: 1 })
})

test('at most 5 Battles can be Live; finished and deleted ones do not count', () => {
  const now = at(17, 8)
  const live = ['1', '2', '3', '4', '5'].map((id) => ({ ...saved, id }))
  const won = { ...saved, id: 'w', outcome: 'won' as const, finishAt: at(16, 12) }
  expect(canStart(live.slice(0, 4), now)).toBe(true)
  expect(canStart(live, now)).toBe(false)
  expect(liveBattles([...live, won], now).map((b) => b.id)).toEqual(['1', '2', '3', '4', '5'])
  expect(canStart([...live.slice(0, 4), won], now)).toBe(true)
  // Works again once one finishes (its finishAt passes) or is deleted.
  const finishing = [...live.slice(0, 4), { ...saved, id: '5', outcome: 'won' as const, finishAt: at(17, 12) }]
  expect(canStart(finishing, now)).toBe(false)
  expect(canStart(finishing, at(17, 13))).toBe(true)
  expect(canStart(deleteBattle(live, '3', now), now)).toBe(true)
})

test('a Battle that finished while the app was closed has a result card waiting', () => {
  const done = { ...saved, outcome: 'won' as const, finishAt: at(16, 12) }
  expect(pendingResults([saved, done], at(17, 8))).toEqual([done])
})

test('no card once it was dismissed, nor before the finish moment', () => {
  const seen = { ...saved, outcome: 'won' as const, finishAt: at(16, 12), resultSeen: true }
  const later = { ...saved, outcome: 'lost' as const, finishAt: at(18, 12) }
  expect(pendingResults([seen, later], at(17, 8))).toEqual([])
})

test('several waiting cards come in finish order', () => {
  const a = { ...saved, id: 'a', outcome: 'won' as const, finishAt: at(16, 12) }
  const b = { ...saved, id: 'b', outcome: 'lost' as const, finishAt: at(15, 12) }
  const c = { ...saved, id: 'c', outcome: 'won' as const, finishAt: at(17, 8) }
  expect(pendingResults([a, b, c], at(17, 8)).map((x) => x.id)).toEqual(['b', 'a', 'c'])
})

test('a Battle whose start day is not in the market yet is not loadable: no view, and evaluate keeps what was stored', () => {
  const baselineOnly = { days: { '2026-12-11': d1 } } // the Delta with Dec 14 has not been merged
  expect(battleOrNull(baselineOnly, rival, loadout, '2026-12-14', at(17, 8))).toBeNull()
  expect(evaluate(saved, baselineOnly, rival, at(16, 10))).toEqual({ state: 'live' })
  const pending = { ...saved, finishAt: at(16, 12), outcome: 'won' as const } // finish still ahead
  expect(evaluate(pending, baselineOnly, rival, at(16, 10))).toEqual({ state: 'live', outcome: 'won', finishAt: at(16, 12) })
})

test('a session never replays before it is published (22:30 UTC on its date), one replay day per session', () => {
  const open = (s: string, utcOffsetMin: number) => new Date(replayOpen(s, utcOffsetMin)).toISOString().slice(0, 16)
  // New York (UTC-5): published 17:30 the same day, replays the next weekday.
  expect(open('2026-12-14', -300)).toBe('2026-12-15T09:30')
  expect(open('2026-12-18', -300)).toBe('2026-12-21T09:30')
  // Auckland (UTC+13): Mon is published Tue 11:30 local, after Tue's bell, so every session replays 2 weekdays on.
  expect(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map((s) => open(s, 780))).toEqual(
    ['2026-12-16T09:30', '2026-12-17T09:30', '2026-12-18T09:30', '2026-12-21T09:30', '2026-12-22T09:30'])
  // Sydney (UTC+11): published exactly at 09:30 local, not before it.
  expect(open('2026-12-14', 660)).toBe('2026-12-15T09:30')
})
