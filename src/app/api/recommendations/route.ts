import { ROSTER_UNCHANGED_NOTICE } from "@/lib/espn/readonly";
import { loadWeekReport } from "@/lib/recommend/load";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const { dashboard, report } = await loadWeekReport();
  return NextResponse.json({
    ok: true,
    mode: dashboard.mode,
    simulated: dashboard.simulated,
    readOnly: true,
    rosterChanged: false,
    notice: ROSTER_UNCHANGED_NOTICE,
    report,
  });
}
