import { loadDashboard } from "@/lib/dashboard/load";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const dashboard = await loadDashboard();
  return NextResponse.json(dashboard);
}
