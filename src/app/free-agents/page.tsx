import { SourceBanner } from "@/components/source-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadDashboard } from "@/lib/dashboard/load";
import { connection } from "next/server";

export const instant = false;

export default async function FreeAgentsPage() {
  await connection();
  const data = await loadDashboard();
  const ranked = [...data.freeAgents].sort(
    (a, b) => (b.seasonAverage ?? -1) - (a.seasonAverage ?? -1),
  );
  return (
    <div className="space-y-6">
      <SourceBanner data={data} />
      <div>
        <h2 className="text-2xl font-semibold">Free agents</h2>
        <p className="text-sm text-muted-foreground">
          {data.mode === "espn"
            ? "Available ESPN free agents and waiver players, sorted by season fantasy average."
            : "Simulated free agents. This is not the ESPN waiver wire."}
        </p>
      </div>
      {ranked.map((player, index) => (
        <Card key={player.id}>
          <CardHeader>
            <CardTitle>
              {index + 1}. {player.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p>
              {player.nbaTeam} · {player.position}
              {player.eligiblePositions ? ` · eligible ${player.eligiblePositions}` : ""} · season{" "}
              {player.seasonAverage ?? "—"} · recent {player.recentAverage ?? "—"}
            </p>
            {player.availability ? <p>Availability: {player.availability}</p> : null}
            {player.ownershipPercent != null ? <p>Owned in {player.ownershipPercent}% of ESPN leagues</p> : null}
            <p>{player.note}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
