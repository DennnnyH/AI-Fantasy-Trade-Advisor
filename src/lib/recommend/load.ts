import { loadDashboard } from "../dashboard/load";
import { buildWeekReport, type RecommendPlayer } from "./engine";
import { loadAbsences, loadDefense, loadGamesByTeam, remainingDates } from "./schedule";
import type { FreeAgent, RosterPlayer } from "../types";

function asPlayer(player: RosterPlayer | FreeAgent, recent?: number | null): RecommendPlayer {
  return {
    id: player.id,
    name: player.name,
    nbaTeam: player.nbaTeam,
    position: player.position,
    eligiblePositions: player.eligiblePositions,
    seasonAverage: player.seasonAverage,
    last7Average: "last7Average" in player ? player.last7Average : recent ?? player.recentAverage,
    last14Average: player.last14Average ?? null,
    last30Average: player.last30Average ?? null,
    minutesSeason: player.minutesSeason ?? null,
    minutesRecent: player.minutesRecent ?? null,
    availability: player.availability ?? null,
    lineupSlot: "lineupSlot" in player ? player.lineupSlot : undefined,
  };
}

export async function loadWeekReport() {
  const dashboard = await loadDashboard();
  if (dashboard.mode !== "espn" || dashboard.scoringPeriodId == null) {
    return { dashboard, report: null as null };
  }
  const dates = remainingDates(new Date(), dashboard.scoringPeriodId, dashboard.playedPeriods);
  const teams = [
    ...new Set(
      [...dashboard.players, ...dashboard.opponentPlayers, ...dashboard.freeAgents]
        .map((player) => player.nbaTeam)
        .filter((team) => team && team !== "—"),
    ),
  ];
  const [gamesByTeam, absences, defense] = await Promise.all([loadGamesByTeam(dates, teams), loadAbsences(), loadDefense()]);
  const report = buildWeekReport({
    roster: dashboard.players.map((player) => asPlayer(player)),
    opponent: dashboard.opponentPlayers.map((player) => asPlayer(player)),
    freeAgents: dashboard.freeAgents.map((player) => asPlayer(player)),
    gamesByTeam,
    myScore: dashboard.actualScore?.mine ?? null,
    opponentScore: dashboard.actualScore?.opponent ?? null,
    acquisitionType: dashboard.acquisitionType,
    acquisitionLimit: dashboard.acquisitionLimit,
    absences,
    defense,
  });
  return { dashboard, report };
}
