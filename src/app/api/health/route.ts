import { APP_NAME, DASHBOARD_REFRESH_MS, getIntegrationStatus } from "@/lib/config";
import { prisma } from "@/lib/db";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const status = getIntegrationStatus();
  let database: "ok" | "unavailable" = "unavailable";
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = "ok";
  } catch {
    database = "unavailable";
  }
  return NextResponse.json({
    ok: true,
    app: APP_NAME,
    refreshIntervalMs: DASHBOARD_REFRESH_MS,
    database,
    ...status,
  });
}
