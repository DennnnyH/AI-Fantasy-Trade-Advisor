import { RecommendationsView } from "@/components/recommendations-view";
import { loadWeekReport } from "@/lib/recommend/load";
import { connection } from "next/server";

export const instant = false;

export default async function RecommendationsPage() {
  await connection();
  const { dashboard, report } = await loadWeekReport();
  return <RecommendationsView dashboard={dashboard} initialReport={report} />;
}
