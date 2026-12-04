import { getIntegrationStatus } from "@/lib/config";
import { buildDemoDashboard } from "@/lib/demo/dashboard";
import { loadEspnDashboard } from "@/lib/espn/bundle";
import type { DashboardPayload } from "@/lib/types";

export function loadDashboard(): Promise<DashboardPayload> {
  if (!getIntegrationStatus().espnConfigured) {
    return Promise.resolve(
      buildDemoDashboard(
        new Date().toISOString(),
        "Demo data. ESPN credentials are incomplete, so the league was not requested.",
      ),
    );
  }
  return loadEspnDashboard();
}
