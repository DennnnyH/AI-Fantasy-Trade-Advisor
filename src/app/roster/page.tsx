import { Facts } from "@/components/facts";
import { SourceBanner } from "@/components/source-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadDashboard } from "@/lib/dashboard/load";
import { oneDecimal } from "@/lib/utils";
import { connection } from "next/server";

export const instant = false;

export default async function RosterPage() {
  await connection();
  const data = await loadDashboard();
  return (
    <div className="space-y-6">
      <SourceBanner data={data} />
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{data.teamName}</h2>
        {data.leagueName ? <p className="text-muted-foreground">{data.leagueName}</p> : null}
      </div>
      <div className="grid gap-3">
        {data.players.map((player) => (
          <Card key={player.id}>
            <CardHeader>
              <CardTitle className="text-lg">{player.name}</CardTitle>
              <p className="text-muted-foreground">
                {player.nbaTeam} · {player.position}
                {player.lineupSlot ? ` · ${player.lineupSlot}` : ""}
              </p>
            </CardHeader>
            <CardContent>
              <Facts
                items={[
                  { label: "Season", value: oneDecimal(player.seasonAverage) },
                  { label: "Last 7", value: oneDecimal(player.last7Average) },
                  { label: "Last 15", value: oneDecimal(player.last14Average) },
                  ...(player.seasonFantasyPoints != null
                    ? [{ label: "Season points", value: oneDecimal(player.seasonFantasyPoints) }]
                    : []),
                  ...(player.fantasyPoints != null
                    ? [{ label: "This game", value: oneDecimal(player.fantasyPoints) }]
                    : []),
                ]}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
