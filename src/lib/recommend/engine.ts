import {
  adjustForMatchup,
  availabilityRisk,
  backToBacks,
  isOneWeekBlip,
  matchupStance,
  minutesTrend,
  projectPerGame,
  projectionBand,
  recommendationScore,
  remainingGames,
  slotAllows,
  weeklyPoints,
  nextPlay,
  shortTermRead,
  type RateInput,
  type TeamGame,
} from "./project";
import { oneDecimal } from "../utils";

export type RecommendPlayer = {
  id: string;
  name: string;
  nbaTeam: string;
  position: string;
  eligiblePositions?: string;
  seasonAverage: number | null;
  last7Average: number | null;
  last14Average: number | null;
  last30Average?: number | null;
  minutesSeason?: number | null;
  minutesRecent?: number | null;
  availability?: string | null;
  lineupSlot?: string;
};

export type RankedPlayer = RecommendPlayer & {
  perGame: number | null;
  gamesRemaining: number | null;
  weekly: number | null;
  score: number;
  upcoming: string[];
  backToBack: number;
  minutesLabel: string;
  availabilityLabel: string;
  explanation: string;
  blip: boolean;
  weeklyLow: number | null;
  weeklyHigh: number | null;
  completeness: number;
  uncertainty: string[];
  shortTermNote: string;
  shortTermScore: number;
};

export type SwapMove = {
  kind: "one" | "two";
  adds: { id: string; name: string; weekly: number }[];
  drops: { id: string; name: string; weekly: number }[];
  net: number;
  score: number;
  confidence: "low" | "medium" | "high";
  range: { low: number | null; high: number | null };
  dataCompleteness: number;
  availabilityConfidence: string;
  scheduleConfidence: string;
  uncertainty: string[];
  explanation: string;
};

export type WeekReport = {
  calculatedAt: string;
  stance: ReturnType<typeof matchupStance>;
  myScore: number | null;
  opponentScore: number | null;
  myRemaining: number | null;
  opponentRemaining: number | null;
  myProjected: number | null;
  opponentProjected: number | null;
  margin: number | null;
  conservativeMargin: number | null;
  bestCaseMargin: number | null;
  projectionConfidence: "low" | "medium" | "high";
  pickups: RankedPlayer[];
  drops: RankedPlayer[];
  moves: SwapMove[];
  dailyStreams: { date: string; playerId: string; name: string; perGame: number | null; note: string }[];
  freeAgentNote: string;
  acquisitionNote: string;
  weightsNote: string;
};

function rates(player: RecommendPlayer): RateInput {
  return {
    seasonPerGame: player.seasonAverage,
    last7: player.last7Average,
    last15: player.last14Average,
    last30: player.last30Average ?? null,
    minutesSeason: player.minutesSeason ?? null,
    minutesRecent: player.minutesRecent ?? null,
    availability: player.availability ?? null,
  };
}

function rankPlayer(
  player: RecommendPlayer,
  games: TeamGame[] | null,
  maxWeekly: number,
  maxGames: number,
  absences: { name: string; status: string }[],
  defense: { opponent: string; allowed: number; average: number } | null,
): RankedPlayer {
  const input = rates(player);
  const projected = projectPerGame(input);
  const left = remainingGames(games);
  const weekly = weeklyPoints(projected.perGame, left);
  const trend = minutesTrend(input);
  const risk = availabilityRisk(input.availability);
  const b2b = games ? backToBacks(games) : 0;
  const next = nextPlay(games);
  const band = projectionBand(input, left, b2b);
  const recentDelta =
    input.seasonPerGame != null && input.last7 != null ? input.last7 - input.seasonPerGame : null;
  const scored = recommendationScore({
    weekly,
    maxWeekly,
    games: left,
    maxGames,
    recentDelta,
    minutes: trend,
    risk: risk.risk,
    backToBack: b2b,
    daysUntilNext: next?.daysUntil ?? null,
  });
  const blip = isOneWeekBlip(input);
  const shortTerm = shortTermRead({
    minutesSeason: player.minutesSeason ?? null,
    minutesRecent: player.minutesRecent ?? null,
    perGame: projected.perGame,
    absences: absences.filter((absence) => absence.name !== player.name),
    defense,
  });
  return {
    ...player,
    perGame: projected.perGame,
    gamesRemaining: left,
    weekly,
    score: scored.score,
    upcoming: (games ?? [])
      .filter((game) => game.state !== "post")
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((game) => `${game.date} ${game.opponent}`),
    backToBack: b2b,
    minutesLabel: trend,
    availabilityLabel: risk.label,
    blip,
    weeklyLow: band.weeklyLow,
    weeklyHigh: band.weeklyHigh,
    completeness: band.completeness,
    uncertainty: band.reasons,
    shortTermNote: shortTerm.note,
    shortTermScore: shortTerm.score,
    explanation: [
      projected.note,
      left == null ? "Remaining games are unknown, so weekly points are not treated as zero." : `${left} game(s) still scheduled. Finished games are excluded.`,
      `Minutes trend: ${trend}. ${risk.label}`,
      blip ? "Last 7 days are cold, but the 30-day split is still near the season average, so this is not treated as a drop by itself." : null,
      scored.parts,
    ].filter(Boolean).join(" "),
  };
}

