import { scoreStats, type ScoringItem } from "../espn/scoring";
import type { GameStatus } from "../types";

export type BoxLine = {
  athleteId: string;
  name: string;
  team: string;
  opponent: string;
  status: GameStatus;
  statusDetail: string;
  minutes: number | null;
  points: number | null;
  rebounds: number | null;
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  offensiveRebounds: number | null;
  fieldGoals: string | null;
  threes: string | null;
  freeThrows: string | null;
  fantasyPoints: number | null;
  didNotPlay: boolean;
};

const INDEX: Record<string, number> = {
  minutes: 0,
  points: 1,
  "fieldGoalsMade-fieldGoalsAttempted": 2,
  "threePointFieldGoalsMade-threePointFieldGoalsAttempted": 3,
  "freeThrowsMade-freeThrowsAttempted": 4,
  rebounds: 5,
  assists: 6,
  turnovers: 7,
  steals: 8,
  blocks: 9,
  offensiveRebounds: 10,
};

export function classifyGameState(state: string | undefined, completed: boolean | undefined): GameStatus {
  if (completed || state === "post") return "finished";
  if (state === "in") return "playing";
  if (state === "pre") return "upcoming";
  return "unknown";
}

export function parseMinutes(value: string | undefined): number | null {
  if (!value || value === "--" || value === "DNP") return null;
  if (value.includes(":")) {
    const [minutes, seconds] = value.split(":");
    const parsed = Number(minutes) + Number(seconds) / 60;
    return Number.isFinite(parsed) ? Math.round(parsed * 10) / 10 : null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function splitMadeAttempted(value: string | undefined): { made: number; attempted: number } | null {
  if (!value || !value.includes("-")) return null;
  const [made, attempted] = value.split("-").map(Number);
  if (!Number.isFinite(made) || !Number.isFinite(attempted)) return null;
  return { made, attempted };
}

function num(value: string | undefined): number | null {
  if (value == null || value === "--" || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function boxLineToStatMap(line: {
  points: number | null;
  rebounds: number | null;
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  offensiveRebounds: number | null;
  fieldGoals: string | null;
  threes: string | null;
  freeThrows: string | null;
}): Record<string, number> {
  const fg = splitMadeAttempted(line.fieldGoals ?? undefined);
  const three = splitMadeAttempted(line.threes ?? undefined);
  const ft = splitMadeAttempted(line.freeThrows ?? undefined);
  const categories = [line.points, line.rebounds, line.assists, line.steals, line.blocks].filter(
    (value): value is number => value != null && value >= 10,
  ).length;
  return {
    "0": line.points ?? 0,
    "1": line.blocks ?? 0,
    "2": line.steals ?? 0,
    "3": line.assists ?? 0,
    "4": line.offensiveRebounds ?? 0,
    "6": line.rebounds ?? 0,
    "11": line.turnovers ?? 0,
    "13": fg?.made ?? 0,
    "14": fg?.attempted ?? 0,
    "15": ft?.made ?? 0,
    "16": ft?.attempted ?? 0,
    "17": three?.made ?? 0,
    "37": categories >= 2 ? 1 : 0,
    "38": categories >= 3 ? 1 : 0,
    "39": categories >= 4 ? 1 : 0,
  };
}

export function fantasyPointsForBox(
  line: Parameters<typeof boxLineToStatMap>[0],
  items: ScoringItem[],
): number {
  return scoreStats(boxLineToStatMap(line), items);
}

type AthleteRow = {
  didNotPlay?: boolean;
  reason?: string;
  stats?: string[];
  athlete?: { id?: string | number; displayName?: string };
};

type SummaryTeam = {
  team?: { abbreviation?: string };
  statistics?: { keys?: string[]; athletes?: AthleteRow[] }[];
};

export function parseSummaryPlayers(summary: {
  boxscore?: { players?: SummaryTeam[] };
  header?: {
    competitions?: {
      status?: { type?: { state?: string; completed?: boolean; shortDetail?: string } };
      competitors?: { homeAway?: string; team?: { abbreviation?: string } }[];
    }[];
  };
}): BoxLine[] {
  const competition = summary.header?.competitions?.[0];
  const gameStatus = classifyGameState(competition?.status?.type?.state, competition?.status?.type?.completed);
  const detail = competition?.status?.type?.shortDetail ?? "";
  const teams = competition?.competitors ?? [];
  const lines: BoxLine[] = [];
  for (const side of summary.boxscore?.players ?? []) {
    const team = side.team?.abbreviation ?? "";
    const opponent = teams.find((entry) => entry.team?.abbreviation && entry.team.abbreviation !== team)?.team?.abbreviation ?? null;
    const statBlock = side.statistics?.[0];
    const keys = statBlock?.keys ?? [];
    for (const athlete of statBlock?.athletes ?? []) {
      const stats = athlete.stats ?? [];
      const value = (key: string) => stats[keys.indexOf(key)] ?? stats[INDEX[key] ?? -1];
      const played = !athlete.didNotPlay && gameStatus !== "upcoming";
      const reason = athlete.reason ?? "";
      const injured = /out|injur|gleague|suspen/i.test(reason);
      const lineBase = {
        points: num(value("points")),
        rebounds: num(value("rebounds")),
        assists: num(value("assists")),
        steals: num(value("steals")),
        blocks: num(value("blocks")),
        turnovers: num(value("turnovers")),
        offensiveRebounds: num(value("offensiveRebounds")),
        fieldGoals: value("fieldGoalsMade-fieldGoalsAttempted") ?? null,
        threes: value("threePointFieldGoalsMade-threePointFieldGoalsAttempted") ?? null,
        freeThrows: value("freeThrowsMade-freeThrowsAttempted") ?? null,
      };
      lines.push({
        athleteId: String(athlete.athlete?.id ?? ""),
        name: athlete.athlete?.displayName ?? "",
        team,
        opponent: opponent ? (teams.find((entry) => entry.team?.abbreviation === team)?.homeAway === "home" ? `vs ${opponent}` : `@ ${opponent}`) : opponent ?? "",
        status: !played ? (injured ? "injured" : gameStatus === "upcoming" ? "upcoming" : "off") : gameStatus,
        statusDetail: !played && reason ? reason : detail,
        minutes: parseMinutes(value("minutes")),
        ...lineBase,
        fantasyPoints: played ? null : null,
        didNotPlay: Boolean(athlete.didNotPlay),
      });
    }
  }
  return lines.filter((line) => line.athleteId);
}
