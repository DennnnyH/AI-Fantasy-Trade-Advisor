export function readEnvValue(name: string): string {
  return process.env[name]?.trim().replace(/^["']|["']$/g, "") ?? "";
}

export function buildEspnCookie(swid: string, espnS2: string): string {
  const id = swid.trim().replace(/^["']|["']$/g, "");
  const token = espnS2.trim().replace(/^["']|["']$/g, "");
  if (!id || !token) {
    throw new Error("ESPN session values are missing.");
  }
  return `SWID=${id}; espn_s2=${token}`;
}

export function espnCredentials() {
  const swid = readEnvValue("ESPN_SWID");
  const espnS2 = readEnvValue("ESPN_S2");
  const leagueId = readEnvValue("ESPN_LEAGUE_ID");
  const seasonYear = readEnvValue("ESPN_SEASON_YEAR");
  return { swid, espnS2, leagueId, seasonYear };
}
