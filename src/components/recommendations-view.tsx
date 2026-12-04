"use client";

import { SourceBanner } from "@/components/source-banner";
import { ROSTER_UNCHANGED_NOTICE } from "@/lib/espn/readonly";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { WeekReport } from "@/lib/recommend/engine";
import type { DashboardPayload } from "@/lib/types";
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
          <p className="text-sm text-muted-foreground">
            Deterministic projections from ESPN scoring, remaining NBA games, and recent splits. Not a guaranteed result. {ROSTER_UNCHANGED_NOTICE}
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
      <p className="text-xs text-muted-foreground">Calculated {report.calculatedAt.replace("T", " ").slice(0, 19)} UTC. {report.weightsNote}</p>
      <div className="grid gap-3 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Current score</CardTitle></CardHeader>
          <CardContent className="text-sm">{report.myScore ?? "—"} – {report.opponentScore ?? "—"}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Projected final</CardTitle></CardHeader>
          <CardContent className="text-sm">
            {report.myProjected ?? "—"} – {report.opponentProjected ?? "—"}. Expected margin {report.margin ?? "—"}. Conservative {report.conservativeMargin ?? "—"}, best case {report.bestCaseMargin ?? "—"}. Stance {report.stance}. Confidence {report.projectionConfidence}. These are estimates, not win probabilities.
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Transactions</CardTitle></CardHeader>
          <CardContent className="text-sm">{report.acquisitionNote}</CardContent>
        </Card>
      </div>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Best moves</h3>
        {report.moves.map((move, index) => (
          <Card key={`${move.kind}-${index}`}>
            <CardHeader>
              <CardTitle>{index === 0 ? "Best" : index === 1 ? "Second" : "Third"} · {move.net >= 0 ? "+" : ""}{move.net} net weekly value</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>Add {move.adds.map((player) => `${player.name} (${player.weekly})`).join(", ")}. Drop {move.drops.map((player) => `${player.name} (${player.weekly})`).join(", ")}.</p>
              <p>{move.explanation}</p>
              <p className="text-muted-foreground">Expected improvement {move.net}. Range {move.range.low ?? "—"} to {move.range.high ?? "—"}. Data completeness {move.dataCompleteness}. Availability {move.availabilityConfidence}. Schedule {move.scheduleConfidence}. Confidence {move.confidence}. {move.uncertainty.join(" ") || "No extra uncertainty was flagged."}</p>
            </CardContent>
          </Card>
        ))}
      </section>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Simulate a move</h3>
        {report.moves[0] ? (
          <Card>
            <CardHeader><CardTitle>Current roster versus the top simulation</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>Current projected margin {report.margin ?? "—"}. After this simulation the expected margin changes by {report.moves[0].net}. Nothing is submitted to ESPN.</p>
              <p>Drop {report.moves[0].drops.map((player) => player.name).join(", ")}. Add {report.moves[0].adds.map((player) => player.name).join(", ")}.</p>
              <p>{report.freeAgentNote}</p>
            </CardContent>
          </Card>
        ) : <p className="text-sm text-muted-foreground">No legal simulation improved the projected week.</p>}
        <div className="grid gap-2 md:grid-cols-2">
          {report.dailyStreams.slice(0, 6).map((day) => (
            <Card key={day.date}>
              <CardHeader><CardTitle>{day.date}</CardTitle></CardHeader>
              <CardContent className="text-sm text-muted-foreground">{day.name} · {day.perGame ?? "—"} per game. {day.note}</CardContent>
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
                <CardTitle>{player.name} · score {player.score}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {player.nbaTeam} · {player.position} · ESPN {player.id}. Season {player.seasonAverage ?? "—"}, last 7 {player.last7Average ?? "—"}, last 15 {player.last14Average ?? "—"}, last 30 {player.last30Average ?? "—"}. {player.gamesRemaining ?? "—"} games left, {player.perGame ?? "—"} projected per game, {player.weekly ?? "—"} projected this week. {player.availabilityLabel} Upcoming: {player.upcoming.join(", ") || "none"}. {player.explanation}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Roster values</h3>
        {report.drops.map((player) => (
          <Card key={player.id}>
            <CardHeader><CardTitle>{player.name} · {player.weekly ?? "—"} projected remaining</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {player.gamesRemaining ?? "—"} games, minutes {player.minutesLabel}, {player.availabilityLabel}. {player.blip ? "Not a one-game drop." : "Compared with the best available adds in the moves above."} {player.explanation}
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
