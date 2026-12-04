import type { WeekReport, RankedPlayer } from "../recommend/engine";
import { ROSTER_UNCHANGED_NOTICE } from "../espn/readonly";
import { oneDecimal } from "../utils";

export type ChatTurn = { role: "user" | "assistant"; text: string };

export type ChatCard = {
  name: string;
  nbaTeam: string;
  positions: string;
  upcoming: string;
  weekly: number | null;
  net: number | null;
  confidence: string;
  explanation: string;
  href: string;
};

export type ChatReply = {
  text: string;
  cards: ChatCard[];
  provider: "rules" | "openai";
  openaiUsed: boolean;
  rosterChanged: false;
  readOnly: true;
};

export type ChatContext = {
  mode: "demo" | "espn";
  stale: boolean;
  refreshedAt: string;
  espnError: string | null;
  leagueName: string | null;
  teamName: string;
  opponentName: string;
  report: WeekReport | null;
};

const TRANSACTION = /\b(add|drop|claim|waiver|execute|submit)\b/i;

export function replyToQuestion(message: string, history: ChatTurn[], context: ChatContext): ChatReply {
  const text = message.trim().slice(0, 2000);
  const safety = TRANSACTION.test(text) ? `${ROSTER_UNCHANGED_NOTICE} ` : "";
  const body = context.mode !== "espn" || !context.report
    ? "This session is not on a live ESPN league, so I will not answer with demo players."
    : answer(text, history, context.report, context);
  return {
    text: `${safety}${body}`.trim(),
    cards: context.report ? cardsFor(text, history, context.report) : [],
    provider: "rules",
    openaiUsed: false,
    rosterChanged: false,
    readOnly: true,
  };
}

export async function replyWithOptionalOpenAI(
  message: string,
  history: ChatTurn[],
  context: ChatContext,
  complete?: (rulesText: string) => Promise<string | null>,
): Promise<ChatReply> {
  const rules = replyToQuestion(message, history, context);
  if (!complete) return rules;
  const rewritten = await complete(rules.text);
  if (!rewritten || introducesNewNumber(rules.text, rewritten)) return rules;
  return { ...rules, text: `${rewritten} Numbers above come from the rules engine, not from the language model.`, provider: "openai", openaiUsed: true };
}

function answer(text: string, history: ChatTurn[], report: WeekReport, context: ChatContext): string {
  const stamp = `Data time ${context.refreshedAt}. ${context.stale ? "The last refresh is stale. " : ""}${context.espnError ? `ESPN error: ${context.espnError}. ` : ""}`;
  const names = mentioned(text, report);
  const follow = names.length === 1 ? priorName(history, report, names[0]) : null;
  const pair = names.length >= 2 ? names.slice(0, 2) : follow ? [follow, names[0]] : [];
  if (pair.length === 2) return `${stamp}${compare(pair[0], pair[1])}`;
  if (/win|matchup|ahead|behind/i.test(text)) return `${stamp}${matchup(report, context)}`;
  if (/stream/i.test(text)) return `${stamp}${stream(report)}`;
  if (/weak/i.test(text) || /drop/i.test(text)) return `${stamp}${drops(report)}`;
  if (/protect|risk/i.test(text)) return `${stamp}Stance is ${report.stance}. ${report.weightsNote} ${matchup(report, context)}`;
  if (/why/i.test(text) && names[0]) return `${stamp}${playerLine(names[0])}`;
  if (names[0] && /pickup|add|compare|free agent/i.test(text)) return `${stamp}${playerLine(names[0])}`;
  if (/pickup|who should i|free agent|maximize/i.test(text)) return `${stamp}${pickups(report)}`;
  return `${stamp}${pickups(report)} ${matchup(report, context)}`;
}

function pickups(report: WeekReport): string {
  const move = report.moves[0];
  if (!move) return `${report.freeAgentNote} No legal swap improved the projected week.`;
  return `Best simulated move: add ${move.adds.map((player) => player.name).join(" and ")} and drop ${move.drops.map((player) => player.name).join(" and ")}. Expected net ${move.net} (range ${move.range.low ?? "—"} to ${move.range.high ?? "—"}). Confidence ${move.confidence}. ${move.explanation}`;
}

