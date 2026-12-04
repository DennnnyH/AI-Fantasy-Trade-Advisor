import assert from "node:assert/strict";
import test from "node:test";
import { buildWeekReport } from "./engine";
import { isOneWeekBlip, projectPerGame, remainingGames, weeklyPoints } from "./project";
import { addDays, remainingDates } from "./schedule";

test("projection regresses a hot week toward the season average", () => {
  const calm = projectPerGame({
    seasonPerGame: 30,
    last7: 30,
    last15: 30,
    last30: 30,
    minutesSeason: 30,
    minutesRecent: 30,
    availability: "ACTIVE",
  });
  const hot = projectPerGame({
    seasonPerGame: 30,
    last7: 50,
    last15: 50,
    last30: 50,
    minutesSeason: 30,
    minutesRecent: 30,
    availability: "ACTIVE",
  });
  assert.equal(calm.perGame, 30);
  assert.ok((hot.perGame ?? 0) < 50);
  assert.ok((hot.perGame ?? 0) > 30);
});

test("finished games are not remaining opportunities and missing rates stay null", () => {
  assert.equal(remainingGames([{ date: "20261203", state: "post", opponent: "vs BOS" }, { date: "20261205", state: "pre", opponent: "@ NYK" }]), 1);
  assert.equal(remainingGames(null), null);
  assert.equal(weeklyPoints(null, 3), null);
  assert.equal(weeklyPoints(20, null), null);
  assert.equal(weeklyPoints(20, 3), 60);
});

test("one cold week is not enough to call a player a blip-free drop", () => {
  assert.equal(isOneWeekBlip({
    seasonPerGame: 40,
    last7: 20,
    last15: 36,
    last30: 38,
    minutesSeason: 32,
    minutesRecent: 31,
    availability: "ACTIVE",
  }), true);
});

test("net weekly value and waiver limit", () => {
  const games = new Map<string, { date: string; state: "pre"; opponent: string }[] | null>([
    ["MIA", [{ date: "20261205", state: "pre", opponent: "vs BOS" }, { date: "20261206", state: "pre", opponent: "@ NYK" }]],
    ["TOR", [{ date: "20261205", state: "pre", opponent: "vs CHI" }]],
  ]);
  const report = buildWeekReport({
    roster: [
      base("1", "Keeper", "MIA", 40),
      base("2", "Replaceable", "TOR", 10),
    ],
    opponent: [base("9", "Opp", "MIA", 20)],
    freeAgents: [base("3", "Add", "MIA", 35, "FREEAGENT")],
    gamesByTeam: games,
    myScore: 100,
    opponentScore: 90,
    acquisitionType: "WAIVERS",
    acquisitionLimit: 1,
  });
  assert.equal(report.moves[0]?.kind, "one");
  assert.equal(report.moves.some((move) => move.kind === "two"), false);
  const add = report.pickups.find((player) => player.id === "3");
  const drop = report.drops.find((player) => player.id === "2");
  assert.ok(add?.weekly != null && drop?.weekly != null);
  assert.equal(report.moves[0]?.net, Math.round(((add?.weekly ?? 0) - (drop?.weekly ?? 0)) * 10) / 10);
  assert.match(report.acquisitionNote, /not the same as percent owned/);
});

test("a better season player is not dropped for a busier streamer", () => {
  const games = new Map<string, { date: string; state: "pre"; opponent: string }[] | null>([
    ["MIA", [{ date: "20261205", state: "pre", opponent: "vs BOS" }]],
    ["TOR", [{ date: "20261205", state: "pre", opponent: "vs CHI" }, { date: "20261206", state: "pre", opponent: "@ NYK" }]],
  ]);
  const report = buildWeekReport({
    roster: [
      base("1", "Anthony Davis", "MIA", 55),
      base("2", "End of bench", "MIA", 12),
    ],
    opponent: [base("9", "Opp", "TOR", 20)],
    freeAgents: [base("3", "Streamer", "TOR", 28, "FREEAGENT")],
    gamesByTeam: games,
    myScore: 100,
    opponentScore: 90,
    acquisitionType: "WAIVERS",
    acquisitionLimit: 1,
  });
  assert.equal(report.moves.some((move) => move.drops.some((player) => player.name === "Anthony Davis")), false);
  assert.equal(report.moves[0]?.drops[0]?.name, "End of bench");
});

