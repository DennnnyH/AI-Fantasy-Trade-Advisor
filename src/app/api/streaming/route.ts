import { loadDashboard } from "@/lib/dashboard/load";
import { ROSTER_UNCHANGED_NOTICE } from "@/lib/espn/readonly";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const dashboard = await loadDashboard();
  return NextResponse.json({
    ok: true,
    mode: dashboard.mode,
    simulated: dashboard.simulated,
    readOnly: true,
    rosterChanged: false,
    notice: ROSTER_UNCHANGED_NOTICE,
    data: {
      days: dashboard.dailyScores,
      roster: dashboard.players.map((player) => ({
        id: player.id,
        name: player.name,
        gamesRemaining: player.gamesRemaining,
        estimatedRemainingPoints: player.estimatedRemainingPoints,
      })),
      freeAgents: dashboard.freeAgents,
    },
  });
}
