// The 3-step new-battle flow: choose rival, choose start day, equip loadout.
import { useState } from 'react'
import { TICKERS, type MarketFile } from './data/market'
import { playableDays, rivalLoadout, validateLoadout, type Loadout, type Rival } from './game/game'

export type RivalInfo = Rival & { name: string; short: string }

export const gold = 'flex h-13 w-full items-center justify-center rounded-xl bg-gold font-display text-[17px] font-bold uppercase tracking-wide text-[#1A1405] disabled:bg-[#2A2410] disabled:text-gold'
const fmtB = (v: number) => `$${Math.round(v / 1e9)}B`
const pct = (f: number) => `${Math.round(f * 100)}%`
export const longDate = (day: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' })

export function Back({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} aria-label={label} className="-ml-3 flex h-11 w-11 items-center justify-center">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
    </button>
  )
}

function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
  return (
    <div className="py-4">
      <div className="text-xs font-bold tracking-[0.12em] text-gold">STEP {n} OF 3</div>
      <h1 className="mt-1 font-display text-[28px] leading-tight font-bold">{title}</h1>
      {children}
    </div>
  )
}

export function ChooseRival({ rivals, market, onPick, onBack }: { rivals: RivalInfo[]; market: MarketFile; onPick: (id: string) => void; onBack?: () => void }) {
  const [picked, setPicked] = useState(rivals[0].id)
  const day = playableDays(market).at(-1)!
  return (
    <div>
      {onBack && <Back onClick={onBack} label="Back to your battles" />}
      <Step n={1} title="Choose your rival">
        <p className="mt-1.5 text-sm text-muted">Your stake equals their fortune. Beat their % to win.</p>
      </Step>
      <div className="grid grid-cols-2 gap-2.5">
        {rivals.map((r) => {
          const l = rivalLoadout(r, market, day)
          const stock = l.slots[0]
          return (
            <button key={r.id} onClick={() => setPicked(r.id)} aria-pressed={r.id === picked}
              className={`rounded-xl border-2 bg-panel p-3 text-left ${r.id === picked ? 'border-gold shadow-[0_0_0_3px_rgba(245,197,66,0.18)]' : 'border-line'}`}>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rival font-display text-[13px] font-bold text-[#1A0E05]">
                  {r.name.split(' ').map((w) => w[0]).join('')}
                </div>
                <div>
                  <div className="text-sm font-bold">{r.short}</div>
                  <div className="text-xs text-muted">{fmtB(l.worth)}</div>
                </div>
              </div>
              <div className="mt-2.5 flex h-2 overflow-hidden rounded bg-[#3A4360]">
                <div className="bg-rival" style={{ width: pct(stock.weight) }} />
              </div>
              <div className="mt-1.5 flex justify-between text-xs">
                <span className="font-semibold text-[#FF9E5E]">{stock.symbol} {pct(stock.weight)}</span>
                <span className="text-muted">Shield {pct(l.shield)}</span>
              </div>
            </button>
          )
        })}
      </div>
      <div className="py-5">
        <button className={gold} onClick={() => onPick(picked)}>Challenge {rivals.find((r) => r.id === picked)!.short} →</button>
      </div>
    </div>
  )
}

export function ChooseDay({ market, onPick, onBack }: { market: MarketFile; onPick: (day: string) => void; onBack: () => void }) {
  const days = playableDays(market)
  const [picked, setPicked] = useState(days.at(-1)!)
  const [month, setMonth] = useState(picked.slice(0, 7))
  const [y, m] = month.split('-').map(Number)
  const offset = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const shift = (k: number) => new Date(Date.UTC(y, m - 1 + k, 1)).toISOString().slice(0, 7)
  const arrow = 'flex h-11 w-11 items-center justify-center rounded-[10px] disabled:text-[#4A5370]'
  return (
    <div>
      <Back onClick={onBack} label="Back to rivals" />
      <Step n={2} title="Pick the battle day" />
      <div className="rounded-[14px] border border-line bg-panel p-3.5">
        <div className="flex items-center justify-between">
          <button className={arrow} aria-label="Previous month" disabled={shift(-1) < days[0].slice(0, 7)} onClick={() => setMonth(shift(-1))}>‹</button>
          <div className="font-display text-[17px] font-bold">{longDate(`${month}-01`, { month: 'long', year: 'numeric' })}</div>
          <button className={arrow} aria-label="Next month" disabled={shift(1) > days.at(-1)!.slice(0, 7)} onClick={() => setMonth(shift(1))}>›</button>
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i}>{d}</div>)}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
          {Array.from({ length: count }, (_, i) => {
            const d = `${month}-${String(i + 1).padStart(2, '0')}`
            const ok = days.includes(d)
            return (
              <button key={d} disabled={!ok} onClick={() => setPicked(d)} aria-label={longDate(d) + (ok ? '' : ', not playable')} aria-pressed={d === picked}
                className={`h-[38px] rounded-lg text-sm font-semibold ${d === picked ? 'bg-gold text-[#1A1405]' : ok ? 'bg-[#26304D]' : 'border border-dashed border-[#333C5A] text-[#4A5370]'}`}>
                {i + 1}
              </button>
            )
          })}
        </div>
        <div className="mt-2.5 flex gap-3.5 text-[11px] text-muted">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-[#26304D]" />Playable</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] border border-dashed border-[#4A5370]" />Closed / no data yet</span>
        </div>
      </div>
      <p className="mt-3 rounded-[14px] border border-line bg-panel p-3.5 text-[13px] leading-snug text-[#C7CEE3]">
        <b className="text-text">{longDate(picked)}</b> replays on your clock: the bell rings at <b className="text-text">09:30</b>, the fight ends at <b className="text-text">16:00</b> local time.
      </p>
      <div className="py-5">
        <button className={gold} onClick={() => onPick(picked)}>Equip loadout →</button>
      </div>
    </div>
  )
}

