# Beat the billionaire

Pick a billionaire. Start with their estimated fortune in play money. Trade real stocks at real prices, and finish richer than they are.

This is project C from [MyNewWish/newjourney#18](https://github.com/MyNewWish/newjourney/issues/18). There's no real money: market data is public, trades are simulated, and each player's game stays in their own browser.

## How a player plays

1. **Pick a rival.** There are eight: Musk, Bezos, Zuckerberg, Ellison, Page, Huang, Buffett and Gates. Each card shows their modeled fortune and how much of it is one stock, for example "40% in TSLA" for Musk or "96% in META" for Zuckerberg.
2. **Pick a race.**
   - **Time machine:** start 1, 3, 6, 12 or 24 months ago, or on a random day. Then move the calendar yourself with *Next day*, *Next week*, *Next month* or *To the end*. A full year takes about ten minutes, and the race ends at today's close.
   - **Live race:** start today. Trades fill at the latest quote, and the race moves with the real market as the prices refresh.
3. **Trade.** You can trade 30 stocks and funds: the billionaires' own companies, index funds (SPY, QQQ), plus bonds, gold and bitcoin funds. Enter an amount like `10B`, `500M` or `25%`. Shares can be fractional, there are no fees, and there are no limits (decision 7 in the issue).
4. **Watch the race.** The page shows both fortunes, the gap, a two-lane race track, and a chart of your wealth against the rival's.
5. **Read "What moved".** Each step says why things moved, for example: "TSLA −4.2%, so Musk lost $12.59B. Your NVDA +4.8%: you made $18.18B."
6. **Check "Against every rival".** One portfolio is compared with all eight billionaires. Your stake equals your rival's fortune, so you beat any billionaire whose return is lower than yours. One race can tell you "you'd have beaten 6 of 8."
7. **The twist.** *Copy their bet* gives you the rival's exact mix, so you tie them. The lesson is built into the game: you only win by disagreeing with the billionaire's one big bet and being right.

## How a player keeps playing

**Built now:**

| Hook | How it brings players back |
|---|---|
| **Live races move without you** | Your stocks and your rival's keep moving after you leave. When you come back, the "What moved" feed says what happened since your last visit ("Since Dec 12: TSLA +3.1%, so Musk gained $8.2B"). |
| **One race per rival, saved** | The "Your races" list keeps every race, each with Continue and its ahead/behind status. "I beat Musk, now Buffett" is a natural next goal, and Buffett is hard to beat because his fortune is spread across many businesses. |
| **Rematch the time machine** | Every start date is a new puzzle. *Surprise me* starts on a random day. |
| **Badges** | First trade, Took the lead, Still ahead (5+ days), A billion up, Spread it out (5+ stocks), and Beat the big bet (won with a spread-out portfolio). |
| **Bragging text** | A ready-made, copyable line, for example: "I'm beating Elon Musk by $77.37B in a time-machine race from Dec 12, 2025. 47 trading days in: me +4.8%, Musk −5.8%." This fits the issue's leaning toward comedy and bragging. |

**Suggested next steps, in order of value:**

1. **Share image.** A screenshot-style card (you vs the rival, the gap, a small chart) made in the browser with canvas. Share images get passed around far more than text. The newjourney site already renders share images with satori, so its OG-image code can be reused.
2. **Weekly season.** Every Monday everyone starts a live race against the same rival, and it ends at Friday's close. The result card says "Week 51: I beat Bezos by $2.1B." This gives players a regular reason to return. It needs no server, because everyone uses the same prices and the same start.
3. **Challenge link.** Put the rival, the start date and your trades in the URL (they're small). A friend opens it, plays the same time-machine race, and sees your line as a third "ghost" line on the chart.
4. **Morning recap.** Show one line on open: "While you were away: you +1.2%, Musk −0.4%. You took the lead." After that, an opt-in daily notification in the Android and iOS apps (issue: web first, then mobile).
5. **Streaks and milestones.** Count days in a row with a check-in on a live race, and mark milestones: first day ahead, a week ahead, and the first $1B lead.
6. **Explain the loss.** At the end of a lost race, show the one decision that cost the most ("Selling NVDA on Mar 3 cost you $41B"). This builds learning into the game without lecturing.
7. **Harder rivals.** Unlock rivals by difficulty. Buffett and Gates are diversified and steady, so they're hard to beat in a crash. Musk and Ellison are concentrated and volatile, so a single good guess can beat them.

## How the numbers work

- **Prices** come from Yahoo Finance's public chart API, with no key: two years of daily closes plus the latest quote, which is usually about 15 minutes old. `scripts/fetch-market.mjs` writes `data/market.json`, lined up on the trading days of SPY.
- **Rival fortunes** are calculated as public shares × the real price, plus a fixed estimate for private stakes (SpaceX and xAI for Musk, Blue Origin for Bezos, Cascade for Gates). This is decision 4 in the issue. **The holdings and private estimates in `data/rivals.json` are rough.** Check them against the Forbes or Bloomberg lists and edit the file. The daily correction against published numbers isn't built yet.
- **Rules** are in `src/engine.js`. It's pure functions, tested in `test/engine.test.mjs`. A race is plain JSON (start, cash, positions, trades), saved in `localStorage` under `btb.v1`.

## Run it

```bash
npm test
```

```bash
npm run serve   # then open http://localhost:8080
```

```bash
npm run data    # refresh data/market.json (behind a proxy: NODE_USE_ENV_PROXY=1)
```

```bash
npm run build   # dist/index.html: the whole game in one file
```

There's nothing to install: it's plain HTML and ES modules, and the tests use Node's built-in test runner.

## Deploy

`.github/workflows/pages.yml` deploys to GitHub Pages on every push. It also runs every 15 minutes during US market hours, and once after the close, to fetch fresh prices. Those prices are deployed with the site but not committed, so the repo history doesn't grow. To turn it on, go to Settings → Pages → Source and choose GitHub Actions.
