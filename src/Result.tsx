// Victory / Defeated result page: the Battle frozen at its finish moment.
import { useEffect, useRef, type ComponentProps } from 'react'
import type { BattleView, Outcome } from './game/game'
import { fmtPct, fmtUsd, tone } from './LiveBattle'
import { Back } from './NewBattle'
import { play } from './sound'

const big = (v: number) => `$${(v / 1e9).toFixed(v < 100e9 ? 1 : 0)}B`
const button = 'flex h-13 items-center justify-center rounded-xl font-display text-base font-bold uppercase tracking-wide'
const fill = `${button} bg-gold text-[#1A1405]`
const outline = `${button} border-2 border-gold text-gold`

export function Result({ view, outcome, rivalName, record, onBack, onRematch }: {
  view: BattleView; outcome: Outcome; rivalName: string; record: { won: number; lost: number }
  onBack: () => void; onRematch: () => void
}) {
  const won = outcome === 'won'
  const date = new Date(`${view.sessionDate}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
  const gain = view.slots.reduce((t, s) => t + s.totalDollars, 0)
  // Best slot first on a win, worst first on a loss.
  const slots = [...view.slots].sort((a, b) => (won ? b.totalDollars - a.totalDollars : a.totalDollars - b.totalDollars))
  const star = slots[0]?.symbol !== 'CASH' && (won ? slots[0].totalDollars > 0 : slots[0].totalDollars < 0) ? slots[0] : undefined
  const side = (label: string, s: BattleView['you'], you: boolean, top: boolean) => (
    <div className={`rounded-[14px] p-3.5 ${top ? `border-2 ${you ? 'border-you bg-[#0F2140]' : 'border-rival bg-[#2A1708]'}` : `border ${won ? 'border-[#4A3320] bg-[#1A140F]' : 'border-[#4A2A33] bg-[#1A1220]'}`}`}>
      <div className={`font-display text-[13px] font-bold tracking-widest uppercase ${you ? 'text-[#8CC4FF]' : 'text-[#FFB27D]'}`}>{label}</div>
      <div className="mt-1.5 font-display text-[30px] font-bold">{big(s.fortune)}</div>
      <div className={`text-[13px] ${tone(s.totalPct)}`}>{fmtPct(s.totalPct)} since day 1</div>
    </div>
  )
  return (
    <div className="pb-5">
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-0.5">
          <Back onClick={onBack} label="Back to your battles" />
          <span className="font-display text-[15px] font-bold tracking-widest uppercase">{outcome} · Day {view.day} · {date}</span>
        </div>
        <span className="text-[13px] font-semibold text-muted">
          Record <b className={won ? 'text-up' : ''}>{record.won}W</b> · <b className={won ? '' : 'text-down'}>{record.lost}L</b>
        </span>
      </div>
      <div className="pt-6 text-center">
        {won
          ? <svg className="mx-auto" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#F5C542" strokeWidth="1.6" aria-hidden="true"><path d="M8 21h8" /><path d="M12 17v4" /><path d="M7 4h10v5a5 5 0 0 1-10 0V4z" /><path d="M17 5h3v2a3 3 0 0 1-3 3" /><path d="M7 5H4v2a3 3 0 0 0 3 3" /></svg>
          : <svg className="mx-auto" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#FF8A8A" strokeWidth="1.6" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z" /><path d="m12 7-1.5 4 3 2-1.5 4" /></svg>}
        <h1 className={`mt-2 font-display text-[44px] leading-none font-bold tracking-wider ${won ? 'text-gold' : 'text-down'}`}>{won ? 'VICTORY' : 'DEFEATED'}</h1>
        <p className="mt-2 text-[15px] leading-snug text-[#C7CEE3]">
          Your fortune {won ? 'hit' : 'fell to'} <b className="text-text">{won ? '150%' : '50%'}</b> of {rivalName}'s after {view.day} trading day{view.day > 1 ? 's' : ''}.
        </p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        {side('You', view.you, true, won)}
        {side(rivalName, view.rival, false, !won)}
      </div>
      <div className="relative mt-3.5 h-2 rounded bg-line">
        <div className="absolute -top-[3px] left-1/2 -ml-px h-3.5 w-0.5 bg-[#4A5370]" />
        <div className={`absolute top-0 h-2 w-1/2 rounded ${won ? 'left-1/2 bg-up' : 'left-0 bg-down'}`} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] font-semibold">
        <span className="text-down">Lose 50%</span><span className="text-muted">Even 100%</span><span className="text-up">Win 150%</span>
      </div>
      <div className="mt-5 font-display text-sm font-bold tracking-wider">DAMAGE REPORT · WHOLE BATTLE</div>
      <div className="mt-2 overflow-hidden rounded-[14px] border border-line bg-panel">
        {slots.map((s) => (
          <div key={s.symbol} className={`grid grid-cols-[70px_50px_minmax(0,1fr)_80px] items-center gap-2 border-b border-line px-3 py-2.5 text-[13px] last:border-b-0 ${s === star ? (won ? 'bg-[#1B2440]' : 'bg-[#2A1820]') : ''}`}>
            <b className={s.symbol === 'CASH' ? 'text-[#C7CEE3]' : 'text-you'}>{s.symbol}</b>
            <span className="text-muted">{s.hp} HP</span>
            <span className={tone(s.totalPct)}>{fmtPct(s.totalPct)}</span>
            <span className={`text-right font-bold ${s.totalDollars < 0 ? 'text-down' : s.totalDollars ? '' : 'text-muted'}`}>{fmtUsd(s.totalDollars)}</span>
          </div>
        ))}
      </div>
      {star && (
        <div className={`mt-3 rounded-xl border px-3.5 py-3 text-[13px] leading-snug ${won ? 'border-[#5A4415] bg-[#241C0A] text-[#F3DFAE]' : 'border-[#4A2A33] bg-[#1A1220] text-[#F1C9CF]'}`}>
          {won
            ? <><b>MVP: {star.symbol}.</b> {gain > 0 ? `It brought in ${Math.round((star.totalDollars / gain) * 100)}% of your gains.` : 'Your best slot this Battle.'}</>
            : <><b>Biggest hit: {star.symbol}.</b> Next time, more Cash shield could hold the line.</>}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button onClick={onRematch} className={won ? outline : fill}>Rematch</button>
        <button onClick={onBack} className={won ? fill : outline}>All battles</button>
      </div>
    </div>
  )
}

// One-time Victory/Defeated card over any screen. Native modal dialog: focus moves in, background inert, Escape closes.
export function ResultCard({ onClose, ...result }: ComponentProps<typeof Result> & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => (ref.current?.showModal(), play(result.outcome)), [])
  return (
    <dialog ref={ref} aria-label={result.outcome === 'won' ? 'Victory' : 'Defeated'}
      onCancel={(e) => (e.preventDefault(), onClose())}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-[400px] overflow-y-auto rounded-2xl border border-line bg-ground px-4 pt-2 text-text backdrop:bg-black/70">
      <div className="flex justify-end">
        <button onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-full text-muted hover:text-text">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </button>
      </div>
      <Result {...result} />
    </dialog>
  )
}
