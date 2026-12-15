// Shape shared by the Baseline and Delta files on the `data` branch (see GLOSSARY.md).
// days: New York trading date (YYYY-MM-DD) -> ticker -> [open, close of each hourly bar 09:30..15:30] (8 numbers).
// A ticker missing from a day had no usable bar that day (not listed yet, or a whole-day Yahoo hole,
// e.g. 2026-07-13/14 have only 1-2 tickers): readers should hold its previous close.
export type Bars = number[]
export type MarketFile = { days: Record<string, Record<string, Bars>> }

export const TICKERS = [
  'TSLA', 'AMZN', 'META', 'ORCL', 'GOOGL', 'NVDA', 'MSFT', 'BRK-B', 'SPY', 'QQQ',
  'AAPL', 'AVGO', 'AMD', 'PLTR', 'NFLX', 'JPM', 'LLY', 'COIN', 'IBIT', 'GLD',
]
