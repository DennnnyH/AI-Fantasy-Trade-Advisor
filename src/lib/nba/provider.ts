import { classifyGameState, parseSummaryPlayers, type BoxLine } from "./box";

export type ScheduledGame = {
  eventId: string;
  state: "pre" | "in" | "post" | "unknown";
  detail: string;
  startTime: string | null;
  home: string;
  away: string;
};

export type NbaSlate = {
  provider: "espn-site";
  simulated: false;
  date: string;
  fetchedAt: string;
  stale: boolean;
  games: ScheduledGame[];
  players: BoxLine[];
  error: string | null;
};

export type NbaStatsProvider = {
  id: "espn-site";
  simulated: false;
  getSlate(options: { rosterAthleteIds: string[]; rosterTeams: string[]; now?: Date }): Promise<NbaSlate>;
};

const MIN_GAP_MS = 1000;
const LIVE_TTL_MS = 15_000;
const FINAL_TTL_MS = 6 * 60 * 60 * 1000;
const SCOREBOARD_IDLE_TTL_MS = 5 * 60 * 1000;

let lastRequestAt = 0;
const inflight = new Map<string, Promise<unknown>>();
const eventCache = new Map<string, { expires: number; players: BoxLine[]; state: string }>();
const scoreboardCache = new Map<string, { expires: number; body: Scoreboard }>();
let lastSlate: NbaSlate | null = null;

type Scoreboard = {
  events?: {
    id?: string;
    date?: string;
    competitions?: {
      status?: { type?: { state?: string; completed?: boolean; shortDetail?: string } };
      competitors?: { homeAway?: string; team?: { abbreviation?: string } }[];
    }[];
  }[];
};

function nbaDate(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts.replaceAll("-", "");
}

function addDays(yyyymmdd: string, days: number): string {
  const year = Number(yyyymmdd.slice(0, 4));
  const month = Number(yyyymmdd.slice(4, 6));
  const day = Number(yyyymmdd.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

async function espnGet(url: string): Promise<unknown> {
  const existing = inflight.get(url);
  if (existing) return existing;
  const run = (async () => {
    const wait = Math.max(0, MIN_GAP_MS - (Date.now() - lastRequestAt));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
    const response = await fetch(url, { cache: "no-store" });
    if (response.status === 429) throw new Error("NBA provider rate limited the request.");
    if (!response.ok) throw new Error(`NBA provider returned status ${response.status}.`);
    return response.json() as Promise<unknown>;
  })();
  inflight.set(url, run);
  try {
    return await run;
  } finally {
    inflight.delete(url);
  }
}

function gamesFrom(board: Scoreboard): ScheduledGame[] {
  return (board.events ?? []).map((event) => {
    const competition = event.competitions?.[0];
    const state = competition?.status?.type?.state;
    const home = competition?.competitors?.find((side) => side.homeAway === "home")?.team?.abbreviation ?? "";
    const away = competition?.competitors?.find((side) => side.homeAway === "away")?.team?.abbreviation ?? "";
    const normalized = state === "pre" || state === "in" || state === "post" ? state : "unknown";
    return {
      eventId: String(event.id ?? ""),
      state: normalized,
      detail: competition?.status?.type?.shortDetail ?? "",
      startTime: event.date ?? null,
      home,
      away,
    };
  });
}

async function scoreboard(date: string, now: number): Promise<Scoreboard> {
  const cached = scoreboardCache.get(date);
  if (cached && cached.expires > now) return cached.body;
  const body = (await espnGet(
    `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${date}`,
  )) as Scoreboard;
  const games = gamesFrom(body);
  const live = games.some((game) => game.state === "in");
  scoreboardCache.set(date, {
    body,
    expires: now + (live ? LIVE_TTL_MS : SCOREBOARD_IDLE_TTL_MS),
  });
  return body;
}

async function playersForEvent(eventId: string, state: string, now: number): Promise<BoxLine[]> {
  const cached = eventCache.get(eventId);
  if (cached && cached.expires > now && (state !== "in" || cached.state === "in")) {
    return cached.players;
  }
  if (state === "pre") return [];
  const summary = await espnGet(
    `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${eventId}`,
  );
  const players = parseSummaryPlayers(summary as Parameters<typeof parseSummaryPlayers>[0]);
  const finished = classifyGameState(state === "post" ? "post" : state, state === "post");
  eventCache.set(eventId, {
    players,
    state,
    expires: now + (finished === "finished" ? FINAL_TTL_MS : LIVE_TTL_MS),
  });
  return players;
}

export function createNbaProvider(): NbaStatsProvider {
  return {
    id: "espn-site",
    simulated: false,
    async getSlate({ rosterAthleteIds, rosterTeams, now = new Date() }) {
      const date = nbaDate(now);
      try {
        const today = await scoreboard(date, now.getTime());
        let games = gamesFrom(today);
        const relevant = games.filter((game) => game.state === "in" || game.state === "post").slice(0, 15);
        const players: BoxLine[] = [];
        for (const game of relevant) {
          if (game.state === "pre") continue;
          const lines = await playersForEvent(game.eventId, game.state, now.getTime());
          players.push(...lines);
        }
        const matched = new Set(players.map((player) => player.athleteId));
        const missing = rosterAthleteIds.filter((id) => !matched.has(id));
        if (missing.length) {
          const tomorrow = await scoreboard(addDays(date, 1), now.getTime());
          games = [...games, ...gamesFrom(tomorrow).map((game) => ({ ...game, eventId: `next-${game.eventId}` }))];
        }
        const slate: NbaSlate = {
          provider: "espn-site",
          simulated: false,
          date,
          fetchedAt: new Date(now).toISOString(),
          stale: false,
          games,
          players,
          error: null,
        };
        lastSlate = slate;
        return slate;
      } catch (error) {
        if (lastSlate) {
          return { ...lastSlate, stale: true, error: error instanceof Error ? error.message : "NBA provider failed." };
        }
        return {
          provider: "espn-site",
          simulated: false,
          date,
          fetchedAt: new Date(now).toISOString(),
          stale: true,
          games: [],
          players: [],
          error: error instanceof Error ? error.message : "NBA provider failed.",
        };
      }
    },
  };
}

export function resetNbaCacheForTests() {
  eventCache.clear();
  scoreboardCache.clear();
  lastSlate = null;
  inflight.clear();
}
