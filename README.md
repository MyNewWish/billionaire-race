# Billionaire Race

**Beat the Billionaire.** A free stock-market battle game: pick a billionaire, equip real stocks, and beat their fortune one trading day at a time.

### [▶ Play now](https://billionaire-race.mynewwish.com/)

<p>
  <img src="docs/screenshots/intro.png" alt="The intro: Think you can out-invest Elon Musk? YOU versus MUSK" width="250">
  <img src="docs/screenshots/battle.png" alt="A live Battle against Musk, with both fortunes and the battle log" width="250">
  <img src="docs/screenshots/battles.png" alt="Your battles: a list of your Battles with their progress" width="250">
</p>

## How a Battle works

1. **Pick a rival.** Elon Musk, Jeff Bezos, Warren Buffett and 5 more. You start with exactly their fortune.
2. **Pick the start day.** The bell rings at that day's market open.
3. **Equip your Loadout.** Put up to 5 stocks in Slots and split **100 HP** between them. Whatever HP you don't use goes to Cash, which never moves. Your Loadout is locked once the fight starts.
4. **Fight every trading day.** Real market data replays on your clock, one day late. Every tick moves you and your rival. Most of a billionaire's fortune is a Shield of private stakes that never moves, so one sharp Loadout can take them down.
5. **Win or lose.** Reach **150%** of your rival's fortune and you've **Won**. Fall to **50%** and you've **Lost**. Until then the Battle is **Live**.

You can run up to 5 Live Battles at once.

## FAQ

**Is it real money?** No. Nothing is bought or sold. It's a game played on real market prices.

**Do I need an account?** No. Your Battles are saved in your browser on this device.

**Are the prices real?** Yes. They are real US stock prices, replayed one day late.

**Is it free?** Yes.

## Run it locally

```sh
npm install
npm run dev     # Vite dev server
npm test        # Vitest
npm run build   # type-check + production build to dist/
```

Spec: issue #1. Vocabulary: [GLOSSARY.md](GLOSSARY.md). Decisions: [docs/adr](docs/adr).
