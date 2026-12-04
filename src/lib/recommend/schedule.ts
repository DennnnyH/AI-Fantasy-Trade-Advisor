import type { TeamGame } from "./project";

const cache = new Map<string, { expires: number; games: Map<string, TeamGame[]> }>();
let lastFetch = 0;

function nbaDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replaceAll("-", "");
}

export function addDays(yyyymmdd: string, days: number): string {
  const date = new Date(Date.UTC(Number(yyyymmdd.slice(0, 4)), Number(yyyymmdd.slice(4, 6)) - 1, Number(yyyymmdd.slice(6, 8)) + days));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

export function remainingDates(now: Date, scoringPeriodId: number, playedPeriods: number[]): string[] {
  const today = nbaDate(now);
  const start = playedPeriods.length ? Math.min(...playedPeriods, scoringPeriodId) : scoringPeriodId;
  const end = start + 6;
  const dates: string[] = [];
  for (let period = scoringPeriodId; period <= end; period += 1) {
    dates.push(addDays(today, period - scoringPeriodId));
  }
  return dates;
}

type Board = {
  events?: {
    date?: string;
    competitions?: {
      status?: { type?: { state?: string } };
      competitors?: { homeAway?: string; team?: { abbreviation?: string } }[];
    }[];
  }[];
};

export async function loadGamesByTeam(dates: string[], teams: string[]): Promise<Map<string, TeamGame[] | null>> {
  const key = dates.join(",");
  const cached = cache.get(key);
  const now = Date.now();
  let games: Map<string, TeamGame[]>;
  if (cached && cached.expires > now) {
    games = cached.games;
  } else {
    games = new Map();
    for (const date of dates) {
      const wait = Math.max(0, 1000 - (Date.now() - lastFetch));
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      lastFetch = Date.now();
      const response = await fetch(
        `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${date}`,
        { cache: "no-store" },
      );
      if (!response.ok) continue;
      const body = (await response.json()) as Board;
      for (const event of body.events ?? []) {
        const competition = event.competitions?.[0];
        const state = competition?.status?.type?.state;
        const normalized = state === "pre" || state === "in" || state === "post" ? state : "unknown";
        const home = competition?.competitors?.find((side) => side.homeAway === "home")?.team?.abbreviation;
        const away = competition?.competitors?.find((side) => side.homeAway === "away")?.team?.abbreviation;
        if (!home || !away) continue;
        const day = (event.date ?? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`).slice(0, 10).replaceAll("-", "");
        push(games, home, { date: day, state: normalized, opponent: `vs ${away}` });
        push(games, away, { date: day, state: normalized, opponent: `@ ${home}` });
      }
    }
    cache.set(key, { expires: now + 10 * 60 * 1000, games });
  }
  const loaded = games.size > 0;
  const result = new Map<string, TeamGame[] | null>();
  for (const team of teams) {
    result.set(team, loaded ? (games.get(team) ?? []) : null);
  }
  return result;
}

function push(games: Map<string, TeamGame[]>, team: string, game: TeamGame) {
  const list = games.get(team) ?? [];
  list.push(game);
  games.set(team, list);
}
