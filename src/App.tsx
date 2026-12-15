import { useEffect, useState } from 'react'
import type { MarketFile } from './data/market'
import { sync } from './data/sync'
import rivalsFile from '../data/rivals.json'
import { battle, type Battle } from './game/game'
import { ChooseDay, ChooseRival, Equip, type RivalInfo } from './NewBattle'
import { LiveBattle } from './LiveBattle'

const rivals = rivalsFile.rivals as unknown as RivalInfo[]
const loadBattles = (): Battle[] => JSON.parse(localStorage.getItem('battles') ?? '[]')

// Which screen is open. #8 adds the Your battles list as the home screen.
type Screen =
  | { name: 'rival' }
  | { name: 'day'; rivalId: string }
  | { name: 'equip'; rivalId: string; startDay: string }
  | { name: 'live'; battleId: string }

const shortDate = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// baseline: the bundled Baseline; sync() merges the cached or fetched Delta into it on start.
export default function App({ baseline }: { baseline: MarketFile }) {
  const [market, setMarket] = useState(baseline)
  const [outOfSync, setOutOfSync] = useState<boolean | null>(null)
  useEffect(() => {
    sync(baseline, fetch, localStorage, new Date()).then((r) => {
      setMarket(r.market)
      setOutOfSync(r.outOfSync)
    })
  }, [baseline])
  const lastDay = Object.keys(market.days).sort().at(-1)
  const [battles, setBattles] = useState(loadBattles)
  // shortcut: reopens the newest saved Battle; #8 replaces this with the Your battles list.
  const [screen, setScreen] = useState<Screen>(() =>
    battles.length ? { name: 'live', battleId: battles.at(-1)!.id } : { name: 'rival' })
  const rival = (id: string) => rivals.find((r) => r.id === id)!
  const open = screen.name === 'live' && battles.find((b) => b.id === screen.battleId)

  return (
    <div className="mx-auto min-h-screen max-w-[430px] px-4">
      <header className="flex items-center justify-between border-b border-line py-4">
        <h1 className="font-display text-xl font-bold uppercase tracking-wide">
          Beat the <span className="text-gold">Billionaire</span>
        </h1>
        {outOfSync === false && (
          <span className="flex items-center gap-1.5 rounded-full bg-[#12301F] px-2 py-1 text-xs font-semibold text-up">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
            Synced
          </span>
        )}
        {outOfSync && (
          <span className="flex items-center gap-1.5 rounded-full bg-[#3A2A0C] px-2 py-1 text-xs font-semibold text-[#FFC85C]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15 6.7L3 16" /><path d="M3 12a9 9 0 0 1 15-6.7L21 8" /><path d="M12 8v5" /><path d="M12 16h.01" /></svg>
            Out of sync
          </span>
        )}
      </header>
      {outOfSync && lastDay && (
        <p role="status" className="mt-3 rounded-[10px] border border-[#5A4415] bg-[#241C0A] px-3 py-2.5 text-[13px] leading-snug text-[#F3DFAE]">
          Couldn't fetch new data. You can still play every day up to {shortDate(lastDay)}.
        </p>
      )}
      {screen.name === 'rival' && (
        <ChooseRival rivals={rivals} market={market} onPick={(rivalId) => setScreen({ name: 'day', rivalId })}
          onBack={battles.length ? () => setScreen({ name: 'live', battleId: battles.at(-1)!.id }) : undefined} />
      )}
      {screen.name === 'day' && (
        <ChooseDay market={market} onBack={() => setScreen({ name: 'rival' })}
          onPick={(startDay) => setScreen({ name: 'equip', rivalId: screen.rivalId, startDay })} />
      )}
      {screen.name === 'equip' && (
        <Equip rival={rival(screen.rivalId)} market={market} startDay={screen.startDay}
          onBack={() => setScreen({ name: 'day', rivalId: screen.rivalId })}
          onFight={(loadout) => {
            const b: Battle = { id: crypto.randomUUID(), rivalId: screen.rivalId, startDay: screen.startDay, loadout }
            const next = [...battles, b]
            localStorage.setItem('battles', JSON.stringify(next))
            setBattles(next)
            setScreen({ name: 'live', battleId: b.id })
          }} />
      )}
      {open && (
        <LiveBattle rivalName={rival(open.rivalId).short} onBack={() => setScreen({ name: 'rival' })}
          view={(now) => battle(market, rival(open.rivalId), open.loadout, open.startDay, now)} />
      )}
    </div>
  )
}
