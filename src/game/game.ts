// Game core (seam 1): pure functions, no React, no storage. Vocabulary: GLOSSARY.md.
import { TICKERS, type MarketFile } from '../data/market'

export type Rival = { id: string; holdings: Record<string, number>; other: number; short?: string }
export type Slot = { symbol: string; hp: number }
export type Loadout = { slots: Slot[]; cashHp: number }
export type Outcome = 'won' | 'lost'
// Stored in localStorage. finishAt/outcome come from evaluate(); deleted keeps a finished Battle in the record.
export type Battle = {
  id: string; rivalId: string; startDay: string; loadout: Loadout
  finishAt?: number; outcome?: Outcome; resultSeen?: boolean; deleted?: boolean
}

type Side = { fortune: number; dayPct: number; dayDollars: number; totalPct: number }
export type BattleView = {
  state: 'live' | 'won' | 'lost'
  day: number // 1 = the start day's session
  sessionDate: string
  ratio: number // your fortune / the rival's
  you: Side
  rival: Side
  slots: { symbol: string; hp: number; dayPct: number; totalPct: number; totalDollars: number }[] // incl. CASH
  log: { time: string; text: string }[] // the current session's hourly lines, oldest first
  finishAt?: number // local wall-clock ms (see localClock) of the moment Won/Lost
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

const MIN = 60_000
// Minutes after 09:30 of the open and the 7 hourly bar closes (the last bar is 15:30-16:00).
const POINTS = [0, 60, 120, 180, 240, 300, 360, 390]

/** Local wall clock in ms: the local date and time written as if UTC. The time base of battle(). */
export const localClock = (d: Date) => d.getTime() - d.getTimezoneOffset() * MIN

/**
 * Local 09:30 (wall-clock ms) of the day session `s` replays on: the next weekday after `s`, or the
 * second one east of UTC+11, where that 09:30 comes before `s` is published (22:30 UTC on its date).
 * Skipping a fixed number of weekdays keeps one session per replay day.
 * utcOffsetMin: minutes east of UTC (default: this device, now; a DST change can shift it by an hour).
 * shortcut: no US holiday calendar, so the session before a holiday replays on the holiday and the
 * day after it holds; add a holiday list if players notice.
 */
export function replayOpen(s: string, utcOffsetMin = -new Date().getTimezoneOffset()) {
  const d = new Date(`${s}T09:30:00Z`)
  for (let skip = utcOffsetMin > 11 * 60 ? 2 : 1; skip > 0;) {
    d.setUTCDate(d.getUTCDate() + 1)
    if (d.getUTCDay() % 6) skip--
  }
  return d.getTime()
}

const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' })
/** The New York date and time of a UTC instant, written as if UTC (ET wall-clock ms). DST-aware. */
const nyWall = (utcMs: number) => {
  const p = Object.fromEntries(NY.formatToParts(utcMs).map((x) => [x.type, +x.value]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) + (((utcMs % 1000) + 1000) % 1000)
}

/**
 * The market moment the screens show (ET wall-clock ms), display only: real state (evaluate, finishAt) keeps
 * the replay clock. Steps back 6 h from now until inside 09:30-16:00 ET of a session in the data; a 6 h step
 * always lands in a 6.5 h session. After 60 days back: the newest session's close.
 */
export function displayMoment(market: MarketFile, nowUtcMs: number) {
  for (let t = nowUtcMs; t > nowUtcMs - 60 * 864e5; t -= 6 * 60 * MIN) {
    const w = nyWall(t), d = new Date(w).toISOString().slice(0, 10), into = w - Date.parse(`${d}T09:30:00Z`)
    if (market.days[d] && into >= 0 && into <= 390 * MIN) return w
  }
  return Date.parse(`${Object.keys(market.days).sort().at(-1)}T16:00:00Z`)
}

const hhmm = (t: number) => new Date(t).toISOString().slice(11, 16)
const pct = (f: number) => (f >= 0 ? '+' : '−') + `${Math.abs(f * 100).toFixed(2)}%`
type Prices = Record<string, number>

/**
 * The Battle as of `localNow` (see localClock; Infinity = every session in the data fully replayed).
 * Both sides start at the rival's worth at the start day's open; your slots are bought at that open by
 * HP share and held. Session S replays on replayOpen(S) from 09:30 to 16:00, prices linearly
 * interpolated between the open and the hourly bars; before 09:30 the previous close holds, after 16:00
 * the close. Won/Lost at the first moment the smoothed ratio reaches 150% / 50% (finishAt), frozen after.
 * A ticker missing on a day holds its last price. Null while the start day is not in the market (not loadable).
 */
export function battle(market: MarketFile, rival: Rival, loadout: Loadout, startDay: string, localNow: number): BattleView | null {
  // shortcut: a start day trimmed out of the 12-month Baseline stays unloadable for good (hidden, finished ones still in the record); keep old days if Battles run that long.
  if (!market.days[startDay]) return null
  const days = Object.keys(market.days).filter((d) => d >= startDay).sort()
  const last: Prices = Object.fromEntries(Object.entries(market.days[startDay]).map(([s, b]) => [s, b[0]])) // start open
  const start = worth(rival, (s) => last[s])
  const shares = loadout.slots.map((s) => (start * s.hp) / 100 / last[s.symbol])
  const cash = (start * loadout.cashHp) / 100
  const you = (p: Prices) => loadout.slots.reduce((v, s, i) => v + shares[i] * p[s.symbol], cash)
  const them = (p: Prices) => worth(rival, (s) => p[s])
  const lerp = (a: Prices, b: Prices, f: number) => Object.fromEntries(Object.keys(b).map((s) => [s, a[s] + (b[s] - a[s]) * f]))
  const name = rival.short ?? 'Rival'

  let prev = { ...last } // prices at the previous close (the start open for day 1)
  let prices = { ...last }
  let state: BattleView['state'] = 'live'
  let finishAt: number | undefined
  let n = 0
  let log: BattleView['log'] = []
  for (const d of days) {
    const t0 = replayOpen(d)
    if (state !== 'live' || t0 - 570 * MIN > localNow) break // finished, or the replay day hasn't begun
    n++
    prev = { ...prices }
    log = []
    let lead = Math.sign(you(prices) / them(prices) - 1) // who leads (1 you, -1 the rival) at the last logged point
    let a = prices
    for (let i = 0; i < 8; i++) {
      const b = { ...a }
      for (const [s, bars] of Object.entries(market.days[d])) b[s] = bars[i]
      const from = t0 + POINTS[i ? i - 1 : 0] * MIN, to = t0 + POINTS[i] * MIN // i = 0: the overnight jump at 09:30
      // you - k * rival is linear along a segment, so the crossing point solves exactly.
      for (const [k, won] of [[1.5, true], [0.5, false]] as const) {
        const ga = you(a) - k * them(a), gb = you(b) - k * them(b)
        if (won ? gb < 0 : gb > 0) continue
        const at = from + (to - from) * (ga / (ga - gb))
        if (at > localNow) continue
        state = won ? 'won' : 'lost'
        finishAt = at
        prices = lerp(a, b, ga / (ga - gb))
        log.push({ time: hhmm(at), text: won ? `You reach 150% of ${name}'s fortune. Victory!` : `You fall to 50% of ${name}'s fortune. Defeated.` })
        break
      }
      if (state !== 'live') break
      const f = localNow >= to ? 1 : localNow <= from ? 0 : (localNow - from) / (to - from)
      prices = lerp(a, b, f)
      if (f < 1) break
      if (i === 0) log.push({ time: '09:30', text: 'The bell rings. Both loadouts are locked.' })
      else {
        const movers = [
          ...loadout.slots.map((s) => ({ who: 'Your', s: s.symbol })),
          ...Object.keys(rival.holdings).map((s) => ({ who: `${name}'s`, s })),
        ].map((m) => ({ ...m, move: b[m.s] / prev[m.s] - 1 }))
        const top = movers.sort((x, y) => Math.abs(y.move) - Math.abs(x.move))[0]
        const r = Math.sign(you(b) / them(b) - 1)
        const text = (top ? `${top.who} ${top.s} ${top.move >= 0 ? 'climbs to' : 'drops to'} ${pct(top.move)} today.` : 'All quiet.')
          + (r !== lead && r ? (r > 0 ? ' You take the lead.' : ` ${name} takes the lead.`) : '')
        log.push({ time: hhmm(to), text })
        lead = r
      }
      a = b
    }
  }
  const side = (f: (p: Prices) => number): Side => {
    const fortune = f(prices), before = f(prev)
    return { fortune, dayPct: fortune / before - 1, dayDollars: fortune - before, totalPct: fortune / start - 1 }
  }
  const y = side(you)
  return {
    state, day: Math.max(n, 1), sessionDate: days[Math.max(n, 1) - 1], ratio: y.fortune / them(prices), finishAt,
    you: y, rival: side(them),
    slots: [
      ...loadout.slots.map((s, i) => ({
        symbol: s.symbol, hp: s.hp,
        dayPct: prices[s.symbol] / prev[s.symbol] - 1,
        totalPct: prices[s.symbol] / last[s.symbol] - 1,
        totalDollars: shares[i] * (prices[s.symbol] - last[s.symbol]),
      })),
      { symbol: 'CASH', hp: loadout.cashHp, dayPct: 0, totalPct: 0, totalDollars: 0 },
    ],
    log,
  }
}

/**
 * The Battle's finish moment and outcome over all the data, as of `localNow` (see localClock): Won or Lost
 * once finishAt has passed, Live before it. A Battle already stored as finished keeps its result.
 */
export function evaluate(b: Battle, market: MarketFile, rival: Rival, localNow: number): { state: BattleView['state']; finishAt?: number; outcome?: Outcome } {
  if (b.outcome && b.finishAt! <= localNow) return { state: b.outcome, finishAt: b.finishAt, outcome: b.outcome }
  const v = battle(market, rival, b.loadout, b.startDay, Infinity)
  if (!v) return { state: 'live', finishAt: b.finishAt, outcome: b.outcome }
  if (v.state === 'live') return { state: 'live' }
  return { state: v.finishAt! <= localNow ? v.state : 'live', finishAt: v.finishAt, outcome: v.state }
}

/**
 * The Battle as the screens show it. Won/Lost (finish passed by `localNow`, see localClock): frozen at the finish.
 * Otherwise the figures at market `moment` (ET wall-clock ms, see displayMoment), still Live even past the line.
 */
export function displayedBattle(b: Battle, market: MarketFile, rival: Rival, moment: number, localNow: number) {
  if (finished(b, localNow)) return battle(market, rival, b.loadout, b.startDay, b.finishAt!)
  const d = new Date(moment).toISOString().slice(0, 10) // session d shows minute m at replayOpen(d) + m
  const v = battle(market, rival, b.loadout, b.startDay, replayOpen(d) + moment - Date.parse(`${d}T09:30:00Z`))
  return v && { ...v, state: 'live' as const }
}

/** Won and Lost counts: every Battle whose finish has passed, deleted ones included. */
export function record(battles: Battle[], localNow: number) {
  const done = battles.filter((b) => b.outcome && b.finishAt! <= localNow)
  return { won: done.filter((b) => b.outcome === 'won').length, lost: done.filter((b) => b.outcome === 'lost').length }
}

const finished = (b: Battle, localNow: number) => !!b.outcome && b.finishAt! <= localNow

/** Deleting a Live Battle drops it (no win, no loss); a finished one is flagged `deleted` so the record keeps it. */
export const deleteBattle = (battles: Battle[], id: string, localNow: number) =>
  battles.flatMap((b) => (b.id !== id ? [b] : finished(b, localNow) ? [{ ...b, deleted: true }] : []))

/** Battles still Live at localNow (not finished, not deleted), in list order. */
export const liveBattles = (battles: Battle[], localNow: number) => battles.filter((b) => !b.deleted && !finished(b, localNow))
export const MAX_LIVE = 5
export const canStart = (battles: Battle[], localNow: number) => liveBattles(battles, localNow).length < MAX_LIVE

/** Battles whose Victory/Defeated card still has to pop up: finish passed, card not dismissed. */
export const pendingResults = (battles: Battle[], localNow: number) =>
  battles.filter((b) => b.finishAt! <= localNow && !b.resultSeen).sort((a, b) => a.finishAt! - b.finishAt!)
