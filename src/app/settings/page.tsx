import { SourceBanner } from "@/components/source-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DASHBOARD_REFRESH_MS, getIntegrationStatus } from "@/lib/config";
import { loadDashboard } from "@/lib/dashboard/load";
import { connection } from "next/server";

export const instant = false;

export default async function SettingsPage() {
  await connection();
  const status = getIntegrationStatus();
  const data = await loadDashboard();
  return (
    <div className="space-y-6">
      <SourceBanner data={data} />
      <div>
        <h2 className="text-2xl font-semibold">Settings</h2>
        <p className="text-sm text-muted-foreground">
          Credential values stay on the server and are never shown here.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Integrations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>Data source: {data.mode === "espn" ? "real ESPN league" : "demo"}</p>
          <p>Phase: {status.phase}</p>
          <p>ESPN credentials present: {status.espnConfigured ? "yes" : "no"}</p>
          {!status.espnConfigured ? (
            <p className="text-muted-foreground">Missing names only: {status.missingEspn.join(", ")}</p>
          ) : null}
          {data.espnError ? <p className="text-red-300">{data.espnError}</p> : null}
          <p>League: {data.leagueName ?? "—"}</p>
          <p>Season: {data.seasonId ?? "—"}</p>
          <p>Scoring type: {data.scoringType ?? "—"}</p>
          <p>OpenAI key present: {status.openaiConfigured ? "yes" : "no"}</p>
          <p>OpenAI required: no.</p>
          <p>Dashboard refresh: every {DASHBOARD_REFRESH_MS / 1000} seconds while this tab is visible. ESPN itself is cached for 60 seconds.</p>
        </CardContent>
      </Card>
      {data.scoringLines.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>ESPN scoring settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {data.scoringLines.map((line) => (
              <p key={line.statId}>
                {line.name}: {line.points} per unit
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}
      {data.rosterSlots.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Roster slots</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {data.rosterSlots.map((slot) => (
              <p key={slot.slotId}>
                {slot.name}: {slot.count}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
