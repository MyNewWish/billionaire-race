import { useEffect, useRef, useState } from 'react'
import type { MarketFile } from './data/market'
import { cachedMarket, sync } from './data/sync'
import rivalsFile from '../data/rivals.json'
import { battle, canStart, deleteBattle, displayedBattle, displayMoment, evaluate, liveBattles, localClock, pendingResults, record, type Battle } from './game/game'
import { Battles, LiveSwitcher } from './Battles'
import { ChooseDay, ChooseRival, Equip, type RivalInfo } from './NewBattle'
import { LiveBattle } from './LiveBattle'
import { Result, ResultCard } from './Result'
import { Intro } from './Intro'
import { finishIntro, setSound, showIntro, soundOn } from './prefs'
import { share } from './share'
import { unlock } from './sound'

const rivals = rivalsFile.rivals as unknown as RivalInfo[]
const loadBattles = (): Battle[] => JSON.parse(localStorage.getItem('battles') ?? '[]')
const saveBattles = (list: Battle[]) => (localStorage.setItem('battles', JSON.stringify(list)), list)

// Which screen is open; 'home' is the Your battles list.
type Screen =
  | { name: 'intro'; page: 1 | 2 }
  | { name: 'home' }
  | { name: 'rival' }
  | { name: 'day'; rivalId: string }
  | { name: 'equip'; rivalId: string; startDay: string }
  | { name: 'live'; battleId: string }
  | { name: 'result'; battleId: string }

