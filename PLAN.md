# CourtVision AI — Personal ESPN Fantasy Basketball Manager

Act as a senior full-stack engineer, sports data engineer, and AI product developer.

Build a polished, functional personal fantasy basketball management application called CourtVision AI.

This application is exclusively for my personal ESPN Fantasy Basketball league initially. Do not build multi-user authentication or public account registration.

## 1. Requirements

- **Platform:** ESPN Fantasy Basketball.
- **League:** Private ESPN league.
- **Scoring:** Points league.
- **Primary objective:** Maximize chances of winning the current weekly matchup.
- **Live dashboard refresh:** Every 15 seconds.
- **Development environment:** Cursor.
- **Preferred frontend:** Next.js, React, TypeScript, Tailwind CSS, and shadcn/ui.
- **Backend:** Next.js server-side API routes.
- **Database:** SQLite with Prisma initially.
- **AI:** OpenAI API is optional. A rules-based recommendation engine is the default and must work with no LLM or paid API. If an API key is present later, OpenAI is used only through the backend.

## 2. Product vision

Build an intelligent fantasy basketball assistant that answers five questions:

1. How am I doing in my current weekly matchup?
2. Which of my players are playing right now, and how are they performing?
3. Which players should I consider dropping?
4. Which available free agents should I pick up?
5. Which streaming moves will give me the best chance of winning this week?

The application should prioritize weekly matchup outcomes over season-long player rankings.

## Permanent Transaction Safety Policy

This is a permanent application requirement, not a temporary development setting.

CourtVision AI must operate in recommendation-only mode.

The application must never automatically:

- Add a free agent.
- Drop a rostered player.
- Submit a waiver claim.
- Execute an ESPN transaction.
- Modify the ESPN roster.

All roster changes must remain under manual control.

The application may:

- Analyze the roster.
- Recommend pickups and drops.
- Simulate potential roster changes.
- Compare multiple transaction scenarios.
- Calculate projected fantasy point improvements.
- Display a suggested transaction.

Implement this restriction at the backend level.

Do not expose transaction execution functionality in the application.

Do not implement ESPN add, drop, or waiver transaction endpoints.

The Win My Week feature must only calculate and display recommendations.

Every recommendation must clearly state that no roster changes have been made.

## 3. ESPN integration

Integrate with ESPN Fantasy Basketball using its community-documented, unofficial Fantasy API.

Use the basketball game identifier `fba`.

Support private league authentication using:

- `SWID`
- `espn_s2`
- League ID
- Season year

Read credentials exclusively from server-side environment variables.

Create an `.env.example` containing placeholders:

```
ESPN_SWID=
ESPN_S2=
ESPN_LEAGUE_ID=
ESPN_SEASON_YEAR=
OPENAI_API_KEY=
```

`OPENAI_API_KEY` is optional. Leave it empty. The rules-based engine runs without it.

Never expose these credentials to the browser.

Never log cookie values or return them in API responses.

Implement a server-side ESPN client with:

- League information retrieval
- League scoring settings
- Team information
- My team identification
- Roster retrieval
- Current weekly matchup retrieval
- Free-agent player retrieval
- Player information retrieval
- Read-only player acquisition and transaction history when available

The ESPN client is read-only. Do not call ESPN endpoints that add a free agent, drop a player, submit a waiver claim, or otherwise change the roster.

Use appropriate ESPN API filters and request parameters.

Handle authentication errors, expired cookies, rate limits, missing data, and API schema changes gracefully.

Do not assume the league's scoring formula. Read the actual league settings and calculate fantasy points using the scoring configuration returned by ESPN.

If an endpoint is unsupported or its response schema is uncertain, inspect and validate the actual response before implementing dependent features.

## 4. NBA live statistics integration

Create a separate NBA data service.

The service should retrieve:

- Live player box scores
- Points
- Rebounds
- Assists
- Steals
- Blocks
- Turnovers
- Three-pointers
- Minutes played
- Field goals
- Free throws
- Game status
- Player game logs
- Upcoming NBA schedules

Create a provider abstraction so the NBA statistics provider can be replaced without rewriting the application.

Prioritize reliable data sources with documented access policies and reasonable rate limits.

Do not assume NBA live data is available every 15 seconds from an external provider.

Implement caching and request deduplication.

Match ESPN players to NBA players using stable player identifiers wherever possible. Use carefully validated name and team matching only as a fallback.

Do not silently merge players when a match is ambiguous.

## 5. Dashboard

Create a premium, modern basketball analytics dashboard.

Design direction:

- Dark theme by default.
- Professional sports analytics aesthetic.
- Clean typography.
- Subtle animations.
- Green accents for positive performance.
- Red accents for negative performance.
- Responsive desktop and mobile layouts.

Main navigation:

