"use client";

import { SourceBanner } from "@/components/source-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { estimateMoveDifference } from "@/lib/demo/compare";
import type { WeekReport } from "@/lib/recommend/engine";
import type { DashboardPayload } from "@/lib/types";
import { useMemo, useState } from "react";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function StreamingPlanner({ data, report }: { data: DashboardPayload; report: WeekReport | null }) {
  const [keepId, setKeepId] = useState(data.players[0]?.id ?? "");
  const [addId, setAddId] = useState(data.freeAgents[0]?.id ?? "");
  const keep = data.players.find((player) => player.id === keepId) ?? data.players[0];
  const add = data.freeAgents.find((player) => player.id === addId) ?? data.freeAgents[0];
  const comparison = useMemo(() => {
    if (!keep || !add || data.mode === "espn") return null;
    if (keep.estimatedRemainingPoints == null || add.estimatedWeekPoints == null) return null;
    return estimateMoveDifference(keep.estimatedRemainingPoints, add.estimatedWeekPoints);
  }, [keep, add, data.mode]);

  return (
    <div className="space-y-6">
      <SourceBanner data={data} />
      {report ? (
        <Card>
          <CardHeader><CardTitle>Streaming targets</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {report.pickups.slice(0, 8).map((player) => (
              <p key={player.id}>
                {player.name} ({player.nbaTeam}): {player.weekly ?? "—"} projected remaining points over {player.gamesRemaining ?? "—"} games. Back-to-backs {player.backToBack}. {player.perGame ?? "—"} per game. More games are not used without the per-game rate.
              </p>
            ))}
            <p className="text-muted-foreground">Best single swap net {report.moves[0]?.net ?? "—"}. {report.moves[0]?.explanation}</p>
          </CardContent>
        </Card>
      ) : null}
      <div>
        <h2 className="text-2xl font-semibold">Streaming planner</h2>
        <p className="text-sm text-muted-foreground">
          Sample week only. Rankings from live schedules arrive in a later phase.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sample calendar</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(data.mode === "espn" ? data.dailyScores.map((entry) => entry.day) : days).map((day) => {
            const score = data.dailyScores.find((entry) => entry.day === day);
            return (
              <div key={day} className="rounded-lg border border-border p-3 text-sm">
                <p className="font-medium">{day}</p>
                <p className="mt-1 text-muted-foreground">
                  {score
                    ? `${data.mode === "espn" ? "ESPN points" : "Sample score"} ${score.mine}–${score.opponent}`
                    : "No score for this day"}
                </p>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {data.mode === "demo" ? <Card>
        <CardHeader>
          <CardTitle>Compare a sample move</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm">
              <span>Option A: keep</span>
              <select
                className="w-full rounded-lg border border-border bg-background px-3 py-2"
                value={keepId}
                onChange={(event) => setKeepId(event.target.value)}
              >
                {data.players.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.name} · est. {player.estimatedRemainingPoints}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm">
              <span>Option B: add</span>
              <select
                className="w-full rounded-lg border border-border bg-background px-3 py-2"
                value={addId}
                onChange={(event) => setAddId(event.target.value)}
              >
                {data.freeAgents.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.name} · est. {player.estimatedWeekPoints}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {comparison && keep && add ? (
            <p className="text-sm">
              <span className={comparison.difference >= 0 ? "text-emerald-300" : "text-red-300"}>
                {comparison.difference >= 0 ? "+" : ""}
                {comparison.difference}
              </span>{" "}
              estimated fantasy points. {comparison.label} {add.note}
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            No players are added or dropped. Moves stay manual.
          </p>
        </CardContent>
      </Card> : null}
    </div>
  );
}