function sumWeekly(players: RankedPlayer[]): number | null {
  if (players.some((player) => player.weekly == null)) return null;
  return Math.round(players.reduce((sum, player) => sum + (player.weekly ?? 0), 0) * 10) / 10;
}

export function buildWeekReport(input: {
  roster: RecommendPlayer[];
  opponent: RecommendPlayer[];
  freeAgents: RecommendPlayer[];
  gamesByTeam: Map<string, TeamGame[] | null>;
  myScore: number | null;
  opponentScore: number | null;
  acquisitionType: string | null;
  acquisitionLimit: number | null;
  calculatedAt?: string;
  absences?: Map<string, { name: string; status: string }[]>;
  defense?: { allowed: Map<string, number>; average: number };
}): WeekReport {
  const gamesFor = (team: string) => input.gamesByTeam.get(team) ?? null;
  const absencesFor = (team: string) => input.absences?.get(team) ?? [];
  const defenseFor = (team: string) => {
    const opponent = nextPlay(gamesFor(team))?.opponent.match(/([A-Z]{2,4})$/)?.[1];
    if (!opponent || !input.defense) return null;
    const allowed = input.defense.allowed.get(opponent);
    if (allowed == null) return null;
    return { opponent, allowed, average: input.defense.average };
  };
  const preliminary = [...input.roster, ...input.freeAgents].map((player) => {
    const projected = projectPerGame(rates(player));
    return weeklyPoints(projected.perGame, remainingGames(gamesFor(player.nbaTeam))) ?? 0;
  });
  const maxWeekly = Math.max(1, ...preliminary);
  const maxGames = Math.max(1, ...[...input.gamesByTeam.values()].map((games) => remainingGames(games) ?? 0));
  const roster = input.roster
    .map((player) => rankPlayer(player, gamesFor(player.nbaTeam), maxWeekly, maxGames, absencesFor(player.nbaTeam), defenseFor(player.nbaTeam)))
    .sort((a, b) => (a.weekly ?? -1) - (b.weekly ?? -1));
  const opponent = input.opponent.map((player) => rankPlayer(player, gamesFor(player.nbaTeam), maxWeekly, maxGames, absencesFor(player.nbaTeam), defenseFor(player.nbaTeam)));
  const myRemaining = sumWeekly(roster);
  const opponentRemaining = sumWeekly(opponent);
  const myProjected = myRemaining == null || input.myScore == null ? null : Math.round((input.myScore + myRemaining) * 10) / 10;
  const opponentProjected =
    opponentRemaining == null || input.opponentScore == null ? null : Math.round((input.opponentScore + opponentRemaining) * 10) / 10;
  const margin = myProjected == null || opponentProjected == null ? null : Math.round((myProjected - opponentProjected) * 10) / 10;
  const stance = matchupStance(margin);
  const pickups = input.freeAgents
    .map((player) => {
      const ranked = rankPlayer(player, gamesFor(player.nbaTeam), maxWeekly, maxGames, absencesFor(player.nbaTeam), defenseFor(player.nbaTeam));
      const upside = (ranked.last7Average ?? 0) > (ranked.seasonAverage ?? 0);
      ranked.score = adjustForMatchup(ranked.score, stance, upside, availabilityRisk(ranked.availability ?? null).risk);
      return ranked;
    })
    .filter((player) => !String(player.availability).toUpperCase().includes("OUT"))
    .sort((a, b) => b.score - a.score)
    .slice(0, 60);

  const drops = roster.map((player) => {
    if (player.blip) player.score = Math.round(player.score * 0.85 * 10) / 10;
    return player;
  });

  const moves = legalMoves(pickups, drops, input.acquisitionLimit, stance);
  const myLow = sumField(roster, "weeklyLow");
  const myHigh = sumField(roster, "weeklyHigh");
  const oppLow = sumField(opponent, "weeklyLow");
  const oppHigh = sumField(opponent, "weeklyHigh");
  const conservativeMargin = marginFrom(input.myScore, input.opponentScore, myLow, oppHigh);
  const bestCaseMargin = marginFrom(input.myScore, input.opponentScore, myHigh, oppLow);
  const limit =
    input.acquisitionLimit == null
      ? "Acquisition limit was not in the league settings."
      : input.acquisitionLimit < 0
        ? "ESPN acquisition limit is unlimited."
        : `ESPN acquisition limit is ${input.acquisitionLimit}.`;
  return {
    calculatedAt: input.calculatedAt ?? new Date().toISOString(),
    stance,
    myScore: input.myScore,
    opponentScore: input.opponentScore,
    myRemaining,
    opponentRemaining,
    myProjected,
    opponentProjected,
    margin,
    conservativeMargin,
    bestCaseMargin,
    projectionConfidence: roster.some((player) => player.weekly == null) || opponent.some((player) => player.weekly == null) ? "low" : margin == null ? "low" : "medium",
    pickups,
    drops,
    moves,
    dailyStreams: dailyStreams(pickups, input.acquisitionLimit),
    freeAgentNote: input.freeAgents.length === 0 ? "No free agents were returned. Rankings are incomplete and no pickup is recommended." : `${input.freeAgents.length} available players were ranked. An empty page is not filled with demo players.`,
    acquisitionNote: `${limit} Type: ${input.acquisitionType ?? "unknown"}. Waiver status is not the same as percent owned. These moves are simulations only.`,
    weightsNote:
      "35% weekly production and 20% games remaining are combined inside projected remaining points so games are not counted twice. 15% recent form, 10% minutes, 10% availability, and 10% schedule quality are applied around that projection.",
  };
}

