# Glossary

- **Battle**: a duel against one billionaire (the rival) that runs over many trading days. Both sides start with the rival's fortune at the open of the start day. One session is replayed per trading day until a finish line is crossed.
- **Live / Won / Lost**: the only three states of a Battle. **Won** at the first moment your fortune reaches 150% of the rival's; **Lost** at the first moment it falls to 50%. Otherwise **Live**. A Won or Lost Battle is frozen and never changes again.
- **Display moment**: the US market time a Live Battle's figures are shown at. It always ticks: now, stepped back 6 h at a time until inside 09:30–16:00 ET of a session in the data, so it can jump back about 6 h a few times a day. Display only: Won/Lost timing keeps the replay clock.
- **Loadout**: what you bring to a Battle: up to 5 stock Slots plus the Cash slot, sharing exactly 100 HP. It is locked when the Battle starts.
- **Slot**: one stock in a loadout, with its HP. Symbols are distinct; there are at most 5 Slots.
- **HP**: the share of your starting fortune put in a slot, in steps of 5. A loadout's HP adds up to exactly 100.
- **Shield**: the grey part of the rival's loadout: their "other" assets (private stakes, cash) that do not move.
- **Cash slot**: the player's always-available slot that holds its value (moves 0%). It takes whatever HP the stock Slots do not use; the player does not set it directly.
- **Baseline**: the market data for the last 12 completed months, bundled into the release.
- **Delta**: the market data for the current month up to the latest completed session, refreshed twice a day on the `data` branch. Same shape as the Baseline; the client concatenates them.
- **Out of sync**: the header icon shown when the Delta fetch failed or the newest data lags the last completed US trading session. The game stays playable.
