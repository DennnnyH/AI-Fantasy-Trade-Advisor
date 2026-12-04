import { getIntegrationStatus } from "@/lib/config";
import { NextResponse } from "next/server";

export function demoJson(data: unknown) {
  const status = getIntegrationStatus();
  return NextResponse.json({
    ok: true,
    simulated: true as const,
    mode: "demo" as const,
    phase: status.phase,
    notice:
      "Simulated response. External ESPN and NBA requests are not made in Phase 1.",
    espnConfigured: status.espnConfigured,
    openaiConfigured: status.openaiConfigured,
    data,
  });
}
