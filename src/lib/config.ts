export const APP_NAME = "CourtVision AI";
export const PHASE = 6;
export const DASHBOARD_REFRESH_MS = 15_000;
export const DASHBOARD_CACHE_MS = 15_000;

const ESPN_ENV_KEYS = [
  "ESPN_SWID",
  "ESPN_S2",
  "ESPN_LEAGUE_ID",
  "ESPN_SEASON_YEAR",
] as const;

export type IntegrationStatus = {
  espnConfigured: boolean;
  missingEspn: string[];
  openaiConfigured: boolean;
  openaiRequired: false;
  phase: number;
};

function present(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

export function getIntegrationStatus(): IntegrationStatus {
  const missingEspn = ESPN_ENV_KEYS.filter((key) => !present(key));
  return {
    espnConfigured: missingEspn.length === 0,
    missingEspn: [...missingEspn],
    openaiConfigured: present("OPENAI_API_KEY"),
    openaiRequired: false,
    phase: PHASE,
  };
}