function drops(report: WeekReport): string {
  const low = report.drops.filter((player) => player.weekly != null).slice(0, 3);
  if (!low.length) return "Drop values could not be projected because a schedule or rate is missing. Missing data is not treated as zero.";
  return `Lowest projected remaining production: ${low.map((player) => `${player.name} ${oneDecimal(player.weekly)} over ${player.gamesRemaining} game(s)`).join("; ")}. A single cold week is not enough when the 30-day split is still near the season average.`;
}

function stream(report: WeekReport): string {
  if (!report.dailyStreams.length) return "No remaining dated streams were calculated.";
  return report.dailyStreams.slice(0, 4).map((day) => `${day.date}: ${day.name} at ${day.perGame ?? "—"} projected points per game. ${day.note}`).join(" ");
}

function matchup(report: WeekReport, context: ChatContext): string {
  return `${context.teamName} ${oneDecimal(report.myScore)} versus ${context.opponentName} ${oneDecimal(report.opponentScore)}. Projected final ${oneDecimal(report.myProjected)}–${oneDecimal(report.opponentProjected)}. Expected margin ${oneDecimal(report.margin)}. Conservative ${oneDecimal(report.conservativeMargin)}. Best case ${oneDecimal(report.bestCaseMargin)}. This is not a win probability. Confidence ${report.projectionConfidence}.`;
}

function compare(left: RankedPlayer, right: RankedPlayer): string {
  const net = left.weekly != null && right.weekly != null ? Math.round((left.weekly - right.weekly) * 10) / 10 : null;
  const better = net == null ? "The weekly gap is unknown." : net > 0 ? `${left.name} projects ${net} more remaining points than ${right.name}.` : `${right.name} projects ${Math.abs(net)} more remaining points than ${left.name}.`;
  return `${playerLine(left)} ${playerLine(right)} ${better} That gap is an estimate.`;
}

function playerLine(player: RankedPlayer): string {
  return `${player.name} (${player.nbaTeam}, ${player.eligiblePositions ?? player.position}, ESPN ${player.id}). Actual ESPN averages: season ${fmt(player.seasonAverage)}, last 7 ${fmt(player.last7Average)}, last 15 ${fmt(player.last14Average)}, last 30 ${fmt(player.last30Average)}. Minutes ${player.minutesLabel}. Availability: ${player.availabilityLabel}. Estimated ${fmt(player.perGame)} per remaining game, ${fmt(player.weekly)} for the week, range ${fmt(player.weeklyLow)} to ${fmt(player.weeklyHigh)}. Games left ${player.gamesRemaining ?? "unknown"}. ${player.explanation}`;
}

function cardsFor(text: string, history: ChatTurn[], report: WeekReport): ChatCard[] {
  const names = mentioned(text, report);
  const extra = names.length === 1 ? priorName(history, report, names[0]) : null;
  const chosen = [...names, ...(extra ? [extra] : [])].slice(0, 2);
  const players = chosen.length ? chosen : report.moves[0] ? report.pickups.filter((player) => report.moves[0].adds.some((add) => add.id === player.id)) : [];
  return players.slice(0, 2).map((player) => ({
    name: player.name,
    nbaTeam: player.nbaTeam,
    positions: player.eligiblePositions ?? player.position,
    upcoming: player.upcoming.join(", ") || "none loaded",
    weekly: player.weekly,
    net: report.moves.find((move) => move.adds.some((add) => add.id === player.id))?.net ?? null,
    confidence: report.moves.find((move) => move.adds.some((add) => add.id === player.id))?.confidence ?? report.projectionConfidence,
    explanation: player.explanation,
    href: "/recommendations",
  }));
}

function mentioned(text: string, report: WeekReport): RankedPlayer[] {
  const hay = text.toLowerCase();
  return pool(report).filter((player) => hay.includes(player.name.toLowerCase()));
}

function priorName(history: ChatTurn[], report: WeekReport, current: RankedPlayer): RankedPlayer | null {
  const previous = [...history].reverse().map((turn) => turn.text).join(" ");
  return mentioned(previous, report).find((player) => player.id !== current.id) ?? null;
}

function pool(report: WeekReport): RankedPlayer[] {
  return [...report.drops, ...report.pickups];
}

function fmt(value: number | null | undefined): string {
  return oneDecimal(value);
}

function introducesNewNumber(source: string, rewritten: string): boolean {
  const known = new Set(source.match(/\d+(?:\.\d+)?/g) ?? []);
  return (rewritten.match(/\d+(?:\.\d+)?/g) ?? []).some((value) => !known.has(value));
}