- Dashboard
- My Roster
- Live Games
- Free Agents
- AI Recommendations
- Streaming Planner
- Settings

### Dashboard layout

At the top, show:

- My ESPN team name
- Current matchup opponent
- Current matchup score
- Current projected matchup outcome, when reliable projections exist
- Number of active players
- Number of remaining player games this week
- Last successful data refresh

Below that, show:

#### Live Player Tracker

For each rostered player, display:

- Player name
- NBA team
- Position
- Opponent
- Game status
- Live fantasy points
- Minutes played
- Points
- Rebounds
- Assists
- Steals
- Blocks
- Turnovers

Clearly distinguish:

- Playing now
- Game upcoming
- Game finished
- Not playing today
- Injured or unavailable
- Unknown status

Do not invent live statistics or injury information.

#### Weekly matchup panel

Display:

- Current fantasy score
- Opponent's fantasy score
- Daily scoring breakdown
- Remaining scheduled games
- Projected final score
- Win probability, only if supported by a defensible projection model

Clearly label actual scores versus projected scores.

## 6. AI drop and pickup recommendation engine

This is the most important feature.

Create an AI-powered recommendation engine that analyzes my roster and all available free agents.

Evaluate:

- Season average fantasy points
- Last 7 days fantasy points
- Last 14 days fantasy points
- Recent minutes trends
- Usage and playing-time trends when available
- Injury status
- Upcoming schedule
- Remaining games this matchup week
- Back-to-back opportunities
- Expected fantasy production
- Opponent schedule
- My team's available roster positions
- Weekly matchup needs
- Acquisition and lineup restrictions

Create a weighted recommendation score that prioritizes this week's expected fantasy production.

Consider the following initial weighting:

- 35% projected fantasy production this week
- 25% games remaining this week
- 15% recent performance trend
- 10% minutes and opportunity trend
- 10% availability and injury risk
- 5% schedule quality

Make these weights configurable.

Avoid double-counting games played and projected production.

Adjust recommendations according to the actual remaining matchup period.

### Drop recommendations

For each rostered player, estimate whether keeping the player is more valuable than using that roster spot on an available free agent.

Display:

- Player name
- Current fantasy production
- Recent trend
- Upcoming schedule
- Expected remaining weekly production
- Suggested action
- Explanation
- Confidence level

Never recommend dropping a player solely because of one poor game.

### Pickup recommendations

For each recommended free agent, display:

- Player name
- NBA team
- Position
- Season fantasy average
- Recent fantasy average
- Upcoming games
- Expected fantasy points this week
- Why the player is valuable
- Best roster player to consider dropping

Show the expected difference in fantasy points from making the move.

Account for ESPN roster eligibility, waiver restrictions, acquisition limits, and position requirements when the data is available.

Recommendations are display-only. Do not add or drop players, submit waiver claims, or call any ESPN write endpoint. Every recommendation must state that no roster changes have been made. See Permanent Transaction Safety Policy.

## 7. Streaming planner

Build a dedicated streaming planner.

Analyze the remaining days of the current fantasy matchup week.

Identify free agents who have:

- Multiple games remaining
- Favorable playing opportunities
- Good recent minutes trends
- Reliable availability
- Strong expected fantasy production

Display the best streaming options ranked by expected fantasy points over the remaining matchup period.

Include a daily calendar showing:

- My rostered players' games
- Free-agent opportunities
- Games remaining
- Potential streaming replacements

Allow comparison of:

- **Option A:** Keep the current player.
- **Option B:** Drop the current player and add a streaming target.

Calculate the estimated fantasy point difference for the rest of the week.

Respect roster and transaction constraints when simulating options. Streaming comparisons are recommendations only and must state that no roster changes have been made.

## 8. Live refresh architecture

The frontend should refresh its dashboard data every 15 seconds.

Do not send a new request to ESPN and every NBA data provider every 15 seconds for every connected component.

Instead:

- Build server-side data services.
- Cache provider responses.
- Deduplicate simultaneous requests.
- Refresh NBA live data according to provider capabilities and rate limits.
- Refresh ESPN league data on an appropriate schedule.
- Let the frontend request the latest cached combined dashboard data every 15 seconds.
- Display the timestamp of the last successful upstream refresh.
- Preserve the last known good data when a provider fails.

Avoid duplicate polling when the browser tab is inactive.

Make refresh intervals configurable.

## 9. Recommendation engine and optional OpenAI

OpenAI API access is completely optional. There is no paid OpenAI account.

Build a fully functional rules-based fantasy basketball recommendation engine that works without any LLM or paid AI API.

The rules engine must:

- Calculate fantasy points using the actual ESPN league scoring settings.
- Rank available free agents based on projected fantasy points for the remaining matchup week.
- Compare free agents against current roster players.
- Recommend potential drops and pickups.
- Calculate expected fantasy point improvements.
- Account for remaining games, availability, playing time, and recent performance.
- Explain every recommendation using deterministic, transparent calculations.

