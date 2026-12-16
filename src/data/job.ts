import type { MarketFile } from './market.ts'

// Merge new bars (a re-fetched day replaces the stored one, per ticker), then split by month:
// the 12 completed months before today's month go to the Baseline, today's month to the Delta.
export function update(baseline: MarketFile, delta: MarketFile, newBars: MarketFile, today: string) {
  if (Object.keys(newBars.days).length === 0) return { baseline, delta }
  const all = { ...baseline.days, ...delta.days }
  for (const [d, t] of Object.entries(newBars.days)) all[d] = { ...all[d], ...t }
  const month = today.slice(0, 7)
  const [y, m] = month.split('-').map(Number)
  const from = `${y - 1}-${String(m).padStart(2, '0')}` // 12 months before today's month
  const pick = (keep: (d: string) => boolean) =>
    ({ days: Object.fromEntries(Object.entries(all).filter(([d]) => keep(d)).sort(([a], [b]) => a.localeCompare(b))) })
  return {
    baseline: pick((d) => d >= from && d < month),
    delta: pick((d) => d.startsWith(month)),
  }
}

// The part of Yahoo's /v8/finance/chart response (interval=1h) we read.
export type Chart = {
  timestamp?: number[]
  indicators: { quote: { open?: (number | null)[]; close?: (number | null)[] }[] }
}

const nyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
function ny(ms: number) {
  const p = Object.fromEntries(nyFormat.formatToParts(ms).map((x) => [x.type, x.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }
}
const round = (x: number) => Math.round(x * 100) / 100
const OPEN = 9 * 60 + 30
const CLOSE = 16 * 60

// One ticker's chart -> { NY date: [open, 7 hourly closes] }, completed sessions only.
// Each bar goes in its hour slot by start time (a half day's 13:00 bar fills the 12:30 slot).
// Holes: an empty slot takes the previous close (before any data: the first known open), so a
// half day stays flat after its bell. A day with no usable bar is left out.
export function parseChart(chart: Chart, now: Date): Record<string, number[]> {
  const { open = [], close = [] } = chart.indicators.quote[0]
  const today = ny(now.getTime())
  const days: Record<string, { open?: number; closes: (number | undefined)[] }> = {}
  chart.timestamp?.forEach((t, i) => {
    const { date, min } = ny(t * 1000)
    const o = open[i], c = close[i]
    if (min >= CLOSE || o == null || c == null) return // 16:00 tick bar of the latest day, or a hole
    if (date > today.date || (date === today.date && today.min < CLOSE)) return // session not over yet
    const day = (days[date] ??= { closes: [] })
    day.open ??= o
    day.closes[Math.min(6, Math.floor((min - OPEN) / 60))] = c
  })
  const out: Record<string, number[]> = {}
  for (const [date, { open, closes }] of Object.entries(days)) {
    let last = open!
    out[date] = [open!, ...Array.from({ length: 7 }, (_, i) => (last = closes[i] ?? last))].map(round)
  }
  return out
}
