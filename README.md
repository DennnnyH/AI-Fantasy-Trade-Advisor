# CourtVision AI

A personal ESPN Fantasy Basketball assistant for one H2H points league. It reads your roster, matchup, free agents, and NBA schedule, then suggests pickups and drops. It does not add, drop, or submit waiver claims. You make every roster change on ESPN.

OpenAI is optional. Leave `OPENAI_API_KEY` empty and the rules-based assistant still answers from your league data.

## Setup

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

In `.env`, set:

- `ESPN_SWID` and `ESPN_S2` from your logged-in ESPN browser cookies
- `ESPN_LEAGUE_ID` for your private league
- `ESPN_SEASON_YEAR` for the ESPN fantasy season (this league uses `2027`)
- `DATABASE_URL="file:./dev.db"`

Cookies stay on the server. They are not stored in the database or shown in the browser.

If ESPN credentials are missing or the league request fails and there is no saved snapshot, the dashboard shows labeled simulated data. It does not mix demo players into a real league.

## How to use it

1. Open **Dashboard**. Confirm the league name, your team, and the current score. The score and live box-score columns refresh while the tab is open. Season fantasy points stay in the season column. A player with no game is not given another player’s line.
2. Open **My Roster** and **Free Agents** to check who is on your team and who ESPN lists as a free agent or on waivers. Ownership percentage is not the same as being available.
3. Open **AI Recommendations** and click **WIN MY WEEK**. The page ranks pickups, drop candidates, and up to two simulated swaps. Each number is either an ESPN statistic or a labeled projection. A projected lead favors reliable players. A projected deficit favors higher-upside adds. The margin is not a win probability.
4. Open **Streaming Planner** for the best available player on each remaining matchup day. Those names are alternatives. They do not all fit on one roster spot, and extra games do not automatically mean more value.
5. Open **Simulate Move** to compare your current projected margin with the top suggested swap. Nothing is sent to ESPN.
6. Open **CourtVision AI** and ask in plain language, for example:
   - Who should I pick up today?
   - Should I drop Andrew Wiggins for Dillon Brooks?
   - Am I going to win this week?
   - What if I drop Andrew Wiggins?

   A follow-up uses the players named earlier in that browser session. If you ask the assistant to add or drop someone, it explains the comparison and tells you to make the move on ESPN.
7. Make the roster change yourself on ESPN, then refresh CourtVision.

**Live Games** shows today’s box scores for matched players. **Settings** shows whether ESPN and OpenAI are configured, without revealing secret values.

## Checks

```bash
npm run typecheck
npm test
npm run build
```
