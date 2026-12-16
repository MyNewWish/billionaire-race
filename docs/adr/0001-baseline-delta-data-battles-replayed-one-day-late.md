# Baseline + delta data, multi-day battles replayed one day late

We only have historical market data (1-hour bars from Yahoo), yet players are in every timezone and want to come back each day. So a **Battle** replays the session of trading day S on the player's **local** clock on the next trading day after S, from 09:30 (open) to 16:00 (close), with figures smoothed between hourly bars. Day 1 is the start day's session; sessions whose replay time has passed are counted at once, so a Battle started in the past catches up to today and then moves one session per trading day. It ends at 150% (Won) or 50% (Lost) of the rival's fortune.

The data is split into a **Baseline** (the last 12 completed months, bundled into the release) and a **Delta** (the current month, refreshed at 22:30 and 06:00 UTC by a scheduled job committing to an orphan `data` branch). Both share one shape, so the client concatenates them. On the 1st of a month the job folds the finished month into the Baseline, trims it to 12 months, empties the Delta and triggers a release rebuild. The client fetches the Delta only when its copy is older than the latest scheduled run, and shows **Out of sync** if the fetch fails or the data lags.

## Considered options

- **Live intraday data, redeploying the site every 15 minutes** (the old app): ties play to US market hours, churns deploys, and Yahoo's free data is delayed anyway. Rejected.
- **One growing data file**: grows without limit and makes every refresh re-download history. Rejected in favour of a fixed-size Baseline plus a small Delta.

## Consequences

- The game is always at least one day behind the real market; this is by design and is never shown as stale.
- A Battle's result is fully determined by data plus the clock, so only the loadout, start day and final outcome are stored.
