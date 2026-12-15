import { expect, test } from 'vitest'
import { TICKERS, type Bars } from '../data/market'
import { battle, playableDays, rivalLoadout, validateLoadout } from './game'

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
const now = new Date('2026-12-20T12:00:00Z')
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
