import { loadDashboard } from "@/lib/dashboard/load";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const data = await loadDashboard();
  return NextResponse.json({
    ok: true,
    simulated: data.simulated,
    readOnly: true,
    rosterChanged: false,
    mode: data.mode,
    provider: data.nba.provider,
    freshness: data.nba.freshness,
    upstreamUpdatedAt: data.nba.upstreamUpdatedAt,
    error: data.nba.error,
    players: data.players.map((player) => ({
      id: player.id,
      name: player.name,
      nbaTeam: player.nbaTeam,
      opponent: player.opponent,
      status: player.status,
      statusDetail: player.statusDetail,
      unmatched: player.unmatched ?? false,
      boxFreshness: player.boxFreshness ?? "missing",
      minutes: player.minutes,
      points: player.points,
      rebounds: player.rebounds,
      assists: player.assists,
      steals: player.steals,
      blocks: player.blocks,
      turnovers: player.turnovers,
      threes: player.threes,
      fieldGoals: player.fieldGoals,
      freeThrows: player.freeThrows,
      fantasyPoints: player.fantasyPoints,
      seasonFantasyPoints: player.seasonFantasyPoints ?? null,
    })),
  });
}
