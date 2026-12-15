// Live battle screen. Static figures for the moment it opens; #7 adds the clock, ticking and battle log.
import type { BattleView } from './game/game'
import { Back } from './NewBattle'

const signed = (v: number, s: string) => (v >= 0 ? '+' : '−') + s
const fmtPct = (f: number) => signed(f, `${Math.abs(f * 100).toFixed(2)}%`)
const fmtUsd = (v: number) => signed(v, `$${(Math.abs(v) / 1e9).toFixed(2)}B`)
const tone = (v: number) => (v > 0 ? 'text-up' : v < 0 ? 'text-down' : 'text-muted')

export function LiveBattle({ view, rivalName, onBack }: { view: BattleView; rivalName: string; onBack: () => void }) {
  const date = new Date(`${view.sessionDate}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  // Progress bar: 50% at the left edge, 100% in the middle, 150% at the right.
  const pos = Math.min(100, Math.max(0, (view.ratio - 0.5) * 100))
  const card = (label: string, side: BattleView['you'], you: boolean, leads: boolean) => (
    <div className={`relative rounded-[14px] border-2 p-3.5 ${you ? 'border-you bg-[#0F2140]' : 'border-rival bg-[#2A1708]'}`}>
      {leads && <div className={`absolute -top-2.5 right-2.5 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wider text-ground ${you ? 'bg-you' : 'bg-rival'}`}>LEADS</div>}
      <div className={`font-display text-[13px] font-bold tracking-widest uppercase ${you ? 'text-[#8CC4FF]' : 'text-[#FFB27D]'}`}>{label}</div>
      <div className={`mt-1.5 font-display text-[30px] font-bold ${tone(side.dayPct)}`}>{fmtPct(side.dayPct)}</div>
      <div className="text-[13px] text-[#C7CEE3]">{fmtUsd(side.dayDollars)} today</div>
      <div className="mt-1 text-xs text-muted">${(side.fortune / 1e9).toFixed(1)}B · {fmtPct(side.totalPct)} total</div>
    </div>
  )
  return (
    <div>
      <div className="flex items-center gap-2 pt-1">
        <Back onClick={onBack} label="Back to battles" />
        {view.state === 'live' && <span className="h-2 w-2 rounded bg-[#FF5C5C]" />}
        <span className="font-display text-[15px] font-bold tracking-widest uppercase">{view.state} · Day {view.day} · {date}</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {card('You', view.you, true, view.ratio > 1)}
        {card(rivalName, view.rival, false, view.ratio < 1)}
      </div>
      <div className="mt-3.5 rounded-[14px] border border-line bg-panel p-3">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-[13px] font-bold tracking-wider">BATTLE</span>
          <span className="text-[13px] text-[#C7CEE3]">You're at <b className="text-text">{Math.round(view.ratio * 100)}%</b> of {rivalName}'s fortune</span>
        </div>
        <div className="relative mt-3 h-2 rounded bg-line">
          <div className="absolute -top-[3px] left-1/2 -ml-px h-3.5 w-0.5 bg-[#4A5370]" />
          <div className="absolute top-0 h-2 rounded bg-you" style={{ left: `${Math.min(pos, 50)}%`, width: `${Math.abs(pos - 50)}%` }} />
          <div className="absolute -top-1 -ml-2 h-4 w-4 rounded-full border-[3px] border-panel bg-you" style={{ left: `${pos}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] font-semibold">
          <span className="text-down">Lose 50%</span><span className="text-muted">Even 100%</span><span className="text-up">Win 150%</span>
        </div>
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
        {view.slots.map((s) => (
          <div key={s.symbol} className="rounded-lg bg-panel px-2 py-1.5 text-xs">
            <b className="text-you">{s.symbol}</b> <span className={tone(s.dayPct)}>{fmtPct(s.dayPct)}</span>
          </div>
        ))}
        <span className="flex items-center gap-1 px-2 text-xs text-[#7F8AAD]">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          Locked at open
        </span>
      </div>
    </div>
  )
}