function legalMoves(pickups: RankedPlayer[], drops: RankedPlayer[], limit: number | null, stance: ReturnType<typeof matchupStance>): SwapMove[] {
  if (limit === 0) return [];
  const singles: SwapMove[] = [];
  for (const add of pickups.slice(0, 12)) {
    for (const drop of drops) {
      const move = pairMove("one", [add], [drop], stance);
      if (move) singles.push(move);
    }
  }
  singles.sort((a, b) => b.net - a.net);
  const doubles: SwapMove[] = [];
  if (limit == null || limit < 0 || limit >= 2) {
    const bestAdds = pickups.slice(0, 6);
    const bestDrops = [...drops].sort((a, b) => (a.weekly ?? 99) - (b.weekly ?? 99)).slice(0, 6);
    for (let i = 0; i < bestAdds.length; i += 1) {
      for (let j = i + 1; j < bestAdds.length; j += 1) {
        for (let d1 = 0; d1 < bestDrops.length; d1 += 1) {
          for (let d2 = d1 + 1; d2 < bestDrops.length; d2 += 1) {
            const move = pairMove("two", [bestAdds[i], bestAdds[j]], [bestDrops[d1], bestDrops[d2]], stance);
            if (move) doubles.push(move);
          }
        }
      }
    }
  }
  return [...singles, ...doubles].sort((a, b) => b.net - a.net).slice(0, 3);
}

function pairMove(kind: "one" | "two", adds: RankedPlayer[], dropped: RankedPlayer[], stance: ReturnType<typeof matchupStance>): SwapMove | null {
  if (new Set(adds.map((player) => player.id)).size !== adds.length) return null;
  if (new Set(dropped.map((player) => player.id)).size !== dropped.length) return null;
  if (adds.some((player) => player.weekly == null) || dropped.some((player) => player.weekly == null)) return null;
  if (adds.some((add) => String(add.availability).toUpperCase().includes("OUT"))) return null;
  if (dropped.some((drop) => protectsSeasonValue(drop, adds))) return null;
  if (!assignmentFits(adds, dropped)) return null;
  const net = Math.round((adds.reduce((sum, player) => sum + (player.weekly ?? 0), 0) - dropped.reduce((sum, player) => sum + (player.weekly ?? 0), 0)) * 10) / 10;
  if (net <= 0) return null;
  if (dropped.some((player) => player.blip) && net < 12) return null;
  const risk = Math.max(...adds.map((player) => availabilityRisk(player.availability ?? null).risk));
  if (stance === "protect" && risk > 0.35 && net < 20) return null;
  const low = rangeNet(adds, dropped, "weeklyLow", "weeklyHigh");
  const high = rangeNet(adds, dropped, "weeklyHigh", "weeklyLow");
  const detail = confidence(adds, dropped);
  if (detail.level === "high" && (adds.some((player) => player.uncertainty.length > 0) || dropped.some((player) => player.gamesRemaining == null))) {
    detail.level = "medium";
  }
  const reward = stance === "chase" ? ` Expected net ${net}, with a range of ${low ?? "—"} to ${high ?? "—"}. The upside is the reason to consider it while behind.` : stanceText(stance);
  return {
    kind,
    adds: adds.map((player) => ({ id: player.id, name: player.name, weekly: player.weekly ?? 0 })),
    drops: dropped.map((player) => ({ id: player.id, name: player.name, weekly: player.weekly ?? 0 })),
    net,
    score: Math.round((adds.reduce((sum, player) => sum + player.score, 0) / adds.length) * 10) / 10,
    confidence: detail.level,
    range: { low, high },
    dataCompleteness: detail.completeness,
    availabilityConfidence: risk > 0.35 ? "uncertain" : "listed available",
    scheduleConfidence: adds.some((player) => player.gamesRemaining == null) ? "missing" : "loaded",
    uncertainty: [...detail.reasons, ...adds.flatMap((player) => player.uncertainty)].slice(0, 6),
    explanation: `${kind === "two" ? "Two-move simulation." : "Single swap simulation."} Add ${adds.map((player) => player.name).join(" and ")} (${adds.map((player) => oneDecimal(player.weekly)).join(" + ")}) and drop ${dropped.map((player) => player.name).join(" and ")} (${dropped.map((player) => oneDecimal(player.weekly)).join(" + ")}). Net ${oneDecimal(net)}. Different players and roster spots. No ESPN transaction is sent.${reward}`,
  };
}