test("two swaps stay disjoint, ineligible slots are skipped, and missing data is not high confidence", () => {
  const games = new Map<string, { date: string; state: "pre"; opponent: string }[] | null>([
    ["MIA", [{ date: "20261205", state: "pre", opponent: "vs BOS" }, { date: "20261206", state: "pre", opponent: "@ NYK" }]],
    ["TOR", null],
  ]);
  const report = buildWeekReport({
    roster: [
      { ...base("1", "Guard", "MIA", 12), lineupSlot: "PG", eligiblePositions: "PG" },
      { ...base("2", "Center", "MIA", 8), lineupSlot: "C", eligiblePositions: "C" },
    ],
    opponent: [base("9", "Opp", "MIA", 20)],
    freeAgents: [
      { ...base("3", "Center Add", "MIA", 40), eligiblePositions: "C", lineupSlot: "C" },
      { ...base("4", "Guard Add", "MIA", 36), eligiblePositions: "PG", lineupSlot: "PG" },
      { ...base("5", "Out", "MIA", 50, "OUT"), eligiblePositions: "PG" },
    ],
    gamesByTeam: games,
    myScore: 50,
    opponentScore: 90,
    acquisitionType: "WAIVERS",
    acquisitionLimit: 2,
  });
  assert.equal(report.stance, "chase");
  assert.equal(report.moves.some((move) => move.adds.some((player) => player.id === "5")), false);
  const two = report.moves.find((move) => move.kind === "two");
  assert.ok(two);
  assert.equal(new Set(two.adds.map((player) => player.id)).size, 2);
  assert.equal(new Set(two.drops.map((player) => player.id)).size, 2);
  assert.equal(report.moves.some((move) => move.confidence === "high" && move.uncertainty.length > 0), false);
  const unknown = buildWeekReport({
    roster: [{ ...base("2", "Unknown", "TOR", 8), seasonAverage: null, last7Average: null, last14Average: null, last30Average: null }],
    opponent: [],
    freeAgents: [],
    gamesByTeam: games,
    myScore: 10,
    opponentScore: 10,
    acquisitionType: null,
    acquisitionLimit: 1,
  });
  assert.equal(unknown.drops[0]?.weekly, null);
  assert.match(unknown.freeAgentNote, /No free agents/);
  assert.equal(unknown.moves.length, 0);
});

test("zero remaining games project zero only when the schedule is known", () => {
  const games = new Map<string, { date: string; state: "post"; opponent: string }[] | null>([
    ["MIA", [{ date: "20261203", state: "post", opponent: "vs BOS" }]],
  ]);
  const report = buildWeekReport({
    roster: [base("1", "Done", "MIA", 30)],
    opponent: [],
    freeAgents: [],
    gamesByTeam: games,
    myScore: 10,
    opponentScore: 10,
    acquisitionType: "WAIVERS",
    acquisitionLimit: -1,
  });
  assert.equal(report.drops[0]?.gamesRemaining, 0);
  assert.equal(report.drops[0]?.weekly, 0);
  assert.equal(report.projectionConfidence, "medium");
});

test("a lead rejects a small risky swap", () => {
  const games = new Map<string, { date: string; state: "pre"; opponent: string }[] | null>([
    ["MIA", [{ date: "20261205", state: "pre", opponent: "vs BOS" }]],
  ]);
  const report = buildWeekReport({
    roster: [base("1", "Steady", "MIA", 30)],
    opponent: [base("9", "Opp", "MIA", 10)],
    freeAgents: [base("3", "Hurt", "MIA", 34, "QUESTIONABLE")],
    gamesByTeam: games,
    myScore: 200,
    opponentScore: 100,
    acquisitionType: "WAIVERS",
    acquisitionLimit: 1,
  });
  assert.equal(report.stance, "protect");
  assert.equal(report.moves.length, 0);
});

test("remaining dates follow the current scoring period through the week", () => {
  assert.equal(addDays("20261203", 1), "20261204");
  const dates = remainingDates(new Date("2026-12-04T01:00:00.000Z"), 45, [42, 43, 44]);
  assert.equal(dates[0] > "20261201", true);
  assert.equal(dates.length, 4);
});

function base(id: string, name: string, team: string, average: number, availability = "ACTIVE") {
  return {
    id,
    name,
    nbaTeam: team,
    position: "SF",
    eligiblePositions: "SF/F",
    seasonAverage: average,
    last7Average: average,
    last14Average: average,
    last30Average: average,
    minutesSeason: 30,
    minutesRecent: 30,
    availability,
    lineupSlot: "SF",
  };
}
