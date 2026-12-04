# CourtVision AI

Personal ESPN Fantasy Basketball dashboard. Phase 1 runs entirely on clearly labeled simulated data. ESPN, NBA, and OpenAI calls are not made yet.

OpenAI is optional. The app works with `OPENAI_API_KEY` empty.

## Setup

```bash
npm install
cp .env.example .env
```

Set a SQLite URL in `.env` if it is missing:

```bash
DATABASE_URL="file:./dev.db"
```

Create the local database:

```bash
npx prisma generate
npx prisma db push
```

## Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Checks

```bash
npm run typecheck
npm test
```

## What this phase includes

- Dark dashboard, roster, live tracker, free agents, recommendations, streaming comparison, and settings.
- Simulated players and scores, marked as simulated.
- Server routes for health, dashboard, ESPN, NBA, recommendations, and streaming. They return demo payloads.
- ESPN and NBA provider boundaries that do not send credentials.
- Prisma models for league, team, player, roster, matchup, stats, projections, free agents, recommendations, transactions, and refresh logs. Cookies are not stored.

Live league data starts in Phase 2, after ESPN credentials are used on the server.
