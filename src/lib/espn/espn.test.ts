import assert from "node:assert/strict";
import test from "node:test";
import { buildEspnCookie } from "./cookies";
import { assertEspnReadOnly } from "./readonly";
import { parseFreeAgents, parseLeague } from "./parse";
import { scoreStats } from "./scoring";

const scoringItems = [
  { statId: 0, points: 1 },
  { statId: 1, points: 4 },
  { statId: 2, points: 4 },
  { statId: 3, points: 2 },
  { statId: 11, points: -2 },
];

const mitchellStats = {
  "0": 504,
  "1": 10,
  "2": 31,
  "3": 104,
  "4": 10,
  "6": 87,
  "11": 60,
  "13": 181,
  "14": 371,
  "15": 94,
  "16": 119,
  "17": 48,
  "37": 2,
  "38": 0,
  "39": 0,
};

const mitchellItems = [
  { statId: 37, points: 1, pointsOverrides: {} },
  { statId: 6, points: 1, pointsOverrides: {} },
  { statId: 38, points: 1, pointsOverrides: {} },
  { statId: 14, points: -1, pointsOverrides: {} },
  { statId: 15, points: 1, pointsOverrides: {} },
  { statId: 39, points: 3, pointsOverrides: {} },
  { statId: 16, points: -1, pointsOverrides: {} },
  { statId: 17, points: 1, pointsOverrides: {} },
  { statId: 3, points: 2, pointsOverrides: {} },
  { statId: 4, points: 0.5, pointsOverrides: {} },
  { statId: 11, points: -2, pointsOverrides: {} },
  { statId: 13, points: 2, pointsOverrides: {} },
  { statId: 0, points: 1, pointsOverrides: {} },
  { statId: 1, points: 4, pointsOverrides: {} },
  { statId: 2, points: 4, pointsOverrides: {} },
];

function player(id: number, name: string, stats = { "0": 10, "1": 1, "2": 1, "3": 2, "11": 1 }) {
  return {
    playerId: id,
    lineupSlotId: 0,
    injuryStatus: "ACTIVE",
    playerPoolEntry: {
      player: {
        id,
        fullName: name,
        proTeamId: 14,
        defaultPositionId: 0,
        eligibleSlots: [0, 5],
        injuryStatus: "ACTIVE",
        stats: [
          {
            seasonId: 2027,
            scoringPeriodId: 0,
            statSourceId: 0,
            statSplitTypeId: 0,
            appliedTotal: scoreStats(stats, scoringItems.map((item) => ({ ...item, isReverseItem: false, pointsOverrides: {} }))),
            appliedAverage: 20,
            stats,
          },
        ],
      },
    },
  };
}

const fixture = {
  id: 100,
  seasonId: 2027,
  scoringPeriodId: 3,
  settings: {
    name: "Fixture League",
    scoringSettings: { scoringType: "H2H_POINTS", scoringItems },
    rosterSettings: { lineupSlotCounts: { "0": 1, "11": 2 } },
    acquisitionSettings: { acquisitionLimit: -1, acquisitionType: "WAIVERS", waiverHours: 24 },
  },
  status: { currentMatchupPeriod: 1 },
  teams: [
    {
      id: 7,
      location: "Home",
      nickname: "Side",
      abbrev: "HOME",
      owners: ["{OWNER-A}"],
      roster: { entries: [player(1, "Fixture Guard")] },
    },
    {
      id: 2,
      location: "Away",
      nickname: "Side",
      abbrev: "AWAY",
      owners: ["{OWNER-B}"],
      roster: { entries: [player(2, "Fixture Wing")] },
    },
  ],
  schedule: [
    {
      matchupPeriodId: 1,
      home: { teamId: 7, totalPoints: 40, pointsByScoringPeriod: { "1": 10, "2": 30 } },
      away: { teamId: 2, totalPoints: 25, pointsByScoringPeriod: { "1": 15, "2": 10 } },
    },
  ],
};

test("espn client rejects writes and non-read hosts", () => {
  const read = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/2027/segments/0/leagues/1?view=mRoster";
  assert.doesNotThrow(() => assertEspnReadOnly(read, "GET"));
  assert.throws(() => assertEspnReadOnly(read, "POST"), /writes are disabled/);
  assert.throws(
    () => assertEspnReadOnly("https://lm-api-writes.fantasy.espn.com/apis/v3/games/fba/seasons/2027/segments/0/leagues/1", "GET"),
    /read-only fantasy host/,
  );
});

test("cookie keeps SWID braces and does not include values in a separate field", () => {
  const cookie = buildEspnCookie("{ABC-123}", "token-value");
  assert.equal(cookie, "SWID={ABC-123}; espn_s2=token-value");
  assert.equal(cookie.includes("%7B"), false);
});

test("missing cookie parts fail without echoing a secret", () => {
  assert.throws(() => buildEspnCookie("", "secret-token"), /missing/);
});

test("league parse identifies the matching owner and not the first team", () => {
  const swapped = {
    ...fixture,
    teams: [fixture.teams[1], fixture.teams[0]],
  };
  const league = parseLeague(swapped, "{OWNER-A}");
  assert.equal(league.name, "Fixture League");
  assert.deepEqual(league.myTeamIds, [7]);
  assert.equal(league.matchup?.mine.totalPoints, 40);
  assert.equal(league.matchup?.opponent.name, "Away Side");
  assert.equal(league.teams.find((team) => team.id === 7)?.players[0]?.nbaTeam, "MIA");
});

test("ambiguous owners do not pick a team", () => {
  const league = parseLeague(fixture, "{NOBODY}");
  assert.deepEqual(league.myTeamIds, []);
  assert.equal(league.matchup, null);
});

test("multiple owned teams stay ambiguous", () => {
  const both = structuredClone(fixture);
  both.teams[1].owners = ["{OWNER-A}"];
  const league = parseLeague(both, "{OWNER-A}");
  assert.deepEqual(league.myTeamIds, [7, 2]);
});

test("scoring settings reproduce a known ESPN applied total", () => {
  const total = scoreStats(
    mitchellStats,
    mitchellItems.map((item) => ({ ...item, isReverseItem: false })),
  );
  assert.equal(total, 864);
});

test("invalid league payload is rejected", () => {
  assert.throws(() => parseLeague({ id: 1 }, "{OWNER-A}"), /expected shape/);
});

test("free agents parse availability and ownership", () => {
  const agents = parseFreeAgents(
    {
      players: [
        {
          id: 9,
          status: "WAIVERS",
          player: player(9, "Fixture Free Agent").playerPoolEntry.player,
        },
      ],
    },
    2027,
  );
  assert.equal(agents[0]?.availability, "WAIVERS");
  assert.equal(agents[0]?.name, "Fixture Free Agent");
  assert.equal(agents.length, 1);
});

test("free agent payload without players is rejected", () => {
  assert.throws(() => parseFreeAgents({}, 2027), /expected shape/);
});
