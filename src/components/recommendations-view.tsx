"use client";

import { Facts } from "@/components/facts";
import { SourceBanner } from "@/components/source-banner";
import { ROSTER_UNCHANGED_NOTICE } from "@/lib/espn/readonly";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { WeekReport } from "@/lib/recommend/engine";
import type { DashboardPayload } from "@/lib/types";
import { oneDecimal } from "@/lib/utils";
import { useState } from "react";

export function RecommendationsView({
  dashboard,
  initialReport,
}: {
  dashboard: DashboardPayload;
  initialReport: WeekReport | null;
}) {
  const [report, setReport] = useState(initialReport);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function winWeek() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/recommendations");
      const body = (await response.json()) as { report: WeekReport | null };
      setReport(body.report);
    } catch {
      setError("The recommendation refresh failed. The last calculated report is still shown.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <SourceBanner data={dashboard} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Win my week</h2>
          <p className="max-w-2xl text-muted-foreground">
            Projections use ESPN scoring, remaining NBA games, and recent splits. They are estimates. {ROSTER_UNCHANGED_NOTICE}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void winWeek()}
          disabled={pending || dashboard.mode !== "espn"}
          className="rounded-lg bg-emerald-500 px-4 py-3 text-sm font-semibold text-black disabled:opacity-50"
        >
          {pending ? "Calculating…" : "WIN MY WEEK"}
        </button>
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      {!report ? <p className="text-sm text-muted-foreground">Recommendations need a connected ESPN league.</p> : <Report report={report} />}
    </div>
  );
}

function Report({ report }: { report: WeekReport }) {
  return (
    <div className="space-y-6">
      <p className="text-muted-foreground">Calculated {report.calculatedAt.replace("T", " ").slice(0, 19)} UTC. {report.weightsNote}</p>
      <div className="grid gap-3 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Current score</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold">{oneDecimal(report.myScore)} – {oneDecimal(report.opponentScore)}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Projected final</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-2xl font-semibold">{oneDecimal(report.myProjected)} – {oneDecimal(report.opponentProjected)}</p>
            <Facts
              items={[
                { label: "Margin", value: oneDecimal(report.margin) },
                { label: "Conservative", value: oneDecimal(report.conservativeMargin) },
                { label: "Best case", value: oneDecimal(report.bestCaseMargin) },
                { label: "Stance", value: report.stance },
                { label: "Confidence", value: report.projectionConfidence },
              ]}
            />
            <p className="text-muted-foreground">Estimates, not win probabilities.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Transactions</CardTitle></CardHeader>
          <CardContent>{report.acquisitionNote}</CardContent>
        </Card>
      </div>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Best moves</h3>
        {report.moves.map((move, index) => (
          <Card key={`${move.kind}-${index}`}>
            <CardHeader>
              <CardTitle>{index === 0 ? "Best" : index === 1 ? "Second" : "Third"} · {move.net >= 0 ? "+" : ""}{oneDecimal(move.net)} net weekly value</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p><span className="text-muted-foreground">Add </span>{move.adds.map((player) => `${player.name} (${oneDecimal(player.weekly)})`).join(", ")}</p>
              <p><span className="text-muted-foreground">Drop </span>{move.drops.map((player) => `${player.name} (${oneDecimal(player.weekly)})`).join(", ")}</p>
              <p>{move.explanation}</p>
              <Facts
                items={[
                  { label: "Improvement", value: oneDecimal(move.net) },
                  { label: "Range", value: `${oneDecimal(move.range.low)} to ${oneDecimal(move.range.high)}` },
                  { label: "Data", value: oneDecimal(move.dataCompleteness) },
                  { label: "Availability", value: move.availabilityConfidence },
                  { label: "Schedule", value: move.scheduleConfidence },
                  { label: "Confidence", value: move.confidence },
                ]}
              />
              <p className="text-muted-foreground">{move.uncertainty.join(" ") || "No extra uncertainty was flagged."}</p>
            </CardContent>
          </Card>
        ))}
      </section>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Simulate a move</h3>
        {report.moves[0] ? (
          <Card>
            <CardHeader><CardTitle>Current roster versus the top simulation</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <p>Current projected margin {oneDecimal(report.margin)}. After this simulation the expected margin changes by {oneDecimal(report.moves[0].net)}. Nothing is submitted to ESPN.</p>
              <p>Drop {report.moves[0].drops.map((player) => player.name).join(", ")}. Add {report.moves[0].adds.map((player) => player.name).join(", ")}.</p>
              <p>{report.freeAgentNote}</p>
            </CardContent>
          </Card>
        ) : <p className="text-sm text-muted-foreground">No legal simulation improved the projected week.</p>}
        <div className="grid gap-2 md:grid-cols-2">
          {report.dailyStreams.slice(0, 6).map((day) => (
            <Card key={day.date}>
              <CardHeader><CardTitle>{day.date}</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                <p>{day.name}</p>
                <p className="text-muted-foreground">{oneDecimal(day.perGame)} per game. {day.note}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Best pickups</h3>
        <div className="grid gap-3">
          {report.pickups.slice(0, 10).map((player) => (
            <Card key={player.id}>
              <CardHeader>
                <CardTitle>{player.name} · score {oneDecimal(player.score)}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-muted-foreground">{player.nbaTeam} · {player.position}</p>
                <Facts
                  items={[
                    { label: "Season", value: oneDecimal(player.seasonAverage) },
                    { label: "Last 7", value: oneDecimal(player.last7Average) },
                    { label: "Last 15", value: oneDecimal(player.last14Average) },
                    { label: "Last 30", value: oneDecimal(player.last30Average) },
                    { label: "Games left", value: player.gamesRemaining == null ? "—" : String(player.gamesRemaining) },
                    { label: "Per game", value: oneDecimal(player.perGame) },
                    { label: "This week", value: oneDecimal(player.weekly) },
                  ]}
                />
                <p>{player.availabilityLabel}</p>
                <p className="text-muted-foreground">Upcoming: {player.upcoming.join(", ") || "none"}.</p>
                <p>{player.explanation}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Roster values</h3>
        {report.drops.map((player) => (
          <Card key={player.id}>
            <CardHeader><CardTitle>{player.name} · {oneDecimal(player.weekly)} projected remaining</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Facts
                items={[
                  { label: "Games", value: player.gamesRemaining == null ? "—" : String(player.gamesRemaining) },
                  { label: "Minutes", value: player.minutesLabel },
                  { label: "Availability", value: player.availabilityLabel },
                ]}
              />
              <p>{player.blip ? "Not a one-game drop." : "Compared with the best available adds in the moves above."}</p>
              <p className="text-muted-foreground">{player.explanation}</p>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
