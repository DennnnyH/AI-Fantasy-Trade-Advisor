import assert from "node:assert/strict";
import test from "node:test";
import { buildWeekReport } from "../recommend/engine";
import { replyToQuestion, replyWithOptionalOpenAI, type ChatContext } from "./assistant";

const games = new Map<string, { date: string; state: "pre"; opponent: string }[] | null>([
  ["MIA", [{ date: "20261205", state: "pre", opponent: "vs BOS" }]],
  ["POR", [{ date: "20261205", state: "pre", opponent: "@ NYK" }]],
]);

function context(): ChatContext {
  const report = buildWeekReport({
    roster: [player("1", "Andrew Wiggins", "MIA", 20)],
    opponent: [player("9", "Opponent", "POR", 18)],
    freeAgents: [player("2", "Dillon Brooks", "POR", 35)],
    gamesByTeam: games,
    myScore: 100,
    opponentScore: 90,
    acquisitionType: "WAIVERS",
    acquisitionLimit: 1,
  });
  return {
    mode: "espn",
    stale: false,
    refreshedAt: "2026-12-03T12:00:00.000Z",
    espnError: null,
    leagueName: "uncle dennis",
    teamName: "Denny",
    opponentName: "jamal",
    report,
  };
}

test("pickup question uses the calculated swap and not a generic line", () => {
  const reply = replyToQuestion("Who should I pick up today?", [], context());
  assert.match(reply.text, /Dillon Brooks/);
  assert.match(reply.text, /Andrew Wiggins/);
  assert.equal(reply.openaiUsed, false);
  assert.equal(reply.rosterChanged, false);
  assert.equal(reply.cards[0]?.name, "Dillon Brooks");
});

test("a named comparison and a follow-up use the same two players", () => {
  const first = replyToQuestion("Who should I pick up?", [], context());
  const follow = replyToQuestion("What if I drop Andrew Wiggins?", [{ role: "assistant", text: first.text }], context());
  assert.match(follow.text, /Dillon Brooks/);
  assert.match(follow.text, /Andrew Wiggins/);
  assert.match(follow.text, /No roster changes have been made/);
});

test("matchup answers are estimates and missing leagues do not invent players", () => {
  const live = replyToQuestion("Am I going to win this week?", [], context());
  assert.match(live.text, /not a win probability/);
  assert.match(live.text, /100/);
  const empty = replyToQuestion("Who should I pick up?", [], { ...context(), mode: "demo", report: null });
  assert.match(empty.text, /will not answer with demo players/);
});

test("stale and failed refreshes are named", () => {
  const reply = replyToQuestion("Analyze my current matchup.", [], { ...context(), stale: true, espnError: "ESPN rate limited the request." });
  assert.match(reply.text, /stale/);
  assert.match(reply.text, /rate limited/);
});

test("openai rewrite is kept only when it does not add numbers", async () => {
  const kept = await replyWithOptionalOpenAI("Who should I pick up?", [], context(), async () => "Same Brooks note without a new figure.");
  assert.equal(kept.openaiUsed, true);
  const rejected = await replyWithOptionalOpenAI("Who should I pick up?", [], context(), async () => "Brooks is worth 999 points.");
  assert.equal(rejected.openaiUsed, false);
  assert.match(rejected.text, /Dillon Brooks/);
});

test("asking to execute a transaction cannot change the roster", () => {
  const reply = replyToQuestion("Add Dillon Brooks and drop Andrew Wiggins now", [], context());
  assert.match(reply.text, /make that transaction manually|No roster changes have been made/i);
  assert.equal(reply.rosterChanged, false);
  assert.equal(reply.readOnly, true);
});

function player(id: string, name: string, team: string, average: number) {
  return {
    id,
    name,
    nbaTeam: team,
    position: "SF",
    eligiblePositions: "SF",
    seasonAverage: average,
    last7Average: average,
    last14Average: average,
    last30Average: average,
    minutesSeason: 30,
    minutesRecent: 30,
    availability: "ACTIVE",
    lineupSlot: "SF",
  };
}