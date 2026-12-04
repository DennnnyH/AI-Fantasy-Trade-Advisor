import {
  freeAgentResponseSchema,
  leagueResponseSchema,
  type FreeAgentResponse,
  type LeagueResponse,
} from "./schema";
import { scoreStats, scoringLines, type ScoringItem } from "./scoring";
import { proTeamAbbrev, slotName } from "./slots";
import type { FreeAgent, GameStatus, RosterPlayer } from "../types";

export class EspnParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EspnParseError";
  }
}

export type ParsedTeam = {
  id: number;
  name: string;
  abbrev: string;
  owners: string[];
  players: RosterPlayer[];
};

export type ParsedLeague = {
  leagueId: number;
  seasonId: number;
  name: string;
  scoringType: string;
  scoringPeriodId: number;
  matchupPeriodId: number;
  scoringItems: ScoringItem[];
  scoringLines: ReturnType<typeof scoringLines>;
  rosterSlots: { slotId: number; name: string; count: number }[];
  acquisitionLimit: number | null;
  acquisitionType: string | null;
  teams: ParsedTeam[];
  myTeamIds: number[];
  matchup: {
    periodId: number;
    mine: { teamId: number; totalPoints: number };
    opponent: { teamId: number; name: string; totalPoints: number };
    daily: { periodId: number; mine: number; opponent: number }[];
  } | null;
};

function teamName(team: LeagueResponse["teams"][number]): string {
  const combined = `${team.location ?? ""} ${team.nickname ?? ""}`.trim();
  return combined || team.name || team.abbrev || `Team ${team.id}`;
}

function injuryToStatus(injury: string | undefined): GameStatus {
  const value = (injury ?? "").toUpperCase();
  if (["OUT", "SUSPENSION", "INJURY_RESERVE", "IR"].includes(value)) return "injured";
  return "unknown";
}

type PlayerStats = NonNullable<
  NonNullable<LeagueResponse["teams"][number]["roster"]>["entries"]
>[number]["playerPoolEntry"]["player"]["stats"];

function pickStat(
  stats: PlayerStats,
  seasonId: number,
  split: number,
) {
  return (stats ?? []).find(
    (stat) =>
      stat.seasonId === seasonId &&
      stat.scoringPeriodId === 0 &&
      stat.statSourceId === 0 &&
      stat.statSplitTypeId === split,
  );
}

function toPlayer(
  entry: NonNullable<NonNullable<LeagueResponse["teams"][number]["roster"]>["entries"]>[number],
  seasonId: number,
  items: ScoringItem[],
): RosterPlayer {
  const player = entry.playerPoolEntry.player;
  const season = pickStat(player.stats, seasonId, 0);
  const last7 = pickStat(player.stats, seasonId, 1);
  const last15 = pickStat(player.stats, seasonId, 2);
  const last30 = pickStat(player.stats, seasonId, 3);
  const minutes = (stats: { stats?: Record<string, number | string | null> } | undefined) => {
    const value = Number(stats?.stats?.["28"]);
    return Number.isFinite(value) && value > 0 && value < 48 ? Math.round(value * 10) / 10 : null;
  };
  const calculated =
    season?.stats != null ? scoreStats(season.stats, items) : null;
  return {
    id: String(player.id),
    name: player.fullName,
    nbaTeam: proTeamAbbrev(player.proTeamId),
    position: slotName(player.defaultPositionId ?? entry.lineupSlotId),
    lineupSlot: slotName(entry.lineupSlotId),
    eligiblePositions: (player.eligibleSlots ?? [])
      .filter((slot) => slot <= 6)
      .map(slotName)
      .join("/"),
    opponent: null,
    status: injuryToStatus(entry.injuryStatus ?? player.injuryStatus),
    fantasyPoints: calculated,
    minutes: null,
    points: season?.stats ? Number(season.stats["0"] ?? null) : null,
    rebounds: season?.stats ? Number(season.stats["6"] ?? null) : null,
    assists: season?.stats ? Number(season.stats["3"] ?? null) : null,
    steals: season?.stats ? Number(season.stats["2"] ?? null) : null,
    blocks: season?.stats ? Number(season.stats["1"] ?? null) : null,
    turnovers: season?.stats ? Number(season.stats["11"] ?? null) : null,
    estimatedRemainingPoints: null,
    gamesRemaining: null,
    seasonAverage: season?.appliedAverage ?? null,
    last7Average: last7?.appliedAverage ?? null,
    last14Average: last15?.appliedAverage ?? null,
    last30Average: last30?.appliedAverage ?? null,
    minutesSeason: minutes(season),
    minutesRecent: minutes(last7),
    availability: entry.injuryStatus ?? player.injuryStatus ?? "UNKNOWN",
  };
}

