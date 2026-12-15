import type { MarketFile } from './data/market'

// baseline: the bundled Baseline; the data sync (#5) merges the Delta into it.
export default function App(_: { baseline: MarketFile }) {
  return (
    <div className="mx-auto min-h-screen max-w-[430px] px-4">
      <header className="flex items-center justify-between border-b border-line py-4">
        <h1 className="font-display text-xl font-bold uppercase tracking-wide">
          Beat the <span className="text-gold">Billionaire</span>
        </h1>
      </header>
    </div>
  )
}
