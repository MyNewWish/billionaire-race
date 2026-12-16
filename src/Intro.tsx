// How to play: page 1 (the hook) on the first start, page 2 (the rules) from it or the header's ? button.
import { useEffect } from 'react'
import { gold } from './NewBattle'

const RULES: [string, React.ReactNode][] = [
  ['Choose your opponent', 'Elon Musk, Jeff Bezos, Warren Buffett and 5 more. You enter the ring with exactly their fortune.'],
  ['Pick the battle day', 'The bell rings at that day\'s market open.'],
  ['Gear up', <>Equip up to 5 stocks plus a Cash shield, and split <b className="text-text">100 HP</b> between them. No changing gear once the fight starts.</>],
  ['Fight every trading day', 'Real market data replays on your clock, one day late. Every tick moves you and your rival.'],
  ['Knock them out', <>Reach <b className="text-up">150%</b> of their fortune and you win. Drop to <b className="text-down">50%</b> and you're knocked out.</>],
  ['Run your league', 'Up to 5 live battles at once. Beat Musk, then go after Buffett.'],
]

export function Intro({ page, onNext, onStart }: { page: 1 | 2; onNext: () => void; onStart: () => void }) {
  useEffect(() => { scrollTo(0, 0) }, [page]) // the rules open at their top, not where page 1 was scrolled
  if (page === 1) return (
    <div className="pt-4 pb-6">
      <div className="text-xs font-bold tracking-[0.12em] text-gold">HOW TO PLAY</div>
      <h1 className="mt-1 font-display text-[30px] leading-tight font-bold">Think you can out-invest <span className="text-rival">Elon Musk</span>?</h1>
      <p className="mt-2 text-[14px] leading-snug text-[#C7CEE3]">Pick a billionaire, equip a loadout of real stocks and beat them at their own game. Most of Musk's fortune is in private companies that never move here, so one sharp loadout can take him down.</p>
      <div className="mt-4 flex items-center justify-between rounded-[14px] border border-line bg-panel px-4 py-3 font-display font-bold">
        <span className="text-[22px] text-you">YOU</span>
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gold text-[#1A1405]" role="img" aria-label="versus">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path strokeWidth="1" strokeLinejoin="round" d="M2.5 2.5 16.9 15.1 15.1 16.9zM21.5 2.5 7.1 15.1 8.9 16.9z" /><path d="M13.6 18.4 18.4 13.6M16 16l3 3M10.4 18.4 5.6 13.6M8 16l-3 3" /><circle cx="20" cy="20" r="1.8" stroke="none" /><circle cx="4" cy="20" r="1.8" stroke="none" /></svg>
        </span>
        <span className="text-[22px] text-rival">MUSK</span>
      </div>
      <button onClick={onNext} className={`${gold} mt-5`}>How to play →</button>
    </div>
  )
  return (
    <div className="pt-4 pb-6">
      <div className="text-xs font-bold tracking-[0.12em] text-gold">HOW TO PLAY</div>
      <ol className="mt-2 flex flex-col gap-2">
        {RULES.map(([title, text], i) => (
          <li key={title} className="flex gap-3 rounded-[14px] border border-line bg-panel p-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold font-display text-sm font-bold text-[#1A1405]">{i + 1}</span>
            <div>
              <div className="font-display text-[15px] font-bold uppercase tracking-wide">{title}</div>
              <p className="mt-0.5 text-[13px] leading-snug text-[#C7CEE3]">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <button onClick={onStart} className={`${gold} mt-5`}>Pick your opponent →</button>
    </div>
  )
}
