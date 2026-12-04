import { SourceBanner } from "@/components/source-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadDashboard } from "@/lib/dashboard/load";
import { connection } from "next/server";

export const instant = false;

export default async function RosterPage() {
  await connection();
  const data = await loadDashboard();
  return (
    <div className="space-y-6">
      <SourceBanner data={data} />
      <h2 className="text-2xl font-semibold">{data.teamName}</h2>
      {data.leagueName ? <p className="text-sm text-muted-foreground">{data.leagueName}</p> : null}
      <div className="grid gap-3">
        {data.players.map((player) => (
          <Card key={player.id}>
            <CardHeader>
              <CardTitle>
                {player.name}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  {player.nbaTeam} · {player.position}
                  {player.lineupSlot ? ` · ${player.lineupSlot}` : ""}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Season avg {player.seasonAverage ?? "—"} · last 7 {player.last7Average ?? "—"} · last 15{" "}
              {player.last14Average ?? "—"}
              {player.seasonFantasyPoints != null ? ` · season fantasy points ${player.seasonFantasyPoints}` : ""}
              {player.fantasyPoints != null ? ` · this game ${player.fantasyPoints}` : ""}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
