// Data job: fetches 1-hour bars for the 20 tickers from Yahoo's chart API and updates
// baseline.json + delta.json in <dir> (a checkout of the orphan `data` branch).
// Usage: node scripts/update-data.ts <dir> [range]   (range: 5d for the twice-daily run, 2y for the backfill)
// Any failed fetch exits non-zero before writing, so the last good files stay.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseChart, update, type Chart } from '../src/data/job.ts'
import { TICKERS, type MarketFile } from '../src/data/market.ts'

const [dir = 'data-branch', range = '5d'] = process.argv.slice(2)

async function chart(symbol: string): Promise<Chart> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1h`
  for (let attempt = 1; ; attempt++) {
    // Yahoo answers 429 without a browser-like User-Agent.
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (billionaire-race data job)' } })
    if (res.ok) return (await res.json()).chart.result[0]
    if (attempt >= 4) throw new Error(`${symbol}: HTTP ${res.status}`)
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt))
  }
}

async function load(name: string): Promise<MarketFile> {
  try {
    return JSON.parse(await readFile(join(dir, name), 'utf8'))
  } catch (e) {
    if ((e as { code?: string }).code === 'ENOENT') return { days: {} } // first run
    throw e
  }
}

const now = new Date()
const newBars: MarketFile = { days: {} }
for (const symbol of TICKERS) {
  for (const [date, bars] of Object.entries(parseChart(await chart(symbol), now))) (newBars.days[date] ??= {})[symbol] = bars
  process.stdout.write(`${symbol} `)
}

const next = update(await load('baseline.json'), await load('delta.json'), newBars, now.toISOString().slice(0, 10))
await writeFile(join(dir, 'baseline.json'), JSON.stringify(next.baseline))
await writeFile(join(dir, 'delta.json'), JSON.stringify(next.delta))
const span = (f: MarketFile) => { const d = Object.keys(f.days); return `${d.length} days ${d[0] ?? '-'}..${d.at(-1) ?? '-'}` }
console.log(`\nbaseline: ${span(next.baseline)}; delta: ${span(next.delta)}`)
