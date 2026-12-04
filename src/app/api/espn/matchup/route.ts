import { loadDashboard } from "@/lib/dashboard/load";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const data = await loadDashboard();
  return NextResponse.json({
    ok: true,
    mode: data.mode,
    simulated: data.simulated,
    readOnly: true,
    rosterChanged: false,
    notice: data.notice,
    espnError: data.espnError,
    data: {
      teamName: data.teamName,
      opponentName: data.opponentName,
      actualScore: data.actualScore,
      estimatedFinal: data.estimatedFinal,
      dailyScores: data.dailyScores,
      opponentPlayers: data.opponentPlayers,
      projectionNote: data.projectionNote,
    },
  });
}
