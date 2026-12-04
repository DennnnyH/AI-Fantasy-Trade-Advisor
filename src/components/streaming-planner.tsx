"use client";

import { SourceBanner } from "@/components/source-banner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { estimateMoveDifference } from "@/lib/demo/compare";
import type { WeekReport } from "@/lib/recommend/engine";
import type { DashboardPayload } from "@/lib/types";
import { formatGameDay } from "@/lib/recommend/project";
import { oneDecimal } from "@/lib/utils";
import { useMemo, useState } from "react";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function nextGameLabel(upcoming: string[]): { sort: string; label: string } {
  const next = [...upcoming].sort()[0];
  if (!next) return { sort: "99999999", label: "No game left" };
  const date = next.slice(0, 8);
  const opponent = next.slice(9);
  return { sort: date, day: formatGameDay(date), label: `${formatGameDay(date)} ${opponent}` };
}

export function StreamingPlanner({ data, report }: { data: DashboardPayload; report: WeekReport | null }) {
  const [sortBy, setSortBy] = useState<"role" | "next" | "perGame">("role");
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
          <CardHeader>
            <CardTitle>Streaming targets</CardTitle>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSortBy("role")}
                className={sortBy === "role" ? "rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground" : "rounded-lg bg-muted px-3 py-1.5 text-sm"}
              >
                Sort by short-term role
              </button>
              <button
                type="button"
                onClick={() => setSortBy("next")}
                className={sortBy === "next" ? "rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground" : "rounded-lg bg-muted px-3 py-1.5 text-sm"}
              >
                Sort by next game
              </button>
              <p className="w-full text-sm text-muted-foreground">
                {sortBy === "next"
                  ? "Grouped by the day they play. Inside each day, the best short-term role is first, so you can pick one stream and move to the next date."
                  : "Short-term role uses the minutes jump and teammates who are out. Sort by next game to cycle those same players one day at a time."}
              </p>
              <button
                type="button"
                onClick={() => setSortBy("perGame")}
                className={sortBy === "perGame" ? "rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground" : "rounded-lg bg-muted px-3 py-1.5 text-sm"}
              >
                Sort by points per game
              </button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Player</th>
                    <th className="py-2 pr-3 font-medium">Next game</th>
                    <th className="py-2 pr-3 font-medium">Games left</th>
                    <th className="py-2 pr-3 font-medium">Per game</th>
                    <th className="py-2 pr-3 font-medium">This week</th>
                    <th className="py-2 font-medium">Back-to-backs</th>
                  </tr>
                </thead>
                <tbody>
                  {report.pickups
                    .filter((player) => player.upcoming.length > 0 && (player.gamesRemaining ?? 0) > 0)
                    .map((player) => ({ player, next: nextGameLabel(player.upcoming) }))
                    .sort((a, b) => {
                      if (sortBy === "perGame") return (b.player.perGame ?? -1) - (a.player.perGame ?? -1) || a.next.sort.localeCompare(b.next.sort);
                      if (sortBy === "next") return a.next.sort.localeCompare(b.next.sort) || b.player.shortTermScore - a.player.shortTermScore;
                      return b.player.shortTermScore - a.player.shortTermScore || a.next.sort.localeCompare(b.next.sort);
                    })
                    .flatMap((row, index, rows) => {
                      const dayBreak = sortBy === "next" && (index === 0 || rows[index - 1]?.next.sort !== row.next.sort);
                      const { player, next } = row;
                      return [
                        dayBreak ? (
                          <tr key={`day-${next.sort}`}>
                            <td colSpan={6} className="bg-muted/50 py-2 pr-3 font-semibold">{next.day}</td>
                          </tr>
                        ) : null,
                        <tr key={player.id} className="border-t border-border">
                      <td className="py-3 pr-3 font-medium">
                        {player.name}
                        <span className="mt-0.5 block font-normal text-muted-foreground">{player.nbaTeam}</span>
                        <span className="mt-1 block max-w-md font-normal text-muted-foreground">{player.shortTermNote}</span>
                      </td>
                      <td className="py-3 pr-3">{next.label}</td>
                      <td className="py-3 pr-3">{player.gamesRemaining ?? "—"}</td>
                      <td className="py-3 pr-3">{oneDecimal(player.perGame)}</td>
                      <td className="py-3 pr-3">{oneDecimal(player.weekly)}</td>
                      <td className="py-3">{player.backToBack}</td>
                    </tr>,
                      ];
                    })}
                </tbody>
              </table>
            </div>
            {report.moves[0] ? (
              <p>
                Best swap is {report.moves[0].net >= 0 ? "+" : ""}{oneDecimal(report.moves[0].net)} for the week. Add {report.moves[0].adds.map((player) => player.name).join(" and ")}. Drop {report.moves[0].drops.map((player) => player.name).join(" and ")}.
              </p>
            ) : null}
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
                    ? `${data.mode === "espn" ? "ESPN points" : "Sample score"} ${oneDecimal(score.mine)}–${oneDecimal(score.opponent)}`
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
                    {player.name} · est. {oneDecimal(player.estimatedRemainingPoints)}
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
                    {player.name} · est. {oneDecimal(player.estimatedWeekPoints)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {comparison && keep && add ? (
            <p className="text-sm">
              <span className={comparison.difference >= 0 ? "text-emerald-300" : "text-red-300"}>
                {comparison.difference >= 0 ? "+" : ""}
                {oneDecimal(comparison.difference)}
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
