import { expect, test } from 'vitest'
import { cachedMarket, sync } from './sync'

const bars = (p: number) => [p, p, p, p, p, p, p, p]
const baseline = { days: { '2026-11-30': { SPY: bars(1) } } }

function memoryStorage(items: Record<string, string> = {}) {
  return {
    items,
    getItem: (k: string) => items[k] ?? null,
    setItem: (k: string, v: string) => { items[k] = v },
  }
}

function fakeFetch(body: unknown, ok = true) {
  const calls: string[] = []
  const f = async (url: string) => {
    calls.push(url)
    return { ok, json: async () => body } as Response
  }
  return Object.assign(f, { calls })
}

const failingFetch = async () => { throw new Error('offline') }

test('no fetch when lastFetch is after the latest scheduled run, cached Delta is merged', async () => {
  // Tue 2026-12-15 12:00 UTC: latest run was 06:00 UTC today.
  const storage = memoryStorage({
    delta: JSON.stringify({ days: { '2026-12-14': { SPY: bars(2) } } }),
    lastFetch: '2026-12-15T06:05:00.000Z',
  })
  const fetch = fakeFetch({ days: {} })
  const { market, outOfSync } = await sync(baseline, fetch, storage, new Date('2026-12-15T12:00:00Z'))
  expect(fetch.calls).toEqual([])
  expect(market.days).toEqual({ '2026-11-30': { SPY: bars(1) }, '2026-12-14': { SPY: bars(2) } })
  expect(outOfSync).toBe(false)
})

test('fetches the Delta and stores it with lastFetch when lastFetch is before the latest run', async () => {
  // Tue 2026-12-15 23:00 UTC: the 22:30 run happened after the 06:05 fetch.
  const storage = memoryStorage({ delta: '{"days":{}}', lastFetch: '2026-12-15T06:05:00.000Z' })
  const delta = { days: { '2026-12-15': { SPY: bars(3) } } }
  const fetch = fakeFetch(delta)
  const now = new Date('2026-12-15T23:00:00Z')
  const { market, outOfSync } = await sync(baseline, fetch, storage, now)
  expect(fetch.calls).toEqual(['https://raw.githubusercontent.com/MyNewWish/billionaire-race/data/delta.json'])
  expect(JSON.parse(storage.items.delta)).toEqual(delta)
  expect(storage.items.lastFetch).toBe(now.toISOString())
  expect(market.days['2026-12-15']).toEqual({ SPY: bars(3) })
  expect(outOfSync).toBe(false)
})

test('the 22:30 run of the previous UTC day counts before 06:00', async () => {
  const storage = memoryStorage({ lastFetch: '2026-12-14T22:00:00.000Z' })
  const fetch = fakeFetch({ days: { '2026-12-14': { SPY: bars(3) } } })
  await sync(baseline, fetch, storage, new Date('2026-12-15T05:00:00Z'))
  expect(fetch.calls.length).toBe(1)
})

test('outOfSync when the fetch rejects; the cached Delta is kept and lastFetch is not advanced', async () => {
  const cached = JSON.stringify({ days: { '2026-12-11': { SPY: bars(2) } } })
  const storage = memoryStorage({ delta: cached, lastFetch: '2026-12-14T06:05:00.000Z' })
  const { market, outOfSync } = await sync(baseline, failingFetch, storage, new Date('2026-12-15T12:00:00Z'))
  expect(outOfSync).toBe(true)
  expect(market.days['2026-12-11']).toEqual({ SPY: bars(2) })
  expect(storage.items).toEqual({ delta: cached, lastFetch: '2026-12-14T06:05:00.000Z' })
})

test('outOfSync when the response is an HTTP error or not a market file', async () => {
  const now = new Date('2026-12-15T12:00:00Z')
  for (const fetch of [fakeFetch({ days: {} }, false), fakeFetch({ nope: 1 })]) {
    const storage = memoryStorage()
    expect((await sync(baseline, fetch, storage, now)).outOfSync).toBe(true)
    expect(storage.items).toEqual({})
  }
})

async function freshSync(newestDay: string, now: string) {
  const storage = memoryStorage({ delta: JSON.stringify({ days: { [newestDay]: { SPY: bars(2) } } }), lastFetch: now })
  return (await sync(baseline, failingFetch, storage, new Date(now))).outOfSync
}

test('outOfSync when the data is fresh but the newest bar lags the last completed session', async () => {
  // Wed 2026-12-16 07:00 UTC: Tue 12-15 session done and fetched by the 22:30 run, data stops at Mon.
  expect(await freshSync('2026-12-14', '2026-12-16T07:00:00Z')).toBe(true)
  expect(await freshSync('2026-12-15', '2026-12-16T07:00:00Z')).toBe(false)
})

test('a weekend or pre-open now is not flagged when the data ends on the last session', async () => {
  expect(await freshSync('2026-12-11', '2026-12-13T12:00:00Z')).toBe(false) // Sunday, data ends Friday
  expect(await freshSync('2026-12-11', '2026-12-14T12:00:00Z')).toBe(false) // Monday 07:00 New York
})

test('a session that closed but has not been picked up by a scheduled run yet is not expected', async () => {
  // Tue 2026-12-15 21:30 UTC = 16:30 New York, the 22:30 run has not happened.
  expect(await freshSync('2026-12-14', '2026-12-15T21:30:00Z')).toBe(false)
})

test('the market is Baseline + cached Delta without waiting for a fetch', () => {
  const storage = memoryStorage({ delta: JSON.stringify({ days: { '2026-12-14': { SPY: bars(2) } } }) })
  expect(cachedMarket(baseline, storage).days).toEqual({ '2026-11-30': { SPY: bars(1) }, '2026-12-14': { SPY: bars(2) } })
  expect(cachedMarket(baseline, memoryStorage()).days).toEqual(baseline.days)
})

test('a Delta fetched after the run but still behind the expected session is fetched again, at most every 10 minutes', async () => {
  // Tue 2026-12-15 22:45 UTC: the 22:30 run is due (Tue session expected), but the cached Delta stops at Mon.
  const stale = { delta: JSON.stringify({ days: { '2026-12-14': { SPY: bars(2) } } }) }
  const now = new Date('2026-12-15T22:45:00Z')
  const recent = fakeFetch({ days: {} })
  await sync(baseline, recent, memoryStorage({ ...stale, lastFetch: '2026-12-15T22:38:00.000Z' }), now)
  expect(recent.calls.length).toBe(0) // 7 minutes ago: throttled
  const older = fakeFetch({ days: { '2026-12-15': { SPY: bars(3) } } })
  const r = await sync(baseline, older, memoryStorage({ ...stale, lastFetch: '2026-12-15T22:31:00.000Z' }), now)
  expect(older.calls.length).toBe(1)
  expect(r.outOfSync).toBe(false)
})
