import { espnCredentials, buildEspnCookie } from "./cookies";
import { assertEspnReadOnly } from "./readonly";
import { parseFreeAgents, parseLeague, type ParsedLeague } from "./parse";
import type { FreeAgent } from "../types";

export class EspnUnavailableError extends Error {
  status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "EspnUnavailableError";
    this.status = status;
  }
}

const LEAGUE_VIEWS = ["mSettings", "mTeam", "mRoster", "mMatchup", "mMatchupScore"];

function leagueUrl(season: string, leagueId: string, views: string[]) {
  const params = views.map((view) => `view=${view}`).join("&");
  return `https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/${season}/segments/0/leagues/${leagueId}?${params}`;
}

async function espnGet(url: string, cookie: string, filter?: unknown): Promise<unknown> {
  const headers: Record<string, string> = {
    Cookie: cookie,
    Accept: "application/json",
  };
  if (filter) {
    headers["x-fantasy-filter"] = JSON.stringify(filter);
  }
  assertEspnReadOnly(url, "GET");
  let response: Response;
  try {
    response = await fetch(url, { method: "GET", headers, cache: "no-store" });
  } catch {
    throw new EspnUnavailableError("ESPN could not be reached.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new EspnUnavailableError("ESPN rejected the session. The cookies may be expired.");
  }
  if (response.status === 429) {
    throw new EspnUnavailableError("ESPN rate limited the request.");
  }
  const text = await response.text();
  if (response.status === 404) {
    throw new EspnUnavailableError("ESPN did not find that league for the requested season.", 404);
  }
  if (!response.ok) {
    throw new EspnUnavailableError(`ESPN returned status ${response.status}.`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new EspnUnavailableError("ESPN returned a response that was not JSON.");
  }
}

export async function fetchParsedLeague(): Promise<{ league: ParsedLeague; seasonUsed: number }> {
  const creds = espnCredentials();
  if (!creds.swid || !creds.espnS2 || !creds.leagueId || !creds.seasonYear) {
    throw new EspnUnavailableError("ESPN credentials are not fully set. The app is running in demo mode.");
  }
  const cookie = buildEspnCookie(creds.swid, creds.espnS2);
  const configured = Number(creds.seasonYear);
  const seasons = Number.isFinite(configured) ? [String(configured), String(configured + 1)] : [creds.seasonYear];
  let lastError: EspnUnavailableError | null = null;
  for (const season of seasons) {
    try {
      const payload = await espnGet(leagueUrl(season, creds.leagueId, LEAGUE_VIEWS), cookie);
      const league = parseLeague(payload, creds.swid);
      return { league, seasonUsed: Number(season) };
    } catch (error) {
      if (error instanceof EspnUnavailableError && error.status === 404) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw lastError ?? new EspnUnavailableError("ESPN did not find that league for the requested season.");
}

export async function fetchFreeAgents(seasonId: number): Promise<FreeAgent[]> {
  const creds = espnCredentials();
  const cookie = buildEspnCookie(creds.swid, creds.espnS2);
  const pageSize = 50;
  const players: FreeAgent[] = [];
  for (let offset = 0; offset < 500; offset += pageSize) {
    const payload = await espnGet(
      leagueUrl(String(seasonId), creds.leagueId, ["kona_player_info"]),
      cookie,
      {
        players: {
          filterStatus: { value: ["FREEAGENT", "WAIVERS"] },
          limit: pageSize,
          offset,
          sortPercOwned: { sortPriority: 1, sortAsc: false },
        },
      },
    );
    const page = parseFreeAgents(payload, seasonId);
    players.push(...page);
    if (page.length < pageSize) break;
  }
  return players;
}
