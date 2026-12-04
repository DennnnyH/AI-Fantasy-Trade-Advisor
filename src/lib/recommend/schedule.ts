import type { TeamGame } from "./project";

const TEAM_ABBREV: Record<string, string> = {
  "Atlanta Hawks": "ATL",
  "Boston Celtics": "BOS",
  "Brooklyn Nets": "BKN",
  "Charlotte Hornets": "CHA",
  "Chicago Bulls": "CHI",
  "Cleveland Cavaliers": "CLE",
  "Dallas Mavericks": "DAL",
  "Denver Nuggets": "DEN",
  "Detroit Pistons": "DET",
  "Golden State Warriors": "GSW",
  "Houston Rockets": "HOU",
  "Indiana Pacers": "IND",
  "LA Clippers": "LAC",
  "Los Angeles Clippers": "LAC",
  "Los Angeles Lakers": "LAL",
  "Memphis Grizzlies": "MEM",
  "Miami Heat": "MIA",
  "Milwaukee Bucks": "MIL",
  "Minnesota Timberwolves": "MIN",
  "New Orleans Pelicans": "NOP",
  "New York Knicks": "NYK",
  "Oklahoma City Thunder": "OKC",
  "Orlando Magic": "ORL",
  "Philadelphia 76ers": "PHI",
  "Phoenix Suns": "PHX",
  "Portland Trail Blazers": "POR",
  "Sacramento Kings": "SAC",
  "San Antonio Spurs": "SAS",
  "Toronto Raptors": "TOR",
  "Utah Jazz": "UTA",
  "Washington Wizards": "WAS",
};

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
  const key = `slate:${dates.join(",")}`;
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
        // Keep the scoreboard slate day. Tip times after 7pm Eastern are already the next calendar day in UTC.
        const day = date;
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

export type TeamAbsence = { name: string; status: string };

let absenceCache: { expires: number; byTeam: Map<string, TeamAbsence[]> } | null = null;

const DEFENSE_ALIASES: Record<string, string[]> = {
  NY: ["NY", "NYK"],
  GS: ["GS", "GSW"],
  NO: ["NO", "NOP"],
  UTAH: ["UTAH", "UTA"],
  WSH: ["WSH", "WAS"],
  SA: ["SA", "SAS"],
};

export type TeamDefense = { allowed: Map<string, number>; average: number };

let defenseCache: { expires: number; defense: TeamDefense } | null = null;

export async function loadDefense(): Promise<TeamDefense> {
  const now = Date.now();
  if (defenseCache && defenseCache.expires > now) return defenseCache.defense;
  const allowed = new Map<string, number>();
  const response = await fetch("https://site.api.espn.com/apis/v2/sports/basketball/nba/standings", { cache: "no-store" });
  if (!response.ok) return { allowed, average: 0 };
  const body = (await response.json()) as {
    children?: { standings?: { entries?: { team?: { abbreviation?: string }; stats?: { name?: string; value?: number }[] }[] } }[];
  };
  const values: number[] = [];
  for (const conference of body.children ?? []) {
    for (const entry of conference.standings?.entries ?? []) {
      const abbrev = entry.team?.abbreviation;
      const points = entry.stats?.find((stat) => stat.name === "avgPointsAgainst")?.value;
      if (!abbrev || points == null || !Number.isFinite(points)) continue;
      values.push(points);
      const keys = DEFENSE_ALIASES[abbrev] ?? [abbrev];
      for (const key of keys) allowed.set(key, points);
    }
  }
  const defense = {
    allowed,
    average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0,
  };
  defenseCache = { expires: now + 10 * 60 * 1000, defense };
  return defense;
}

export async function loadAbsences(): Promise<Map<string, TeamAbsence[]>> {
  const now = Date.now();
  if (absenceCache && absenceCache.expires > now) return absenceCache.byTeam;
  const byTeam = new Map<string, TeamAbsence[]>();
  const response = await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries", { cache: "no-store" });
  if (!response.ok) return byTeam;
  const body = (await response.json()) as {
    injuries?: { displayName?: string; injuries?: { status?: string; athlete?: { displayName?: string } }[] }[];
  };
  for (const team of body.injuries ?? []) {
    const abbrev = TEAM_ABBREV[team.displayName ?? ""];
    if (!abbrev) continue;
    const absences = (team.injuries ?? [])
      .filter((injury) => injury.status === "Out" || injury.status === "Suspension")
      .map((injury) => ({ name: injury.athlete?.displayName ?? "Unknown", status: injury.status ?? "Out" }))
      .filter((injury) => injury.name !== "Unknown");
    byTeam.set(abbrev, absences);
  }
  absenceCache = { expires: now + 10 * 60 * 1000, byTeam };
  return byTeam;
}

function push(games: Map<string, TeamGame[]>, team: string, game: TeamGame) {
  const list = games.get(team) ?? [];
  list.push(game);
  games.set(team, list);
}
