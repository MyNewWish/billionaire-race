// How to play: shown on the first start and from the header's ? button.
import { gold } from './NewBattle'

const RULES: [string, React.ReactNode][] = [
  ['Pick a rival', 'Choose a billionaire. You start with the same fortune as them.'],
  ['Pick a start day', 'Your battle begins on that trading day.'],
  ['Equip your loadout', <>Up to 5 stocks plus Cash. Share <b className="text-text">100 HP</b> between them in steps of 5. The loadout is locked for the whole battle.</>],
  ['Watch it replay', 'Each trading day replays on your clock one day late, from real market data. No real money.'],
  ['Win or lose', <>You win when your fortune reaches <b className="text-up">150%</b> of your rival's. You lose at <b className="text-down">50%</b>.</>],
  ['Keep it going', 'Run up to 5 live battles at once. Each result pops up once.'],
]

export function Intro({ onStart }: { onStart: () => void }) {
  return (
    <div className="pt-4 pb-6">
      <div className="text-xs font-bold tracking-[0.12em] text-gold">HOW TO PLAY</div>
      <h1 className="mt-1 font-display text-[28px] leading-tight font-bold">Beat a billionaire at the market</h1>
      <ol className="mt-4 flex flex-col gap-2">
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
      <button onClick={onStart} className={`${gold} mt-5`}>Start</button>
    </div>
  )
}
