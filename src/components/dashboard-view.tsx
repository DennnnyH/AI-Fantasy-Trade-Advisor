"use client";

import { SourceBanner } from "@/components/source-banner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GAME_STATUS_LABEL, type DashboardPayload, type GameStatus } from "@/lib/types";
import { oneDecimal } from "@/lib/utils";
import { useEffect, useState } from "react";

const statusClass: Record<GameStatus, string> = {
  playing: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  upcoming: "border-sky-500/40 bg-sky-500/15 text-sky-200",
  finished: "border-zinc-500/40 bg-zinc-500/20 text-zinc-200",
  off: "border-zinc-600/40 bg-zinc-800 text-zinc-300",
  injured: "border-red-500/40 bg-red-500/15 text-red-300",
  unknown: "border-amber-500/40 bg-amber-500/15 text-amber-200",
};

function stat(value: number | null) {
  return oneDecimal(value);
}

export function DashboardView() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let timer = 0;
    let active = true;

    async function load() {
      try {
        const response = await fetch("/api/dashboard");
        if (!response.ok) {
          throw new Error("Dashboard request failed");
        }
        const payload = (await response.json()) as DashboardPayload;
        if (active) {
          setData(payload);
          setError(null);
        }
      } catch {
        if (active) {
          setError("The latest refresh failed. Showing the last simulated snapshot when one exists.");
        }
      }
    }

    void load();
    timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, 15_000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (!data && !error) {
    return <p className="text-sm text-muted-foreground">Loading simulated dashboard…</p>;
  }

  if (!data) {
    return <p className="text-sm text-red-300">{error}</p>;
  }

  const ahead = data.actualScore ? data.actualScore.mine - data.actualScore.opponent : 0;

  return (
    <div className="space-y-6">
      <SourceBanner data={data} />
      {error ? <p className="text-sm text-red-300">{error}</p> : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">My team</p>
          <h2 className="text-2xl font-semibold">{data.teamName}</h2>
          <p className="text-sm text-muted-foreground">vs {data.opponentName}</p>
        </div>
        <p className="text-xs text-muted-foreground">
          Dashboard {data.refreshedAt.replace("T", " ").slice(0, 19)} UTC
          {data.nba.upstreamUpdatedAt
            ? ` · NBA ${data.nba.freshness} ${data.nba.upstreamUpdatedAt.replace("T", " ").slice(0, 19)} UTC`
            : ""}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Actual score</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {data.actualScore ? (
                <>
                  <span className={ahead >= 0 ? "text-emerald-300" : "text-red-300"}>
                    {oneDecimal(data.actualScore.mine)}
                  </span>
                  <span className="text-muted-foreground"> – {oneDecimal(data.actualScore.opponent)}</span>
                </>
              ) : (
                "—"
              )}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.mode === "espn" ? "Actual ESPN matchup points" : "Actual, simulated"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Estimated final</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {data.estimatedFinal
                ? `${oneDecimal(data.estimatedFinal.mine)} – ${oneDecimal(data.estimatedFinal.opponent)}`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.estimatedFinal ? "Estimate, not a guarantee" : "No projection model"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Active players</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.activePlayers ?? "—"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.mode === "espn" ? "Playing now" : "Playing now in the sample slate"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Games remaining</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{data.gamesRemaining ?? "—"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {data.mode === "espn" ? "Games still upcoming today" : "Sample player-games left this week"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Weekly matchup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{data.projectionNote}</p>
          <div className="grid grid-cols-3 gap-2 text-base">
            <p className="text-muted-foreground">Day</p>
            <p>Mine (actual)</p>
            <p>Opponent (actual)</p>
            {data.dailyScores.map((day) => (
              <div key={day.day} className="contents">
                <p>{day.day}</p>
                <p className={day.mine >= day.opponent ? "text-emerald-300" : "text-red-300"}>
                  {oneDecimal(day.mine)}
                </p>
                <p>{oneDecimal(day.opponent)}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

        {data.mode === "espn" ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm text-muted-foreground">Live fantasy points</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold text-emerald-300">{oneDecimal(data.liveFantasyPoints)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.playingNow ?? 0} playing · top {data.topLivePlayer ?? "—"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm text-muted-foreground">Finished today</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{oneDecimal(data.completedFantasyPoints)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{data.finishedToday ?? 0} final box scores</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-sm text-muted-foreground">Upcoming today</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{data.upcomingToday ?? "—"}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  NBA feed {data.nba.freshness}
                  {data.nba.error ? ` · ${data.nba.error}` : ""}
                </p>
              </CardContent>
            </Card>
          </div>
        ) : null}
        <Card>
          <CardHeader>
            <CardTitle>Live player tracker</CardTitle>
          </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-base">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 pr-3 font-medium">Player</th>
                <th className="py-2 pr-3 font-medium">Team</th>
                <th className="py-2 pr-3 font-medium">Pos</th>
                <th className="py-2 pr-3 font-medium">Opp</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Game FPTS</th>
                <th className="py-2 pr-3 font-medium">Season</th>
                <th className="py-2 pr-3 font-medium">MIN</th>
                <th className="py-2 pr-3 font-medium">3PT</th>
                <th className="py-2 pr-3 font-medium">PTS</th>
                <th className="py-2 pr-3 font-medium">REB</th>
                <th className="py-2 pr-3 font-medium">AST</th>
                <th className="py-2 pr-3 font-medium">STL</th>
                <th className="py-2 pr-3 font-medium">BLK</th>
                <th className="py-2 font-medium">TO</th>
              </tr>
            </thead>
            <tbody>
              {data.players.map((player) => (
                <tr key={player.id} className="border-t border-border">
                  <td className="py-3 pr-3 font-medium">{player.name}</td>
                  <td className="py-3 pr-3">{player.nbaTeam}</td>
                  <td className="py-3 pr-3">{player.position}</td>
                  <td className="py-3 pr-3">{player.opponent ?? "—"}</td>
                  <td className="py-3 pr-3">
                    <Badge variant="outline" className={statusClass[player.status]}>
                      {player.boxFreshness === "live" ? "Live" : GAME_STATUS_LABEL[player.status]}
                    </Badge>
                    {player.statusDetail ? (
                      <span className="mt-1 block text-xs text-muted-foreground">{player.statusDetail}</span>
                    ) : null}
                    {player.unmatched ? (
                      <span className="mt-1 block text-xs text-amber-200">Unmatched</span>
                    ) : null}
                  </td>
                  <td className="py-3 pr-3">
                    {stat(player.fantasyPoints)}
                    {player.boxFreshness === "cached" ? (
                      <span className="block text-xs text-muted-foreground">cached</span>
                    ) : null}
                  </td>
                  <td className="py-3 pr-3">{stat(player.seasonFantasyPoints ?? null)}</td>
                  <td className="py-3 pr-3">{stat(player.minutes)}</td>
                  <td className="py-3 pr-3">{player.threes ?? "—"}</td>
                  <td className="py-3 pr-3">{stat(player.points)}</td>
                  <td className="py-3 pr-3">{stat(player.rebounds)}</td>
                  <td className="py-3 pr-3">{stat(player.assists)}</td>
                  <td className="py-3 pr-3">{stat(player.steals)}</td>
                  <td className="py-3 pr-3">{stat(player.blocks)}</td>
                  <td className="py-3">{stat(player.turnovers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.players.some((player) => player.unmatched) ? (
            <form
              className="mt-4 flex flex-wrap items-end gap-2 text-sm"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                await fetch("/api/nba/mapping", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    espnPlayerId: form.get("espnPlayerId"),
                    nbaPlayerId: form.get("nbaPlayerId"),
                  }),
                });
              }}
            >
              <label className="grid gap-1">
                ESPN id
                <input name="espnPlayerId" className="rounded-lg border border-border bg-background px-2 py-1" />
              </label>
              <label className="grid gap-1">
                NBA athlete id
                <input name="nbaPlayerId" className="rounded-lg border border-border bg-background px-2 py-1" />
              </label>
              <button className="rounded-lg bg-primary px-3 py-2 text-primary-foreground" type="submit">
                Save mapping
              </button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
