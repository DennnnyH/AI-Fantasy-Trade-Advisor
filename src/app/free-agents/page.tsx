import { Facts } from "@/components/facts";
import { SourceBanner } from "@/components/source-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadDashboard } from "@/lib/dashboard/load";
import { oneDecimal } from "@/lib/utils";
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
        <h2 className="text-2xl font-semibold tracking-tight">Free agents</h2>
        <p className="max-w-2xl text-muted-foreground">
          {data.mode === "espn"
            ? "Available ESPN free agents and waiver players, sorted by season fantasy average."
            : "Simulated free agents. This is not the ESPN waiver wire."}
        </p>
      </div>
      {ranked.map((player, index) => (
        <Card key={player.id}>
          <CardHeader>
            <CardTitle className="text-lg">
              {index + 1}. {player.name}
            </CardTitle>
            <p className="text-muted-foreground">
              {player.nbaTeam} · {player.position}
              {player.eligiblePositions ? ` · ${player.eligiblePositions}` : ""}
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <Facts
              items={[
                { label: "Season", value: oneDecimal(player.seasonAverage) },
                { label: "Recent", value: oneDecimal(player.recentAverage) },
                ...(player.ownershipPercent != null
                  ? [{ label: "Owned", value: `${oneDecimal(player.ownershipPercent)}%` }]
                  : []),
                ...(player.availability ? [{ label: "Status", value: player.availability }] : []),
              ]}
            />
            {player.note ? <p className="text-muted-foreground">{player.note}</p> : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
