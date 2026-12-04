import { StreamingPlanner } from "@/components/streaming-planner";
import { loadWeekReport } from "@/lib/recommend/load";
import { connection } from "next/server";

export const instant = false;

export default async function StreamingPage() {
  await connection();
  const { dashboard, report } = await loadWeekReport();
  return <StreamingPlanner data={dashboard} report={report} />;
}