const shortDate = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// baseline: the bundled Baseline; the cached Delta is merged in at once, sync() fetches a newer one.
export default function App({ baseline }: { baseline: MarketFile }) {
  const [market, setMarket] = useState(() => cachedMarket(baseline, localStorage))
  const [outOfSync, setOutOfSync] = useState<boolean | null>(null)
  // On open, on returning to the tab and every 10 minutes; sync() decides whether to fetch.
  useEffect(() => {
    const run = () => sync(baseline, fetch, localStorage, new Date()).then((r) => {
      setMarket((m) => (JSON.stringify(m) === JSON.stringify(r.market) ? m : r.market)) // re-evaluate only on new data
      setOutOfSync(r.outOfSync)
    })
    const onShow = () => document.visibilityState === 'visible' && run()
    run()
    const id = setInterval(run, 10 * 60_000)
    document.addEventListener('visibilitychange', onShow)
    return () => (clearInterval(id), document.removeEventListener('visibilitychange', onShow))
  }, [baseline])
  const lastDay = Object.keys(market.days).sort().at(-1)
  const [battles, setBattles] = useState(loadBattles)
  const rival = (id: string) => rivals.find((r) => r.id === id)!
  // Stores each Battle's finish moment and outcome. Runs on open, after a sync (market changes) and on create.
  const withResult = (b: Battle): Battle => {
    const { finishAt, outcome } = evaluate(b, market, rival(b.rivalId), localClock(new Date()))
    return { ...b, finishAt, outcome }
  }
  useEffect(() => { setBattles((list) => saveBattles(list.map(withResult))) }, [market])
  const [screen, setScreen] = useState<Screen>(() => (showIntro(localStorage) ? { name: 'intro', page: 1 } : { name: 'home' }))
  const home = () => setScreen({ name: 'home' })
  // Browsers only allow audio after a user gesture: any tap or keypress unlocks it.
  useEffect(() => {
    addEventListener('pointerdown', unlock)
    addEventListener('keydown', unlock)
    return () => (removeEventListener('pointerdown', unlock), removeEventListener('keydown', unlock))
  }, [])
  const [sound, setSoundState] = useState(() => soundOn(localStorage))
  const toggleSound = () => (setSound(localStorage, !sound), setSoundState(!sound))
  const [shareNote, setShareNote] = useState('')
  const noteTimer = useRef(0)
  const note = (text: string, ms: number) => (clearTimeout(noteTimer.current), setShareNote(text), noteTimer.current = setTimeout(() => setShareNote(''), ms))
  // 'none': sheet and clipboard both refused (e.g. iOS NotAllowedError), so show the link to copy by hand.
  const onShare = () => share(navigator).then((r) => r === 'copied' ? note('Link copied', 2000) : r === 'none' && note('Copy: billionaire-race.mynewwish.com', 8000))
  const icon = 'flex size-8 min-[400px]:size-9 items-center justify-center rounded-full text-muted hover:text-text'
  const open = screen.name === 'live' && battles.find((b) => b.id === screen.battleId)
  const done = screen.name === 'result' && battles.find((b) => b.id === screen.battleId)
  // Result cards: checked every second so a card pops up as the clock passes finishAt.
  const [now, setNow] = useState(() => localClock(new Date()))
  // Display-only market moment: always ticks; may jump back ~6h a few times a day (display only, by design).
  const [moment, setMoment] = useState(() => displayMoment(market, Date.now()))
  useEffect(() => {
    const tick = () => (setNow(localClock(new Date())), setMoment(displayMoment(market, Date.now())))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [market])
  const shown = (b: Battle) => displayedBattle(b, market, rival(b.rivalId), moment, now)
  const card = pendingResults(battles, now)[0]
  const cardView = card && battle(market, rival(card.rivalId), card.loadout, card.startDay, card.finishAt!)
  const doneView = done && battle(market, rival(done.rivalId), done.loadout, done.startDay, done.finishAt!) // frozen at the finish
  const seen = (id: string) => setBattles((list) => saveBattles(list.map((b) => (b.id === id ? { ...b, resultSeen: true } : b))))

  const lives = liveBattles(battles, now).reverse() // newest first, as in the list
  const { won, lost } = record(battles, now)
  const empty = !battles.some((b) => !b.deleted) // no Battles to list: home is Pick rival
  return (
    <div className="mx-auto min-h-screen max-w-[430px] px-4">
      <header className="relative flex items-center gap-1 border-b border-line py-4">
        <a href="https://mynewwish.com/" aria-label="MyNewWish home" className={icon}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9v12h14V9" /><path d="M10 21v-6h4v6" /></svg>
        </a>
        <h1 className="font-display text-[15px] min-[400px]:text-xl font-bold uppercase tracking-wide">
          Beat the <span className="text-gold">Billionaire</span>
        </h1>
        <div className="ml-auto flex items-center">
        <button onClick={() => setScreen({ name: 'intro', page: 2 })} aria-label="How to play" className={icon}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>
        </button>
        <button onClick={onShare} aria-label="Share" className={icon}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
        </button>
        <button onClick={toggleSound} aria-label="Sound" aria-pressed={sound} className={icon}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z" />{sound ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="m22 9-6 6M16 9l6 6" />}</svg>
        </button>
        <span className="whitespace-nowrap text-[13px] font-semibold text-muted">{won}W · {lost}L</span>
        {outOfSync === false && (
          <span role="img" aria-label="Synced" className="ml-1 flex items-center rounded-full bg-[#12301F] p-1 text-up">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
          </span>
        )}
        {outOfSync && (
          <span className="flex items-center gap-1 rounded-full bg-[#3A2A0C] px-1.5 py-1 text-xs font-semibold text-[#FFC85C]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15 6.7L3 16" /><path d="M3 12a9 9 0 0 1 15-6.7L21 8" /><path d="M12 8v5" /><path d="M12 16h.01" /></svg>
            Out of sync
          </span>
        )}
        </div>
        <div role="status" aria-live="polite" className="absolute right-0 top-full z-10 mt-1">{shareNote && <p className="select-text rounded-full border border-line bg-panel px-3 py-1 text-xs font-semibold">{shareNote}</p>}</div>
      </header>
      {outOfSync && lastDay && (
        <p role="status" className="mt-3 rounded-[10px] border border-[#5A4415] bg-[#241C0A] px-3 py-2.5 text-[13px] leading-snug text-[#F3DFAE]">
          Couldn't fetch new data. You can still play every day up to {shortDate(lastDay)}.
        </p>
      )}
      {screen.name === 'intro' && <Intro page={screen.page} onNext={() => setScreen({ name: 'intro', page: 2 })} onStart={() => (finishIntro(localStorage), unlock(), home())} />}
      {screen.name === 'home' && !empty && (
        <Battles battles={battles} rival={rival} canStart={canStart(battles, localClock(new Date()))}
          view={shown}
          onOpen={(b, state) => setScreen(state === 'live' ? { name: 'live', battleId: b.id } : { name: 'result', battleId: b.id })}
          onDelete={(id) => setBattles(saveBattles(deleteBattle(battles, id, localClock(new Date()))))}
          onNew={() => setScreen({ name: 'rival' })} />
      )}
      {(screen.name === 'rival' || (screen.name === 'home' && empty)) && (
        <ChooseRival rivals={rivals} market={market} onPick={(rivalId) => setScreen({ name: 'day', rivalId })}
          onBack={empty ? undefined : home} />
      )}
      {screen.name === 'day' && (
        <ChooseDay market={market} onBack={() => setScreen({ name: 'rival' })}
          onPick={(startDay) => setScreen({ name: 'equip', rivalId: screen.rivalId, startDay })} />
      )}
      {screen.name === 'equip' && (
        <Equip rival={rival(screen.rivalId)} market={market} startDay={screen.startDay}
          onBack={() => setScreen({ name: 'day', rivalId: screen.rivalId })}
          onFight={(loadout) => {
            if (!canStart(battles, localClock(new Date()))) return home() // e.g. a Rematch at the cap
            const b = withResult({ id: crypto.randomUUID(), rivalId: screen.rivalId, startDay: screen.startDay, loadout })
            setBattles(saveBattles([...battles, b]))
            setScreen({ name: 'live', battleId: b.id })
          }} />
      )}
      {open && (
        <LiveBattle rivalName={rival(open.rivalId).short} onBack={home} 
          nav={lives.length > 1 && lives.some((b) => b.id === open.id) && (
            <LiveSwitcher rivalName={rival(open.rivalId).short} index={lives.findIndex((b) => b.id === open.id)} count={lives.length}
              onGo={(i) => setScreen({ name: 'live', battleId: lives[i].id })} />
          )}
          view={shown(open)} moment={moment} />
      )}
      {done && doneView && (
        <Result rivalName={rival(done.rivalId).short} outcome={done.outcome!} record={record(battles, localClock(new Date()))}
          view={doneView}
          onBack={home} onRematch={() => setScreen({ name: 'day', rivalId: done.rivalId })} />
      )}
      {card && cardView && (
        <ResultCard key={card.id} rivalName={rival(card.rivalId).short} outcome={card.outcome!} record={record(battles, now)}
          view={cardView} onClose={() => seen(card.id)}
          onBack={() => (seen(card.id), home())}
          onRematch={() => (seen(card.id), setScreen({ name: 'day', rivalId: card.rivalId }))} />
      )}
    </div>
  )
}
