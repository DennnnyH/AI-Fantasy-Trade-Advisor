import assert from "node:assert/strict";
import test from "node:test";
import { boxLineToStatMap, classifyGameState, fantasyPointsForBox, parseMinutes, parseSummaryPlayers } from "./box";
import { applySlate, resolveAthleteId } from "./merge";
import type { ScoringItem } from "../espn/scoring";
import type { RosterPlayer } from "../types";

const items: ScoringItem[] = [
  { statId: 0, points: 1, isReverseItem: false, pointsOverrides: {} },
  { statId: 1, points: 4, isReverseItem: false, pointsOverrides: {} },
  { statId: 2, points: 4, isReverseItem: false, pointsOverrides: {} },
  { statId: 3, points: 2, isReverseItem: false, pointsOverrides: {} },
  { statId: 4, points: 0.5, isReverseItem: false, pointsOverrides: {} },
  { statId: 6, points: 1, isReverseItem: false, pointsOverrides: {} },
  { statId: 11, points: -2, isReverseItem: false, pointsOverrides: {} },
  { statId: 13, points: 2, isReverseItem: false, pointsOverrides: {} },
  { statId: 14, points: -1, isReverseItem: false, pointsOverrides: {} },
  { statId: 15, points: 1, isReverseItem: false, pointsOverrides: {} },
  { statId: 16, points: -1, isReverseItem: false, pointsOverrides: {} },
  { statId: 17, points: 1, isReverseItem: false, pointsOverrides: {} },
  { statId: 37, points: 1, isReverseItem: false, pointsOverrides: {} },
  { statId: 38, points: 1, isReverseItem: false, pointsOverrides: {} },
  { statId: 39, points: 3, isReverseItem: false, pointsOverrides: {} },
];

const summary = {
  header: {
    competitions: [
      {
        status: { type: { state: "in", completed: false, shortDetail: "End of 1st" } },
        competitors: [
          { homeAway: "home", team: { abbreviation: "MIA" } },
          { homeAway: "away", team: { abbreviation: "WSH" } },
        ],
      },
    ],
  },
  boxscore: {
    players: [
      {
        team: { abbreviation: "MIA" },
        statistics: [
          {
            keys: [
              "minutes",
              "points",
              "fieldGoalsMade-fieldGoalsAttempted",
              "threePointFieldGoalsMade-threePointFieldGoalsAttempted",
              "freeThrowsMade-freeThrowsAttempted",
              "rebounds",
              "assists",
              "turnovers",
              "steals",
              "blocks",
              "offensiveRebounds",
            ],
            athletes: [
              {
                didNotPlay: false,
                athlete: { id: "6583", displayName: "Anthony Davis" },
                stats: ["9", "4", "2-5", "0-0", "0-0", "4", "0", "0", "0", "0", "0"],
              },
              {
                didNotPlay: true,
                reason: "Coach's Decision",
                athlete: { id: "999", displayName: "Bench Player" },
                stats: [],
              },
            ],
          },
        ],
      },
    ],
  },
};

function roster(id: string, name: string): RosterPlayer {
  return {
    id,
    name,
    nbaTeam: "TOR",
    position: "PF",
    opponent: null,
    status: "unknown",
    fantasyPoints: 876.5,
    minutes: null,
    points: null,
    rebounds: null,
    assists: null,
    steals: null,
    blocks: null,
    turnovers: null,
    estimatedRemainingPoints: null,
    gamesRemaining: null,
    seasonAverage: 40,
    last7Average: null,
    last14Average: null,
  };
}

test("game states map to tracker labels", () => {
  assert.equal(classifyGameState("in", false), "playing");
  assert.equal(classifyGameState("pre", false), "upcoming");
  assert.equal(classifyGameState("post", true), "finished");
});

test("minutes accept clock strings", () => {
  assert.equal(parseMinutes("9"), 9);
  assert.equal(parseMinutes("32:30"), 32.5);
  assert.equal(parseMinutes("DNP"), null);
});

