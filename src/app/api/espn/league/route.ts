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
      name: data.leagueName,
      seasonId: data.seasonId,
      teamName: data.teamName,
      scoringType: data.scoringType,
      scoringLines: data.scoringLines,
      rosterSlots: data.rosterSlots,
    },
  });
}