const COLORS = ['#4DA3FF', '#7C6BFF', '#2EC4B6', '#E05BB5', '#8FD14F']

export function Equip({ rival, market, startDay, onFight, onBack }: { rival: RivalInfo; market: MarketFile; startDay: string; onFight: (l: Loadout) => void; onBack: () => void }) {
  const [slots, setSlots] = useState<({ symbol: string; hp: number } | null)[]>([null, null, null, null, null])
  const [cashHp, setCashHp] = useState(0)
  const r = rivalLoadout(rival, market, startDay)
  const loadout = { slots: slots.filter((s) => s !== null && s.hp > 0) as Loadout['slots'], cashHp }
  const total = slots.reduce((t, s) => t + (s?.hp ?? 0), cashHp)
  const ready = validateLoadout(loadout) === null
  const taken = slots.flatMap((s) => (s ? [s.symbol] : []))
  const nextFree = (from: number) => {
    for (let k = 1; k <= TICKERS.length; k++) {
      const c = TICKERS[(from + k) % TICKERS.length]
      if (!taken.includes(c)) return c
    }
    return null
  }
  const put = (i: number, s: { symbol: string; hp: number } | null) => setSlots(slots.map((x, j) => (j === i ? s : x)))
  const step = 'h-10 w-10 rounded-lg bg-[#26304D] text-xl font-bold disabled:opacity-35'
  const hpRow = (hp: number, set: (hp: number) => void, sym: string) => (
    <>
      <button className={step} aria-label={`Less HP for ${sym}`} disabled={hp === 0} onClick={() => set(hp - 5)}>−</button>
      <div className="w-[34px] text-center font-display text-[17px] font-bold">{hp}</div>
      <button className={step} aria-label={`More HP for ${sym}`} disabled={total >= 100} onClick={() => set(hp + 5)}>+</button>
    </>
  )
  return (
    <div>
      <Back onClick={onBack} label="Back to day" />
      <div className="flex items-baseline justify-between pt-2">
        <h1 className="font-display text-[26px] leading-tight font-bold">Equip your loadout</h1>
        <div className="text-xs font-bold tracking-[0.12em] text-gold">STEP 3/3</div>
      </div>
      <div className="mt-1.5 text-[13px] text-muted">
        {rival.short} brings {r.slots.map((s) => <b key={s.symbol} className="text-[#FF9E5E]">{s.symbol} {pct(s.weight)}</b>)} + <b className="text-[#C7CEE3]">Shield {pct(r.shield)}</b> · {longDate(startDay)}
      </div>
      <div className="mt-3 flex justify-between text-[13px] font-bold">
        <span className="font-display tracking-wider">HP</span>
        <span className={total === 100 ? 'text-up' : 'text-[#FFC85C]'}>{total === 100 ? '100 / 100 · ready' : `${total} / 100 · ${100 - total} left`}</span>
      </div>
      <div className="mt-1.5 flex h-3.5 gap-0.5 overflow-hidden rounded-[7px] bg-line">
        {slots.map((s, i) => s && s.hp > 0 && <div key={i} style={{ width: `${s.hp}%`, background: COLORS[i] }} />)}
        {cashHp > 0 && <div className="bg-[#7F8AAD]" style={{ width: `${cashHp}%` }} />}
      </div>
      <div className="mt-3.5 flex flex-col gap-1.5">
        {slots.map((s, i) => s ? (
          <div key={i} className="flex h-12 items-center gap-1.5 rounded-[10px] border border-line bg-panel pr-1 pl-1.5">
            <button aria-label={`Swap ${s.symbol} for another stock`} disabled={!nextFree(TICKERS.indexOf(s.symbol))}
              onClick={() => put(i, { ...s, symbol: nextFree(TICKERS.indexOf(s.symbol))! })}
              className="h-[34px] w-[58px] shrink-0 rounded-[7px] font-display text-xs font-bold text-ground" style={{ background: COLORS[i] }}>{s.symbol}</button>
            <div className="flex-1" />
            {hpRow(s.hp, (hp) => put(i, { ...s, hp }), s.symbol)}
            <button aria-label={`Unequip ${s.symbol}`} onClick={() => put(i, null)} className="flex h-10 w-8 items-center justify-center text-[#7F8AAD]">✕</button>
          </div>
        ) : (
          <button key={i} onClick={() => put(i, { symbol: nextFree(-1)!, hp: 0 })}
            className="flex h-12 items-center gap-2.5 rounded-[10px] border-[1.5px] border-dashed border-[#333C5A] px-3.5 text-left text-[13px] text-[#7F8AAD]">
            + Slot {i + 1} · empty — tap to add a stock
          </button>
        ))}
        <div className="flex h-12 items-center gap-1.5 rounded-[10px] border border-line bg-panel pr-1 pl-1.5">
          <div className="flex h-[34px] w-[58px] items-center justify-center rounded-[7px] bg-[#3A4360] font-display text-xs font-bold">CASH</div>
          <div className="flex-1 text-xs text-muted">Never moves</div>
          {hpRow(cashHp, setCashHp, 'Cash')}
          <div className="w-8" />
        </div>
      </div>
      <div className="mt-2.5 text-xs text-[#7F8AAD]">Tap a stock badge to swap it for the next one.</div>
      <div className="py-5">
        <button className={gold} disabled={!ready} onClick={() => onFight(loadout)}>
          {ready ? 'Fight' : `Assign ${100 - total} more HP to fight`}
        </button>
      </div>
    </div>
  )
}