export function parseLeague(payload: unknown, swid: string): ParsedLeague {
  const parsed = leagueResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new EspnParseError("ESPN league response did not match the expected shape.");
  }
  const league = parsed.data;
  const items: ScoringItem[] = league.settings.scoringSettings.scoringItems.map((item) => ({
    statId: item.statId,
    points: item.points,
    isReverseItem: item.isReverseItem ?? false,
    pointsOverrides: item.pointsOverrides ?? {},
  }));
  const teams: ParsedTeam[] = league.teams.map((team) => ({
    id: team.id,
    name: teamName(team),
    abbrev: team.abbrev ?? "",
    owners: team.owners ?? (team.primaryOwner ? [team.primaryOwner] : []),
    players: (team.roster?.entries ?? []).map((entry) => toPlayer(entry, league.seasonId, items)),
  }));
  const normalized = swid.trim().toLowerCase();
  const myTeamIds = teams
    .filter((team) => team.owners.some((owner) => owner.toLowerCase() === normalized))
    .map((team) => team.id);
  const names = new Map(teams.map((team) => [team.id, team.name]));
  const period = league.status.currentMatchupPeriod;
  const mine = myTeamIds.length === 1 ? myTeamIds[0] : null;
  const raw = mine == null
    ? null
    : league.schedule.find(
        (match) =>
          match.matchupPeriodId === period &&
          (match.home.teamId === mine || match.away.teamId === mine),
      );
  const matchup = raw && mine != null
    ? (() => {
        const homeIsMine = raw.home.teamId === mine;
        const mySide = homeIsMine ? raw.home : raw.away;
        const oppSide = homeIsMine ? raw.away : raw.home;
        const periods = Object.keys({
          ...(mySide.pointsByScoringPeriod ?? {}),
          ...(oppSide.pointsByScoringPeriod ?? {}),
        })
          .map(Number)
          .sort((a, b) => a - b);
        return {
          periodId: period,
          mine: { teamId: mine, totalPoints: mySide.totalPoints ?? 0 },
          opponent: {
            teamId: oppSide.teamId,
            name: names.get(oppSide.teamId) ?? `Team ${oppSide.teamId}`,
            totalPoints: oppSide.totalPoints ?? 0,
          },
          daily: periods.map((periodId) => ({
            periodId,
            mine: Number(mySide.pointsByScoringPeriod?.[String(periodId)] ?? 0),
            opponent: Number(oppSide.pointsByScoringPeriod?.[String(periodId)] ?? 0),
          })),
        };
      })()
    : null;

  return {
    leagueId: league.id,
    seasonId: league.seasonId,
    name: league.settings.name,
    scoringType: league.settings.scoringSettings.scoringType ?? "UNKNOWN",
    scoringPeriodId: league.scoringPeriodId,
    matchupPeriodId: period,
    scoringItems: items,
    scoringLines: scoringLines(items),
    rosterSlots: Object.entries(league.settings.rosterSettings.lineupSlotCounts)
      .map(([slotId, count]) => ({ slotId: Number(slotId), name: slotName(Number(slotId)), count }))
      .filter((slot) => slot.count > 0),
    acquisitionLimit: league.settings.acquisitionSettings?.acquisitionLimit ?? null,
    acquisitionType: league.settings.acquisitionSettings?.acquisitionType ?? null,
    teams,
    myTeamIds,
    matchup,
  };
}

export function parseFreeAgents(payload: unknown, seasonId: number): FreeAgent[] {
  const parsed = freeAgentResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new EspnParseError("ESPN free-agent response did not match the expected shape.");
  }
  return parsed.data.players.map((row) => toFreeAgent(row, seasonId));
}

function toFreeAgent(row: FreeAgentResponse["players"][number], seasonId: number): FreeAgent {
  const player = row.player;
  const season = (player.stats ?? []).find(
    (stat) =>
      stat.seasonId === seasonId &&
      stat.scoringPeriodId === 0 &&
      stat.statSourceId === 0 &&
      stat.statSplitTypeId === 0,
  );
  const recent = (player.stats ?? []).find(
    (stat) =>
      stat.seasonId === seasonId &&
      stat.scoringPeriodId === 0 &&
      stat.statSourceId === 0 &&
      stat.statSplitTypeId === 1,
  );
  const last15 = (player.stats ?? []).find(
    (stat) =>
      stat.seasonId === seasonId &&
      stat.scoringPeriodId === 0 &&
      stat.statSourceId === 0 &&
      stat.statSplitTypeId === 2,
  );
  const last30 = (player.stats ?? []).find(
    (stat) =>
      stat.seasonId === seasonId &&
      stat.scoringPeriodId === 0 &&
      stat.statSourceId === 0 &&
      stat.statSplitTypeId === 3,
  );
  const minutesOf = (stats: { stats?: Record<string, number | string | null> } | undefined) => {
    const value = Number(stats?.stats?.["28"]);
    return Number.isFinite(value) && value > 0 && value < 48 ? Math.round(value * 10) / 10 : null;
  };
  const injury = player.injuryStatus ?? "";
  return {
    id: String(player.id),
    name: player.fullName,
    nbaTeam: proTeamAbbrev(player.proTeamId),
    position: slotName(player.defaultPositionId ?? 0),
    eligiblePositions: (player.eligibleSlots ?? []).filter((slot) => slot <= 6).map(slotName).join("/"),
    availability: [row.status, injury && injury !== "ACTIVE" ? injury : null].filter(Boolean).join(" · ") || "UNKNOWN",
    ownershipPercent: player.ownership?.percentOwned ?? null,
    seasonAverage: season?.appliedAverage ?? null,
    recentAverage: recent?.appliedAverage ?? null,
    last14Average: last15?.appliedAverage ?? null,
    last30Average: last30?.appliedAverage ?? null,
    minutesSeason: minutesOf(season),
    minutesRecent: minutesOf(recent),
    gamesRemaining: null,
    estimatedWeekPoints: null,
    note: "ESPN fantasy points already apply this league's scoring settings. Remaining-week estimates are not calculated yet.",
  };
}

export function assertScoringSample(
  stats: Record<string, number>,
  items: ScoringItem[],
  appliedTotal: number,
) {
  const calculated = scoreStats(stats, items);
  if (Math.abs(calculated - appliedTotal) > 0.01) {
    throw new EspnParseError("Calculated fantasy points did not match ESPN's applied total.");
  }
}