test("live box score uses league scoring and does not double count", () => {
  const [line] = parseSummaryPlayers(summary);
  assert.equal(line?.athleteId, "6583");
  assert.equal(line?.points, 4);
  assert.equal(line?.threes, "0-0");
  const once = fantasyPointsForBox(line!, items);
  const twice = fantasyPointsForBox(line!, items);
  assert.equal(once, twice);
  assert.equal(once, 7);
  const stats = boxLineToStatMap(line!);
  assert.equal(stats["13"], 2);
  assert.equal(stats["14"], 5);
});

test("espn id matches the same nba athlete and rejects a different name", () => {
  const matched = applySlate(
    [roster("6583", "Anthony Davis")],
    {
      provider: "espn-site",
      simulated: false,
      date: "20261203",
      fetchedAt: "2026-12-04T01:00:00.000Z",
      stale: false,
      games: [],
      players: parseSummaryPlayers(summary),
      error: null,
    },
    items,
    [],
  );
  assert.equal(matched[0]?.fantasyPoints, 7);
  assert.equal(matched[0]?.seasonFantasyPoints, undefined);
  assert.equal(matched[0]?.nbaTeam, "MIA");
  assert.equal(matched[0]?.status, "playing");
  assert.equal(matched[0]?.boxFreshness, "live");

  const wrong = applySlate(
    [roster("6583", "Someone Else")],
    {
      provider: "espn-site",
      simulated: false,
      date: "20261203",
      fetchedAt: "2026-12-04T01:00:00.000Z",
      stale: false,
      games: [],
      players: parseSummaryPlayers(summary),
      error: null,
    },
    items,
    [],
  );
  assert.equal(wrong[0]?.unmatched, true);
  assert.equal(wrong[0]?.fantasyPoints, null);
});

test("manual mapping can point an espn id at a different nba id", () => {
  const resolved = resolveAthleteId(roster("111", "Anthony Davis"), [
    { espnPlayerId: "111", nbaPlayerId: "6583" },
  ]);
  assert.deepEqual(resolved, { id: "6583", explicit: true });
  const applied = applySlate(
    [roster("111", "Anthony Davis")],
    {
      provider: "espn-site",
      simulated: false,
      date: "20261203",
      fetchedAt: "2026-12-04T01:00:00.000Z",
      stale: true,
      games: [],
      players: parseSummaryPlayers(summary),
      error: "previous failure",
    },
    items,
    [{ espnPlayerId: "111", nbaPlayerId: "6583" }],
  );
  assert.equal(applied[0]?.boxFreshness, "cached");
  assert.equal(applied[0]?.fantasyPoints, 7);
});

test("a player with no game today is not given another player's line", () => {
  const applied = applySlate(
    [roster("42", "Idle Player")],
    {
      provider: "espn-site",
      simulated: false,
      date: "20261203",
      fetchedAt: "2026-12-04T01:00:00.000Z",
      stale: false,
      games: [{ eventId: "1", state: "pre", detail: "7:00 PM", startTime: null, home: "BOS", away: "TOR" }],
      players: parseSummaryPlayers(summary),
      error: null,
    },
    items,
    [],
  );
  assert.equal(applied[0]?.fantasyPoints, null);
  assert.equal(applied[0]?.status, "off");
  assert.match(applied[0]?.statusDetail ?? "", /Next TOR @ BOS/);
});

test("provider failure keeps the last slate marked stale", async () => {
  const { createNbaProvider, resetNbaCacheForTests } = await import("./provider");
  resetNbaCacheForTests();
  const provider = createNbaProvider();
  const original = global.fetch;
  global.fetch = (async () => {
    throw new Error("network down");
  }) as typeof fetch;
  const slate = await provider.getSlate({ rosterAthleteIds: ["1"], rosterTeams: ["MIA"] });
  global.fetch = original;
  assert.equal(slate.stale, true);
  assert.match(slate.error ?? "", /network down|NBA provider/);
  assert.equal(slate.players.length, 0);
});
