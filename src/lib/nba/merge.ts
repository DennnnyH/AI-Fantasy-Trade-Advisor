import { fantasyPointsForBox } from "./box";
import type { NbaSlate } from "./provider";
import type { ScoringItem } from "../espn/scoring";
import type { RosterPlayer } from "../types";

export type PlayerLink = { espnPlayerId: string; nbaPlayerId: string | null };

export function resolveAthleteId(player: RosterPlayer, links: PlayerLink[]): { id: string; explicit: boolean } | null {
  const link = links.find((item) => item.espnPlayerId === player.id);
  if (link?.nbaPlayerId) return { id: link.nbaPlayerId, explicit: true };
  if (/^\d+$/.test(player.id)) return { id: player.id, explicit: false };
  return null;
}

export function applySlate(
  players: RosterPlayer[],
  slate: NbaSlate,
  items: ScoringItem[],
  links: PlayerLink[],
): RosterPlayer[] {
  const byId = new Map(slate.players.map((line) => [line.athleteId, line]));
  return players.map((player) => {
    const resolved = resolveAthleteId(player, links);
    if (!resolved) {
      return { ...player, unmatched: true, fantasyPoints: null, status: "unknown", statusDetail: "No NBA id" };
    }
    const line = byId.get(resolved.id);
    if (!line) {
      const next = slate.games.find(
        (game) => game.state === "pre" && (game.home === player.nbaTeam || game.away === player.nbaTeam),
      );
      return {
        ...player,
        unmatched: false,
        fantasyPoints: null,
        minutes: null,
        points: null,
        rebounds: null,
        assists: null,
        steals: null,
        blocks: null,
        turnovers: null,
        status: player.status === "injured" ? "injured" : "off",
        statusDetail: next
          ? `Next ${next.away} @ ${next.home} ${next.detail || next.startTime || ""}`.trim()
          : "No game today",
        opponent: next ? `${next.away} @ ${next.home}` : null,
        boxFreshness: "missing" as const,
      };
    }
    if (line.name && player.name && !namesCompatible(player.name, line.name) && !resolved.explicit) {
      return {
        ...player,
        unmatched: true,
        fantasyPoints: null,
        status: "unknown",
        statusDetail: "NBA id matched a different name. Set a manual mapping.",
      };
    }
    const scored = line.didNotPlay || line.status === "upcoming" ? null : fantasyPointsForBox(line, items);
    return {
      ...player,
      unmatched: false,
      nbaTeam: line.team || player.nbaTeam,
      opponent: line.opponent || player.opponent,
      status: line.status,
      statusDetail: line.statusDetail,
      minutes: line.minutes,
      points: line.points,
      rebounds: line.rebounds,
      assists: line.assists,
      steals: line.steals,
      blocks: line.blocks,
      turnovers: line.turnovers,
      fieldGoals: line.fieldGoals,
      threes: line.threes,
      freeThrows: line.freeThrows,
      fantasyPoints: scored,
      boxFreshness: slate.stale ? "cached" : line.status === "playing" ? "live" : line.status === "finished" ? "final" : "scheduled",
    };
  });
}

function namesCompatible(left: string, right: string): boolean {
  const a = left.toLowerCase().replace(/[^a-z]/g, "");
  const b = right.toLowerCase().replace(/[^a-z]/g, "");
  return a === b || a.endsWith(b) || b.endsWith(a);
}