function protectsSeasonValue(drop: RankedPlayer, adds: RankedPlayer[]): boolean {
  const slot = (drop.lineupSlot ?? "").toUpperCase();
  if (slot.includes("IR")) return false;
  if (String(drop.availability).toUpperCase().includes("OUT")) return false;
  const dropSeason = drop.seasonAverage ?? drop.perGame ?? 0;
  return adds.every((add) => dropSeason > (add.seasonAverage ?? add.perGame ?? 0));
}

function assignmentFits(adds: RankedPlayer[], dropped: RankedPlayer[]): boolean {
  const ok = (add: RankedPlayer, drop: RankedPlayer) => slotAllows(drop.lineupSlot, add.eligiblePositions) !== false;
  if (adds.length === 1) return ok(adds[0], dropped[0]);
  return (ok(adds[0], dropped[0]) && ok(adds[1], dropped[1])) || (ok(adds[0], dropped[1]) && ok(adds[1], dropped[0]));
}

function rangeNet(adds: RankedPlayer[], dropped: RankedPlayer[], addField: "weeklyLow" | "weeklyHigh", dropField: "weeklyLow" | "weeklyHigh"): number | null {
  if (adds.some((player) => player[addField] == null) || dropped.some((player) => player[dropField] == null)) return null;
  return Math.round((adds.reduce((sum, player) => sum + (player[addField] ?? 0), 0) - dropped.reduce((sum, player) => sum + (player[dropField] ?? 0), 0)) * 10) / 10;
}

function confidence(adds: RankedPlayer[], dropped: RankedPlayer[]): { level: "low" | "medium" | "high"; completeness: number; reasons: string[] } {
  const players = [...adds, ...dropped];
  const completeness = Math.round((players.reduce((sum, player) => sum + player.completeness, 0) / players.length) * 10) / 10;
  const reasons = players.flatMap((player) => player.uncertainty);
  const missing = players.some((player) => player.seasonAverage == null || player.gamesRemaining == null || player.perGame == null || player.minutesSeason == null);
  if (missing || completeness < 0.6) return { level: "low", completeness, reasons };
  if (completeness < 0.9 || reasons.length > 0) return { level: "medium", completeness, reasons };
  return { level: "high", completeness, reasons };
}

function dailyStreams(pickups: RankedPlayer[], limit: number | null) {
  const dates = [...new Set(pickups.flatMap((player) => player.upcoming.map((game) => game.slice(0, 8))))].sort();
  return dates.map((date) => {
    const options = pickups.filter((player) => player.upcoming.some((game) => game.startsWith(date)) && player.perGame != null && player.gamesRemaining !== 0);
    options.sort((a, b) => (b.perGame ?? 0) - (a.perGame ?? 0));
    const best = options[0];
    return {
      date,
      playerId: best?.id ?? "",
      name: best?.name ?? "No eligible stream",
      perGame: best?.perGame ?? null,
      note: limit === 1 ? "Only one acquisition can be used. Extra daily names are alternatives, not a stack." : "One player for this date. Games on the same day do not stack on one roster spot.",
    };
  });
}

function sumField(players: RankedPlayer[], field: "weeklyLow" | "weeklyHigh"): number | null {
  if (players.some((player) => player[field] == null)) return null;
  return Math.round(players.reduce((sum, player) => sum + (player[field] ?? 0), 0) * 10) / 10;
}

function marginFrom(myScore: number | null, opponentScore: number | null, mine: number | null, opponent: number | null): number | null {
  if (myScore == null || opponentScore == null || mine == null || opponent == null) return null;
  return Math.round((myScore + mine - (opponentScore + opponent)) * 10) / 10;
}

function stanceText(stance: ReturnType<typeof matchupStance>) {
  if (stance === "chase") return "The projected margin is behind, so higher recent production is favored.";
  if (stance === "protect") return "The projected margin is ahead, so uncertain availability is penalized.";
  if (stance === "neutral") return "The projected margin is close, so expected remaining points decide the order.";
  return "A full margin could not be projected.";
}
