import { DASHBOARD_REFRESH_MS, PHASE } from "../config";
import { prisma } from "../db";
import { buildDemoDashboard } from "../demo/dashboard";
import { fetchFreeAgents, fetchParsedLeague, EspnUnavailableError } from "./client";
import { EspnParseError, type ParsedLeague } from "./parse";
import { persistLeague } from "./persist";
import { applySlate } from "../nba/merge";
import { createNbaProvider } from "../nba/provider";
import type { DashboardPayload, FreeAgent, RosterPlayer } from "../types";

const ESPN_TTL_MS = 60_000;

type Cache = {
  league: ParsedLeague;
  freeAgents: FreeAgent[];
  fetchedAt: number;
  seasonNotice: string | null;
};

let cache: Cache | null = null;
let lastError: string | null = null;
let nextAttemptAt = 0;

function safeMessage(error: unknown): string {
  if (error instanceof EspnUnavailableError || error instanceof EspnParseError) {
    return error.message;
  }
  return "ESPN data could not be refreshed.";
}

function toDashboard(league: ParsedLeague, freeAgents: FreeAgent[], refreshedAt: string, stale: boolean, seasonNotice: string | null): DashboardPayload | null {
  if (league.myTeamIds.length !== 1) {
    return null;
  }
  const mine = league.teams.find((team) => team.id === league.myTeamIds[0]);
  if (!mine || !league.matchup) return null;
  const opponent = league.teams.find((team) => team.id === league.matchup?.opponent.teamId);
  return {
    simulated: false,
    readOnly: true,
    rosterChanged: false,
    mode: "espn",
    phase: PHASE,
    notice: [
      "Real ESPN data.",
      stale ? "Showing the last successful refresh because the latest request failed." : null,
      seasonNotice,
      "Game fantasy points use the live box score and this league's ESPN scoring settings. Season totals stay in the season column.",
    ].filter(Boolean).join(" "),
    refreshedAt,
    refreshIntervalMs: DASHBOARD_REFRESH_MS,
    stale,
    leagueName: league.name,
    seasonId: league.seasonId,
    teamName: mine.name,
    opponentName: league.matchup.opponent.name,
    actualScore: {
      mine: league.matchup.mine.totalPoints,
      opponent: league.matchup.opponent.totalPoints,
    },
    estimatedFinal: null,
    projectionNote: "Projected final score and win probability are not shown. Only actual ESPN matchup points are displayed.",
    activePlayers: mine.players.filter((player) => player.status !== "injured").length,
    gamesRemaining: null,
    players: mine.players.map((player) => ({
      ...player,
      seasonFantasyPoints: player.fantasyPoints,
      fantasyPoints: null,
      minutes: null,
      points: null,
      rebounds: null,
      assists: null,
      steals: null,
      blocks: null,
      turnovers: null,
    })),
    opponentPlayers: opponent?.players ?? [],
    dailyScores: league.matchup.daily.map((day) => ({
      day: `Period ${day.periodId}`,
      mine: day.mine,
      opponent: day.opponent,
    })),
    freeAgents,
    recommendations: [],
    scoringLines: league.scoringLines,
    rosterSlots: league.rosterSlots,
    scoringType: league.scoringType,
    acquisitionType: league.acquisitionType,
    acquisitionLimit: league.acquisitionLimit,
    scoringPeriodId: league.scoringPeriodId,
    playedPeriods: league.matchup?.daily.map((day) => day.periodId) ?? [],
    teamSelection: null,
    espnError: null,
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    nba: { provider: "espn-site", upstreamUpdatedAt: null, freshness: "unavailable", error: null },
    liveFantasyPoints: null,
    completedFantasyPoints: null,
    playingNow: null,
    upcomingToday: null,
    finishedToday: null,
    topLivePlayer: null,
  };
}

async function overlayNba(dashboard: DashboardPayload, league: ParsedLeague): Promise<DashboardPayload> {
  const links = await prisma.player.findMany({
    select: { id: true, nbaPlayerId: true },
  });
  const provider = createNbaProvider();
  const slate = await provider.getSlate({
    rosterAthleteIds: dashboard.players.map((player) => links.find((link) => link.id === player.id)?.nbaPlayerId || player.id),
    rosterTeams: [...new Set(dashboard.players.map((player) => player.nbaTeam).filter((team) => team && team !== "—"))],
  });
  const players = applySlate(
    dashboard.players,
    slate,
    league.scoringItems,
    links.map((link) => ({ espnPlayerId: link.id, nbaPlayerId: link.nbaPlayerId })),
  );
  return summarize(dashboard, players, slate.fetchedAt, slate.stale, slate.error);
}

