// Game core (seam 1): pure functions, no React, no storage. Vocabulary: GLOSSARY.md.
import { TICKERS, type MarketFile } from '../data/market'

export type Rival = { id: string; holdings: Record<string, number>; other: number }
export type Slot = { symbol: string; hp: number }
export type Loadout = { slots: Slot[]; cashHp: number }
export type Battle = { id: string; rivalId: string; startDay: string; loadout: Loadout }

type Side = { fortune: number; dayPct: number; dayDollars: number; totalPct: number }
export type BattleView = {
  state: 'live' | 'won' | 'lost'
  day: number // 1 = the start day's session
  sessionDate: string
  ratio: number // your fortune / the rival's
  you: Side
  rival: Side
  slots: { symbol: string; hp: number; dayPct: number; totalPct: number; totalDollars: number }[] // incl. CASH
  log: string[]
}

const worth = (rival: Rival, price: (s: string) => number) =>
  Object.entries(rival.holdings).reduce((v, [s, n]) => v + n * price(s), rival.other)

/** The rival's worth at the open of `day`, split into stock weights and the Shield (fractions summing to 1). */
export function rivalLoadout(rival: Rival, market: MarketFile, day: string) {
  const open = (s: string) => market.days[day][s][0]
  const total = worth(rival, open)
  return {
    worth: total,
    slots: Object.entries(rival.holdings).map(([symbol, n]) => ({ symbol, weight: (n * open(symbol)) / total })),
    shield: rival.other / total,
  }
}

/** Start days, oldest first: only days where all 20 tickers have data. */
export const playableDays = (market: MarketFile) =>
  Object.keys(market.days).filter((d) => TICKERS.every((t) => market.days[d][t])).sort()

/** The first problem with a loadout, or null if it is valid. */
export function validateLoadout({ slots, cashHp }: Loadout): string | null {
  if (slots.length > 5) return 'At most 5 stock slots'
  const syms = slots.map((s) => s.symbol)
  const unknown = syms.find((s) => !TICKERS.includes(s))
  if (unknown) return `Unknown stock ${unknown}`
  if (new Set(syms).size !== syms.length) return 'A stock is equipped twice'
  const hps = [...slots.map((s) => s.hp), cashHp]
  if (hps.some((hp) => hp < 0 || hp % 5 !== 0)) return 'HP goes in steps of 5'
  const total = hps.reduce((a, b) => a + b, 0)
  if (total !== 100) return `HP adds up to ${total}, not 100`
  return null
}

/**
 * The Battle as of `now`. Both sides start at the rival's worth at the start day's open; your slots are
 * bought at that open by HP share and held. Won/Lost at the first bar crossing 150% / 50%, frozen after.
 * A ticker missing on a day holds its last price.
 * shortcut: ignores `now` and counts every session in the data at its close, without smoothing; #7 adds
 * the one-day-late local clock mapping, smoothing and ticking.
 */
export function battle(market: MarketFile, rival: Rival, loadout: Loadout, startDay: string, now: Date): BattleView {
  void now
  const days = Object.keys(market.days).filter((d) => d >= startDay).sort()
  const last: Record<string, number> = Object.fromEntries(Object.entries(market.days[startDay]).map(([s, b]) => [s, b[0]])) // start open
  const start = worth(rival, (s) => last[s])
  const shares = loadout.slots.map((s) => (start * s.hp) / 100 / last[s.symbol])
  const cash = (start * loadout.cashHp) / 100
  const you = (p: Record<string, number>) => loadout.slots.reduce((v, s, i) => v + shares[i] * p[s.symbol], cash)

  let prev = { ...last } // prices at the previous close (the start open for day 1)
  let prices = { ...last }
  let state: BattleView['state'] = 'live'
  let n = 0
  for (const d of days) {
    prev = { ...prices }
    n++
    for (let i = 0; i < 8 && state === 'live'; i++) {
      for (const [s, b] of Object.entries(market.days[d])) prices[s] = b[i]
      const r = you(prices) / worth(rival, (s) => prices[s])
      if (r >= 1.5) state = 'won'
      else if (r <= 0.5) state = 'lost'
    }
    if (state !== 'live') break
  }
  const side = (f: (p: Record<string, number>) => number): Side => {
    const fortune = f(prices), before = f(prev)
    return { fortune, dayPct: fortune / before - 1, dayDollars: fortune - before, totalPct: fortune / start - 1 }
  }
  const y = side(you)
  return {
    state, day: n, sessionDate: days[n - 1], ratio: y.fortune / worth(rival, (s) => prices[s]),
    you: y, rival: side((p) => worth(rival, (s) => p[s])),
    slots: [
      ...loadout.slots.map((s, i) => ({
        symbol: s.symbol, hp: s.hp,
        dayPct: prices[s.symbol] / prev[s.symbol] - 1,
        totalPct: prices[s.symbol] / last[s.symbol] - 1,
        totalDollars: shares[i] * (prices[s.symbol] - last[s.symbol]),
      })),
      { symbol: 'CASH', hp: loadout.cashHp, dayPct: 0, totalPct: 0, totalDollars: 0 },
    ],
    log: [],
  }
}
