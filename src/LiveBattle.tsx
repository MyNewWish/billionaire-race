// Live battle screen: the Battle at the display moment (US market time), once a second.
import { useEffect } from 'react'
import type { BattleView } from './game/game'
import { useJitter } from './jitter'
import { Back } from './NewBattle'
import { play } from './sound'

const signed = (v: number, s: string) => (v >= 0 ? '+' : '−') + s
// d: decimals shown. Live figures use LIVE_D so they visibly tick; frozen ones keep 2.
export const LIVE_D = 4
export const fmtPct = (f: number, d = 2) => signed(f, `${Math.abs(f * 100).toFixed(d)}%`)
export const fmtUsd = (v: number, d = 2) => signed(v, `$${(Math.abs(v) / 1e9).toFixed(d)}B`)
export const fmtRatio = (r: number, d = 2) => `${(r * 100).toFixed(d)}%`
const fmtB = (v: number, d = 2) => `$${(v / 1e9).toFixed(d)}B`
// Steps of one unit in the last live decimal: for a fraction shown as % and for dollars shown as $B.
export const PCT_STEP = 10 ** -(LIVE_D + 2), USD_STEP = 10 ** (9 - LIVE_D)
// A live figure (step = one unit of the last decimal), nudged while it sits still on a Live Battle.
export function Num({ v, step, fmt, live }: { v: number; step: number; fmt: (v: number, d: number) => string; live: boolean }) {
  return <>{fmt(useJitter(v, step, live), LIVE_D)}</>
}
export const tone = (v: number) => (v > 0 ? 'text-up' : v < 0 ? 'text-down' : 'text-muted')

const DAY = 864e5
const pad = (n: number) => String(Math.floor(n)).padStart(2, '0')
const HOURS = ['09:30', '10:30', '11:30', '12:30', '13:30', '14:30', '16:00']

// view: the Battle at market moment `moment` (ET wall-clock ms, see displayMoment), which App ticks.
// nav: the prev/next bar shown under the header (App omits it with one Live Battle).
export function LiveBattle({ view, moment, rivalName, onBack, nav }: { view: BattleView | null; moment: number; rivalName: string; onBack: () => void; nav?: React.ReactNode }) {
  const live = view?.state === 'live'
  // App updates the display moment every second: one clock tick per update while Live.
  useEffect(() => { if (live) play(Math.floor(moment / 1000) % 2 ? 'tock' : 'tick') }, [moment, live])
  if (!view) return <p className="pt-6 text-muted">Loading this battle…</p>
  const sec = (moment % DAY) / 1000 // seconds since ET midnight
  const day = new Date(moment).toISOString().slice(0, 10)
  // Before the start session: before the bell; past the shown session (a finished Battle): closed.
  const into = day < view.sessionDate ? -1 : day > view.sessionDate ? 6.5 * 3600 : sec - 9.5 * 3600 // seconds since 09:30
  const left = 6.5 * 3600 - into
  const bell = into < 0 ? 'Bell at 09:30' : left > 0 ? `Bell at 16:00 · ${Math.floor(left / 3600)}h ${pad((left % 3600) / 60)}m left` : 'Closed'
  const done = Math.min(1, Math.max(0, into / (6.5 * 3600)))
  const hour = into >= 0 && left > 0 ? HOURS[Math.min(6, Math.floor(into / 3600))] : ''
  const date = new Date(`${view.sessionDate}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  // Progress bar: 50% at the left edge, 100% in the middle, 150% at the right.
  const pos = Math.min(100, Math.max(0, (view.ratio - 0.5) * 100))
  const pc = (v: number) => <Num v={v} step={PCT_STEP} fmt={fmtPct} live={live} />
  const card = (label: string, side: BattleView['you'], you: boolean, leads: boolean) => (
    <div className={`relative rounded-[14px] border-2 p-3.5 ${you ? 'border-you bg-[#0F2140]' : 'border-rival bg-[#2A1708]'}`}>
      {leads && <div className={`absolute -top-2.5 right-2.5 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wider text-ground ${you ? 'bg-you' : 'bg-rival'}`}>LEADS</div>}
      <div className={`font-display text-[13px] font-bold tracking-widest uppercase ${you ? 'text-[#8CC4FF]' : 'text-[#FFB27D]'}`}>{label}</div>
      <div className={`mt-1.5 font-display text-[30px] font-bold ${tone(side.dayPct)}`}>{pc(side.dayPct)}</div>
      <div className="text-[13px] text-[#C7CEE3]"><Num v={side.dayDollars} step={USD_STEP} fmt={fmtUsd} live={live} /> today</div>
      <div className="mt-1 text-xs text-muted"><Num v={side.fortune} step={USD_STEP} fmt={fmtB} live={live} /> · {pc(side.totalPct)} total</div>
    </div>
  )
  return (
    <div>
      <div className="flex items-center gap-2 pt-1">
        <Back onClick={onBack} label="Back to battles" />
        {live && <span className="h-2 w-2 rounded bg-[#FF5C5C]" />}
        <span className="font-display text-[15px] font-bold tracking-widest uppercase">{view.state} · Day {view.day} · {date}</span>
      </div>
      {nav}
      <div className="mt-3.5">
        <div className="flex items-baseline justify-between">
          <div className="font-display text-[34px] font-bold leading-none tabular-nums">{pad(sec / 3600)}:{pad((sec % 3600) / 60)}<span className="text-xl text-muted">:{pad(sec % 60)} ET</span></div>
          <div className="text-[13px] text-muted">{bell}</div>
        </div>
        <div className="mt-3 h-2 rounded bg-line"><div className="h-2 rounded bg-gold" style={{ width: `${done * 100}%` }} /></div>
        <div className="mt-1.5 flex justify-between text-[11px] text-[#7F8AAD]">
          {HOURS.map((h) => <span key={h} className={h === hour ? 'font-bold text-gold' : ''}>{h}</span>)}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {card('You', view.you, true, view.ratio > 1)}
        {card(rivalName, view.rival, false, view.ratio < 1)}
      </div>
      <div className="mt-3.5 rounded-[14px] border border-line bg-panel p-3">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-[13px] font-bold tracking-wider">BATTLE</span>
          <span className="text-[13px] text-[#C7CEE3]">You're at <b className="text-text"><Num v={view.ratio} step={PCT_STEP} fmt={fmtRatio} live={live} /></b> of {rivalName}'s fortune</span>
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
            <b className="text-you">{s.symbol}</b> <span className={tone(s.dayPct)}>{pc(s.dayPct)}</span>
          </div>
        ))}
        <span className="flex items-center gap-1 px-2 text-xs text-[#7F8AAD]">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          Locked at open
        </span>
      </div>
      {view.log.length > 0 && <>
        <div className="mt-4 font-display text-sm font-bold tracking-wider">BATTLE LOG</div>
        <div className="mt-2 flex flex-col gap-1.5 pb-6 text-[13px] leading-snug">
          {[...view.log].reverse().map((l, i) => (
            <div key={l.time + l.text} className="flex gap-2.5 rounded-lg bg-panel px-2.5 py-2">
              <span className={`font-bold ${i ? 'text-[#7F8AAD]' : 'text-gold'}`}>{l.time}</span><span>{l.text}</span>
            </div>
          ))}
        </div>
      </>}
    </div>
  )
}
