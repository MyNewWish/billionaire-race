// Your battles (home screen) and the prev/next bar of the Live battle screen.
import { useEffect, useState } from 'react'
import { localClock, type Battle, type BattleView } from './game/game'
import { gold, longDate, type RivalInfo } from './NewBattle'

const PILL = { live: 'bg-[#3A1414] text-down', won: 'bg-[#12301F] text-up', lost: 'bg-[#2A1E24] text-[#C7A3AE]' }

// view: the Battle at a local wall-clock time (App clamps it to the finish moment).
export function Battles({ battles, rival, view, canStart, onOpen, onDelete, onNew }: {
  battles: Battle[]; rival: (id: string) => RivalInfo; view: (b: Battle, localNow: number) => BattleView | null; canStart: boolean
  onOpen: (b: Battle, state: BattleView['state']) => void; onDelete: (id: string) => void; onNew: () => void
}) {
  const [now, setNow] = useState(() => localClock(new Date()))
  useEffect(() => {
    const id = setInterval(() => setNow(localClock(new Date())), 60_000)
    return () => clearInterval(id)
  }, [])
  const [confirm, setConfirm] = useState<string | null>(null)
  const shown = battles.filter((b) => !b.deleted).reverse() // newest first
  const newButton = canStart
    ? <button onClick={onNew} className={gold}>+ New battle</button>
    : <button disabled className={`${gold} text-[15px]`}>5 of 5 live · finish or delete one</button>
  return (
    <div className="flex min-h-[calc(100vh-57px)] flex-col">
      <div className="pt-4">
        <h1 className="font-display text-[28px] leading-tight font-bold">Your battles</h1>
        <p className="mt-1 text-[13px] leading-snug text-muted">Win when your fortune reaches <b className="text-up">150%</b> of your rival's. Lose if it falls to <b className="text-down">50%</b>.</p>
      </div>
      <div className="flex flex-1 flex-col gap-2 pt-2.5">
        {shown.map((b) => {
          const v = view(b, now)
          if (!v) return null // start day not in the market yet
          const r = rival(b.rivalId)
          const live = v.state === 'live'
          const pct = Math.round(v.ratio * 100)
          const pos = Math.min(100, Math.max(0, pct - 50))
          const color = v.state === 'won' ? 'bg-up' : v.state === 'lost' ? 'bg-down' : v.ratio >= 1 ? 'bg-you' : 'bg-rival'
          if (confirm === b.id) return (
            <div key={b.id} className="rounded-[14px] border-2 border-[#E5484D] bg-panel px-3 pt-3.5 pb-3">
              <div className="text-[15px] font-bold">Delete the battle vs {r.short}?</div>
              <div className="mt-1 text-[13px] leading-snug text-[#C7CEE3]">
                {live ? 'It stops now and counts as neither a win nor a loss.' : `It leaves this list. Your record keeps the ${v.state === 'won' ? 'win' : 'loss'}.`}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button onClick={() => setConfirm(null)} className="h-11 rounded-[10px] border border-[#333C5A] font-semibold">Keep it</button>
                <button onClick={() => (setConfirm(null), onDelete(b.id))} className="h-11 rounded-[10px] bg-[#E5484D] font-bold text-white">Delete</button>
              </div>
            </div>
          )
          return (
            <div key={b.id} className={`flex rounded-[14px] border border-line bg-panel ${v.state === 'lost' ? 'opacity-80' : ''}`}>
              <button onClick={() => onOpen(b, v.state)} aria-label={`Open the battle vs ${r.short}`} className="flex min-w-0 flex-1 flex-col gap-2 py-2.5 pl-3 text-left">
                <div className="flex w-full items-center gap-2.5">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] font-display text-sm font-bold ${live ? 'bg-rival text-[#1A0E05]' : 'bg-[#3A4360]'}`}>
                    {r.name.split(' ').map((w) => w[0]).join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-[17px] font-bold">vs <span className="text-[#FF9E5E] uppercase">{r.short}</span></div>
                    <div className="truncate text-xs text-muted">
                      {live ? `Day ${v.day} · started ${longDate(b.startDay)}` : `${v.state === 'won' ? 'Won' : 'Lost'} on day ${v.day}`}
                    </div>
                  </div>
                  <div className={`flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-bold tracking-wider uppercase ${PILL[v.state]}`}>
                    {live && <span className="h-[7px] w-[7px] rounded bg-[#FF5C5C]" />}{v.state}
                  </div>
                </div>
                <div className="w-full">
                  <div className="relative h-2 rounded bg-line">
                    <div className="absolute -top-[3px] left-1/2 -ml-px h-3.5 w-0.5 bg-[#4A5370]" />
                    <div className={`absolute top-0 h-2 rounded ${color}`} style={{ left: `${Math.min(pos, 50)}%`, width: `${Math.abs(pos - 50)}%` }} />
                    <div className={`absolute -top-1 -ml-2 h-4 w-4 rounded-full border-[3px] border-panel ${color}`} style={{ left: `${pos}%` }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] font-semibold">
                    <span className="text-down">Lose 50%</span>
                    <span className={live ? 'text-text' : v.state === 'won' ? 'text-up' : 'text-down'}>{live ? `You ${pct}% of ${r.short}` : `Ended at ${pct}%`}</span>
                    <span className="text-up">Win 150%</span>
                  </div>
                </div>
              </button>
              <button onClick={() => setConfirm(b.id)} aria-label={`Delete the battle vs ${r.short}`} className="flex w-11 shrink-0 justify-center pt-[22px] text-[#7F8AAD]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></svg>
              </button>
            </div>
          )
        })}
        {!shown.length && (
          <div className="mt-4 rounded-[14px] border-[1.5px] border-dashed border-[#333C5A] px-5 py-7 text-center">
            <svg className="mx-auto" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#F5C542" strokeWidth="1.8" aria-hidden="true"><path d="M14.5 17.5 3 6V3h3l11.5 11.5" /><path d="m13 19 6-6" /><path d="m16 16 4 4" /><path d="m19 21 2-2" /></svg>
            <div className="mt-2 font-display text-lg font-bold">No battles yet</div>
            <div className="mt-1 text-[13px] text-muted">Pick a rival to start one. It runs every trading day until someone wins.</div>
            {/* With no battles the button sits up here, not at the bottom of a tall desktop window. */}
            <div className="mt-5">{newButton}</div>
          </div>
        )}
      </div>
      {shown.length > 0 && <div className="sticky bottom-0 bg-ground pt-2.5 pb-4">{newButton}</div>}
    </div>
  )
}

// "vs Musk · live battle 1 of 2" bar under the Live battle header; App hides it with one Live Battle.
export function LiveSwitcher({ rivalName, index, count, onGo }: { rivalName: string; index: number; count: number; onGo: (i: number) => void }) {
  const arrow = (d: number, label: string, path: string) => (
    <button disabled={index + d < 0 || index + d >= count} onClick={() => onGo(index + d)} aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-[10px] disabled:text-[#4A5370]">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d={path} /></svg>
    </button>
  )
  return (
    <nav aria-label="Switch live battle" className="-mx-4 mt-2 flex h-12 items-center justify-between border-y border-line bg-[#11182A] px-2">
      {arrow(-1, 'Previous live battle', 'M15 18l-6-6 6-6')}
      <div className="text-[13px] text-muted">vs <b className="text-[#FF9E5E]">{rivalName}</b> · live battle <b className="text-text">{index + 1} of {count}</b></div>
      {arrow(1, 'Next live battle', 'M9 18l6-6-6-6')}
    </nav>
  )
}