Create an AI provider interface so OpenAI can be integrated later without rewriting the recommendation engine.

If `OPENAI_API_KEY` is missing, the application must continue working normally.

Do not show API errors or block any dashboard features because OpenAI is unavailable.

Label projections as estimates, not guaranteed outcomes.

When an OpenAI key is configured later, use the OpenAI API through a backend-only service that implements the same provider interface. The model may rewrite explanations in plain language. It must not replace scoring, ranking, or expected-point math.

The optional model should receive only structured, verified information:

- League scoring settings
- My roster
- Available free agents
- Current matchup
- Current player statistics
- Upcoming schedules
- Projected remaining games
- Player availability

Example explanation shape (illustrative, not actual player advice):

> Consider dropping Player A for Player B. Player B has three games remaining this week compared with Player A's one. Based on projected fantasy production and your remaining roster opportunities, the move could add approximately 24 fantasy points.

Require the recommendation engine to distinguish:

- Verified facts
- Statistical projections (labeled as estimates)
- Optional AI-generated explanations, shown only when the provider is configured and returns valid output

Do not allow the AI to invent player statistics, games, injuries, or projections.

Use structured JSON output and validate it before displaying any model-written text.

Do not use AI as a substitute for calculating actual fantasy points.

## 10. Database design

Use Prisma and SQLite.

Create appropriate models for:

- League
- Team
- Player
- Roster
- Matchup
- PlayerGameStats
- PlayerProjection
- FreeAgent
- Recommendation
- Transaction (simulated scenarios and recommendation history only; never an executed ESPN roster change)
- DataRefreshLog

Store historical snapshots where useful for trend analysis.

Do not store ESPN authentication cookies in the database.

## 11. API architecture

Create backend routes for:

- `GET /api/health`
- `GET /api/espn/league`
- `GET /api/espn/roster`
- `GET /api/espn/matchup`
- `GET /api/espn/free-agents`
- `GET /api/nba/live`
- `GET /api/dashboard`
- `GET /api/recommendations`
- `GET /api/streaming`

All of these routes are read-only. Do not add routes that execute ESPN transactions, including add, drop, waiver, or roster-modification endpoints.

Use consistent TypeScript response types.

Recommendation and Win My Week responses must include a clear statement that no roster changes have been made.

Validate all external data before using it.

Return useful error messages without exposing credentials or internal secrets.

## 12. Testing and reliability

Create tests for:

- ESPN authentication
- ESPN response parsing
- Fantasy point calculations
- Player identity matching
- Live score aggregation
- Free-agent ranking
- Drop recommendations
- Weekly schedule calculations
- Streaming comparisons
- Cache expiration

Include sample fixture data for local development.

The application must have a demo mode that works without ESPN credentials.

Demo data must be clearly labeled as simulated.

## 13. Development instructions

Work in phases.

Do not attempt to build every feature in one enormous code-generation step.

Do not leave core functionality as fake buttons or static mockups.

Do not claim an integration works until it has been tested against actual provider responses.

If an API requires additional credentials or has access limitations, explain that clearly and provide the next step.

After each phase:

- Run TypeScript checks.
- Run tests.
- Fix errors.
- Explain what was completed.
- Identify anything requiring input.

### Phase 1

- Inspect the project.
- Initialize Next.js and TypeScript.
- Install dependencies.
- Set up Tailwind and shadcn/ui.
- Set up Prisma and SQLite.
- Create the application layout.
- Build the dashboard using clearly labeled mock data.

### Phase 2

- Implement ESPN authentication.
- Retrieve league settings.
- Retrieve my roster.
- Retrieve weekly matchup information.
- Validate all response data.

### Phase 3

- Implement NBA statistics integration.
- Build player identity matching.
- Combine ESPN and NBA data.
- Implement server-side caching.

### Phase 4

- Implement the free-agent database.
- Build fantasy point projections from league scoring settings.
- Build the rules-based drop and pickup rankings with deterministic explanations.
- Define the AI provider interface with a no-op implementation used when `OPENAI_API_KEY` is absent.
- Build the streaming planner.
- Label all projections as estimates.

### Phase 5

- Keep the app fully functional with no OpenAI key.
- If a key is added later, plug OpenAI into the existing provider interface.
- Generate optional explanations from verified structured data only.
- Add recommendation confidence and supporting evidence from the rules engine.
- Add refresh and error handling.
- Never surface OpenAI errors or block dashboard features when the key is missing.

Start with Phase 1. Inspect the project, create the files, install dependencies, and build the first working dashboard. Then proceed through the phases in order, asking for credentials or configuration only when actually needed.