function summarize(
  dashboard: DashboardPayload,
  players: RosterPlayer[],
  upstreamUpdatedAt: string | null,
  stale: boolean,
  error: string | null,
): DashboardPayload {
  const playing = players.filter((player) => player.status === "playing");
  const finished = players.filter((player) => player.status === "finished");
  const upcoming = players.filter((player) => player.status === "upcoming");
  const top = [...playing].sort((a, b) => (b.fantasyPoints ?? 0) - (a.fantasyPoints ?? 0))[0];
  const anyLive = players.some((player) => player.boxFreshness === "live") && !stale;
  return {
    ...dashboard,
    players,
    activePlayers: playing.length,
    gamesRemaining: upcoming.length,
    playingNow: playing.length,
    upcomingToday: upcoming.length,
    finishedToday: finished.length,
    liveFantasyPoints: round(playing.reduce((sum, player) => sum + (player.fantasyPoints ?? 0), 0)),
    completedFantasyPoints: round(finished.reduce((sum, player) => sum + (player.fantasyPoints ?? 0), 0)),
    topLivePlayer: top?.name ?? null,
    nba: {
      provider: "espn-site",
      upstreamUpdatedAt,
      freshness: error && !anyLive ? (stale ? "cached" : "unavailable") : anyLive ? "live" : stale ? "cached" : "cached",
      error,
    },
  };
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

export function espnStatus() {
  return { lastError, hasLeague: Boolean(cache) };
}

export async function loadEspnDashboard(now = new Date()): Promise<DashboardPayload> {
  if (cache && now.getTime() - cache.fetchedAt < ESPN_TTL_MS) {
    const dashboard = toDashboard(cache.league, cache.freeAgents, new Date(cache.fetchedAt).toISOString(), false, cache.seasonNotice);
    if (dashboard) return overlayNba(dashboard, cache.league);
  }
  if (now.getTime() < nextAttemptAt && cache) {
    const dashboard = toDashboard(cache.league, cache.freeAgents, new Date(cache.fetchedAt).toISOString(), true, cache.seasonNotice);
    if (dashboard) {
      dashboard.espnError = lastError;
      return overlayNba(dashboard, cache.league);
    }
  }

  try {
    const { league, seasonUsed } = await fetchParsedLeague();
    if (league.myTeamIds.length === 0) {
      throw new EspnParseError("ESPN did not mark any team as belonging to this session.");
    }
    if (league.myTeamIds.length > 1) {
      const empty = buildDemoDashboard(now.toISOString());
      return {
        ...empty,
        simulated: false,
        readOnly: true,
        rosterChanged: false,
        mode: "espn",
        notice: "More than one ESPN team belongs to this session. Select a team before roster data is shown.",
        leagueName: league.name,
        seasonId: league.seasonId,
        teamName: "Select a team",
        opponentName: "—",
        actualScore: null,
        estimatedFinal: null,
        players: [],
        opponentPlayers: [],
        dailyScores: [],
        freeAgents: [],
        recommendations: [],
        scoringLines: league.scoringLines,
        rosterSlots: league.rosterSlots,
        scoringType: league.scoringType,
    acquisitionType: league.acquisitionType,
    acquisitionLimit: league.acquisitionLimit,
    scoringPeriodId: league.scoringPeriodId,
    playedPeriods: league.matchup?.daily.map((day) => day.periodId) ?? [],
        teamSelection: league.teams
          .filter((team) => league.myTeamIds.includes(team.id))
          .map((team) => ({ id: team.id, name: team.name })),
        espnError: "Team selection is required.",
      };
    }
    const freeAgents = await fetchFreeAgents(league.seasonId);
    const configured = Number(process.env.ESPN_SEASON_YEAR?.replace(/["']/g, ""));
    const seasonNotice = configured && configured !== seasonUsed
      ? `ESPN_SEASON_YEAR ${configured} was not found. Loaded season ${seasonUsed} instead.`
      : null;
    await persistLeague(league);
    cache = { league, freeAgents, fetchedAt: now.getTime(), seasonNotice };
    lastError = null;
    nextAttemptAt = 0;
    const dashboard = toDashboard(league, freeAgents, now.toISOString(), false, seasonNotice);
    if (!dashboard) {
      throw new EspnParseError("ESPN league data was missing a roster or the current matchup.");
    }
    return overlayNba(dashboard, league);
  } catch (error) {
    lastError = safeMessage(error);
    nextAttemptAt = now.getTime() + ESPN_TTL_MS;
    if (cache) {
      const dashboard = toDashboard(cache.league, cache.freeAgents, new Date(cache.fetchedAt).toISOString(), true, cache.seasonNotice);
      if (dashboard) {
        dashboard.espnError = lastError;
        dashboard.notice = `Real ESPN data from the last successful refresh. Latest request failed: ${lastError}`;
        return overlayNba(dashboard, cache.league);
      }
    }
    const demo = buildDemoDashboard(
      now.toISOString(),
      `Demo data. ESPN is not connected: ${lastError}`,
    );
    demo.espnError = lastError;
    return demo;
  }
}
