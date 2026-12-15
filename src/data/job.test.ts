import { expect, test } from 'vitest'
import { parseChart, update } from './job'

const bars = (p: number) => [p, p, p, p, p, p, p, p]
const empty = { days: {} }

test('update merges new bars into the Delta', () => {
  const delta = { days: { '2026-12-01': { SPY: bars(1) } } }
  const next = update(empty, delta, { days: { '2026-12-02': { SPY: bars(2), QQQ: bars(3) } } }, '2026-12-03')
  expect(next.delta.days).toEqual({
    '2026-12-01': { SPY: bars(1) },
    '2026-12-02': { SPY: bars(2), QQQ: bars(3) },
  })
  expect(next.baseline).toEqual(empty)
})

test('a day fetched again replaces the stored one instead of duplicating it', () => {
  const delta = { days: { '2026-12-01': { SPY: bars(1), QQQ: bars(5) } } }
  const next = update(empty, delta, { days: { '2026-12-01': { SPY: bars(2) } } }, '2026-12-02')
  expect(next.delta.days).toEqual({ '2026-12-01': { SPY: bars(2), QQQ: bars(5) } })
})

test('on a new month the finished month moves into the Baseline, trimmed to 12 months, and the Delta empties', () => {
  const baseline = { days: { '2025-11-28': { SPY: bars(0) }, '2025-12-01': { SPY: bars(1) }, '2026-11-30': { SPY: bars(2) } } }
  const delta = { days: { '2026-12-30': { SPY: bars(3) } } }
  const next = update(baseline, delta, { days: { '2026-12-31': { SPY: bars(4) } } }, '2027-01-01')
  expect(next.baseline.days).toEqual({
    '2026-11-30': { SPY: bars(2) },
    '2026-12-30': { SPY: bars(3) },
    '2026-12-31': { SPY: bars(4) },
  })
  expect(next.delta.days).toEqual({})
})

test('the first new-month bars land in the Delta', () => {
  const delta = { days: { '2026-12-31': { SPY: bars(3) } } }
  const next = update(empty, delta, { days: { '2027-01-04': { SPY: bars(5) } } }, '2027-01-04')
  expect(next.baseline.days).toEqual({ '2026-12-31': { SPY: bars(3) } })
  expect(next.delta.days).toEqual({ '2027-01-04': { SPY: bars(5) } })
})

test('an empty fetch changes nothing, even on a new month', () => {
  const baseline = { days: { '2025-12-01': { SPY: bars(1) } } }
  const delta = { days: { '2026-12-31': { SPY: bars(3) } } }
  const next = update(baseline, delta, empty, '2027-01-01')
  expect(next).toEqual({ baseline, delta })
})

// Yahoo chart result for 1h bars. Times are New York wall clock on 2026-12-14 (EST, UTC-5) unless a date is given.
type Bar = [hhmm: string, open: number | null, close: number | null]
const ts = (hhmm: string, date = '2026-12-14') => Date.parse(`${date}T${hhmm}:00-05:00`) / 1000
const chart = (bars: Bar[], date?: string) => ({
  timestamp: bars.map(([t]) => ts(t, date)),
  indicators: { quote: [{ open: bars.map((b) => b[1]), close: bars.map((b) => b[2]) }] },
})
const after = new Date('2026-12-16T00:00:00Z')

test('parseChart keeps the open plus the 7 hourly closes, rounded, without the 16:00 tick bar', () => {
  const day = chart([
    ['09:30', 100.004, 101], ['10:30', 101, 102], ['11:30', 102, 103], ['12:30', 103, 104],
    ['13:30', 104, 105], ['14:30', 105, 106], ['15:30', 106, 107.126], ['16:00', 107.13, 107.13],
  ])
  expect(parseChart(day, after)).toEqual({ '2026-12-14': [100, 101, 102, 103, 104, 105, 106, 107.13] })
})

test('parseChart pads a half day with its last close (the 13:00 bar replaces the empty 12:30 one)', () => {
  const day = chart([['09:30', 10, 11], ['10:30', 11, 12], ['11:30', 12, 13], ['12:30', null, null], ['13:00', 13, 14]], '2026-11-27')
  expect(parseChart(day, after)).toEqual({ '2026-11-27': [10, 11, 12, 13, 14, 14, 14, 14] })
})

test('parseChart fills empty bars with the previous price, and from the first open before any data', () => {
  const late = chart([
    ['09:30', null, null], ['10:30', null, null], ['11:30', 50, 51], ['12:30', null, null],
    ['13:30', 52, 53], ['14:30', null, null], ['15:30', null, null],
  ])
  expect(parseChart(late, after)).toEqual({ '2026-12-14': [50, 50, 50, 51, 51, 53, 53, 53] })
})

test('parseChart drops a day with no usable bar and a session not yet closed', () => {
  const holes = chart(Array.from({ length: 7 }, (_, i): Bar => [`${9 + i}:30`.padStart(5, '0'), null, null]))
  expect(parseChart(holes, after)).toEqual({})
  const open = chart([['09:30', 1, 2], ['10:30', 2, 3]])
  expect(parseChart(open, new Date('2026-12-14T17:00:00Z'))).toEqual({})
  expect(parseChart({ indicators: { quote: [{}] } }, after)).toEqual({})
})
