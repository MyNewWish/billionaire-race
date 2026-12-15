import type { MarketFile } from './market'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>
export const DELTA_URL = 'https://raw.githubusercontent.com/MyNewWish/billionaire-race/data/delta.json'

type Fetch = (url: string) => Promise<Response>

// The most recent data job run (22:30 or 06:00 UTC) at or before now.
function latestRun(now: Date): Date {
  const day = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const h = 3600_000
  return new Date([day + 22.5 * h, day + 6 * h, day - 1.5 * h].find((t) => t <= now.getTime())!)
}

const nyParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
})

// New York date (YYYY-MM-DD) of the last weekday session closed (16:00 NY) at or before t.
// shortcut: US market holidays count as sessions, so the day after one shows Out of sync until the next session's data lands; add a holiday list if that annoys players.
function lastSession(t: Date): string {
  const p = Object.fromEntries(nyParts.formatToParts(t).map((x) => [x.type, x.value]))
  const d = new Date(`${p.year}-${p.month}-${p.day}T00:00:00Z`)
  if (Number(p.hour) < 16) d.setUTCDate(d.getUTCDate() - 1)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export async function sync(bundledBaseline: MarketFile, fetch: Fetch, storage: Storage, now: Date) {
  let failed = false
  const lastFetch = storage.getItem('lastFetch')
  if (!lastFetch || new Date(lastFetch) < latestRun(now)) {
    try {
      const res = await fetch(DELTA_URL)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const body = await res.json()
      if (typeof body?.days !== 'object' || body.days === null) throw new Error('not a market file')
      storage.setItem('delta', JSON.stringify(body))
      storage.setItem('lastFetch', now.toISOString())
    } catch {
      failed = true
    }
  }
  const delta: MarketFile = JSON.parse(storage.getItem('delta') ?? '{"days":{}}')
  const market: MarketFile = { days: { ...bundledBaseline.days, ...delta.days } }
  const newest = Object.keys(market.days).sort().at(-1) ?? ''
  // Expect only what the latest scheduled run could have fetched, so the gap between the close and the run isn't flagged.
  return { market, outOfSync: failed || newest < lastSession(latestRun(now)) }
}
