export type RateInput = {
  seasonPerGame: number | null;
  last7: number | null;
  last15: number | null;
  last30: number | null;
  minutesSeason: number | null;
  minutesRecent: number | null;
  availability: string | null;
};

export type TeamGame = {
  date: string;
  state: "pre" | "in" | "post" | "unknown";
  opponent: string;
};

export const SCORE_WEIGHTS = {
  production: 0.35,
  gamesAlreadyInsideProduction: 0.2,
  recentForm: 0.15,
  minutes: 0.1,
  availability: 0.1,
  scheduleQuality: 0.1,
};

export function projectPerGame(input: RateInput): { perGame: number | null; note: string } {
  const recent = [input.last7, input.last15, input.last30].filter((value): value is number => value != null);
  if (input.seasonPerGame == null && recent.length === 0) {
    return { perGame: null, note: "No fantasy average is available, so this player is not projected." };
  }
  if (input.seasonPerGame == null) {
    const mean = recent.reduce((sum, value) => sum + value, 0) / recent.length;
    return { perGame: round(mean), note: "Projection uses recent ESPN splits only. Season average is missing." };
  }
  if (recent.length === 0) {
    return {
      perGame: round(input.seasonPerGame),
      note: "Projection uses the season average. Recent splits are missing, so a hot or cold week is not assumed.",
    };
  }
  const recentMean = recent.reduce((sum, value) => sum + value, 0) / recent.length;
  const perGame = input.seasonPerGame * 0.55 + recentMean * 0.45;
  return {
    perGame: round(perGame),
    note: `Regressed per game: 55% season ${round(input.seasonPerGame)} and 45% recent ${round(recentMean)}.`,
  };
}

export function remainingGames(games: TeamGame[] | null): number | null {
  if (!games) return null;
  return games.filter((game) => game.state === "pre" || game.state === "in").length;
}

export function weeklyPoints(perGame: number | null, games: number | null): number | null {
  if (perGame == null || games == null) return null;
  return round(perGame * games);
}

export function projectionBand(input: RateInput, games: number | null, backToBack: number): {
  low: number | null;
  high: number | null;
  weeklyLow: number | null;
  weeklyHigh: number | null;
  completeness: number;
  reasons: string[];
} {
  const projected = projectPerGame(input);
  const reasons: string[] = [];
  const recent = [input.last7, input.last15, input.last30].filter((value): value is number => value != null);
  let width = 0.12;
  let checks = 0;
  if (input.seasonPerGame != null) checks += 1;
  else {
    width = 0.28;
    reasons.push("Season average is missing.");
  }
  if (recent.length >= 2) checks += 1;
  else {
    width = Math.max(width, 0.25);
    reasons.push("Fewer than two recent splits are present, so a short sample is not trusted.");
  }
  if (input.last7 != null && input.seasonPerGame != null && input.seasonPerGame > 0) {
    const ratio = input.last7 / input.seasonPerGame;
    if (ratio > 1.35 || ratio < 0.7) {
      width = Math.max(width, 0.22);
      reasons.push("Last 7 days disagree with the season average.");
    }
  }
  if (input.minutesSeason != null && input.minutesRecent != null) checks += 1;
  else reasons.push("Minutes trend is missing, so a role change is not assumed.");
  if (games != null) checks += 1;
  else reasons.push("Schedule is missing, so remaining games are not zero.");
  const risk = availabilityRisk(input.availability);
  if (risk.risk <= 0.15) checks += 1;
  else reasons.push(risk.label);
  if (backToBack > 0) {
    width += 0.04 * backToBack;
    reasons.push("A back-to-back widens the range. It does not add extra expected points.");
  }
  if (recent.length === 0 && projected.perGame != null) {
    const trend = minutesTrend(input);
    if (trend === "down") reasons.push("Recent fantasy splits are missing, so the lower end reflects fewer minutes.");
    if (trend === "up") reasons.push("Recent fantasy splits are missing, so the upper end reflects more minutes.");
  }
  if (projected.perGame == null || games == null) {
    return { low: null, high: null, weeklyLow: null, weeklyHigh: null, completeness: round(checks / 5), reasons };
  }
  const lowRate = projected.perGame * (1 - width);
  const highRate = projected.perGame * (1 + width);
  return {
    low: round(lowRate),
    high: round(highRate),
    weeklyLow: round(lowRate * games),
    weeklyHigh: round(highRate * games),
    completeness: round(checks / 5),
    reasons,
  };
}

export function backToBacks(games: TeamGame[]): number {
  const dates = games
    .filter((game) => game.state !== "post")
    .map((game) => game.date)
    .sort();
  let count = 0;
  for (let index = 1; index < dates.length; index += 1) {
    if (dayDiff(dates[index - 1], dates[index]) === 1) count += 1;
  }
  return count;
}

export function isOneWeekBlip(input: RateInput): boolean {
  if (input.seasonPerGame == null || input.last7 == null || input.last30 == null) return false;
  return input.last7 < input.seasonPerGame * 0.75 && input.last30 >= input.seasonPerGame * 0.85;
}

export function shortTermRead(input: {
  minutesSeason: number | null;
  minutesRecent: number | null;
  perGame: number | null;
  absences: { name: string; status: string }[];
  defense?: { opponent: string; allowed: number; average: number } | null;
}): { score: number; note: string } {
  const outs = input.absences.filter((player) => player.status === "Out" || player.status === "Suspension");
  const season = input.minutesSeason;
  const recent = input.minutesRecent;
  const delta = season != null && recent != null ? recent - season : null;
  let score = input.perGame ?? 0;
  const parts: string[] = [];
  if (season != null && recent != null && delta != null) {
    score += Math.max(-8, Math.min(12, delta));
    if (delta >= 4) {
      parts.push(`Minutes ${oneDecimal(recent)} lately, up from ${oneDecimal(season)}`);
    } else if (delta <= -4) {
      parts.push(`Minutes ${oneDecimal(recent)} lately, down from ${oneDecimal(season)}`);
    } else {
      parts.push(`Minutes ${oneDecimal(recent)} lately, close to the season ${oneDecimal(season)}`);
    }
    if (recent >= 28 && delta >= 4) {
      score += 6;
      parts.push("That is starter-level run lately, not a listed starting lineup");
    }
  } else {
    parts.push("Recent minutes were not on the ESPN splits");
  }
  if (outs.length > 0 && (delta ?? 0) >= 3) score += 8;
  else if (outs.length > 0) score += 3;
  if (outs.length > 0) {
    parts.push(`Teammates out: ${outs.slice(0, 3).map((player) => player.name).join(", ")}`);
  } else {
    parts.push("No teammate is listed out");
  }
  if (input.defense && input.defense.average > 0) {
    const gap = input.defense.allowed - input.defense.average;
    score += Math.max(-4, Math.min(4, gap / 2));
    const tone = gap >= 3 ? "a soft defense" : gap <= -3 ? "a tough defense" : "an average defense";
    parts.push(
      `Next opponent ${input.defense.opponent} allows ${oneDecimal(input.defense.allowed)} points per game, ${tone} versus the league average ${oneDecimal(input.defense.average)}. This is team points allowed, not a position-specific matchup`,
    );
  }
  return { score: Math.round(score * 10) / 10, note: `${parts.join(". ")}.` };
}

function oneDecimal(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function minutesTrend(input: RateInput): "up" | "down" | "steady" | "unknown" {
  if (input.minutesSeason == null || input.minutesRecent == null) return "unknown";
  const delta = input.minutesRecent - input.minutesSeason;
  if (delta >= 3) return "up";
  if (delta <= -3) return "down";
  return "steady";
}

export function availabilityRisk(availability: string | null): { risk: number; label: string } {
  const text = (availability ?? "").toUpperCase();
  if (!text || text === "UNKNOWN") return { risk: 0.45, label: "Availability was not verified." };
  if (text.includes("OUT") || text.includes("SUSPENSION")) return { risk: 0.95, label: "ESPN lists this player as out." };
  if (text.includes("DOUBTFUL")) return { risk: 0.7, label: "ESPN lists this player as doubtful." };
  if (text.includes("QUESTIONABLE") || text.includes("DAY")) return { risk: 0.4, label: "ESPN lists a questionable tag." };
  if (text.includes("WAIVER")) return { risk: 0.15, label: "On waivers. Ownership percentage is not availability." };
  if (text.includes("FREEAGENT") || text.includes("ACTIVE")) return { risk: 0.05, label: "Listed available." };
  return { risk: 0.3, label: availability ?? "Status present." };
}

export function recommendationScore(input: {
  weekly: number | null;
  maxWeekly: number;
  games: number | null;
  maxGames: number;
  recentDelta: number | null;
  minutes: ReturnType<typeof minutesTrend>;
  risk: number;
  backToBack: number;
  daysUntilNext?: number | null;
}): { score: number; parts: string } {
  if (input.weekly == null) {
    return { score: 0, parts: "No score. Remaining production could not be projected." };
  }
  const production = input.maxWeekly > 0 ? input.weekly / input.maxWeekly : 0;
  const form = input.recentDelta == null ? 0.5 : clamp(0.5 + input.recentDelta / 40, 0, 1);
  const minutes = input.minutes === "up" ? 0.8 : input.minutes === "down" ? 0.3 : input.minutes === "steady" ? 0.55 : 0.5;
  const availability = 1 - input.risk;
  const days = input.daysUntilNext;
  const timing = days == null ? 0.2 : days <= 0 ? 1 : days === 1 ? 0.85 : days === 2 ? 0.7 : 0.5;
  const schedule = input.backToBack > 0 ? timing * 0.85 : timing;
  const score = round(
    100 *
      (SCORE_WEIGHTS.production * production +
        SCORE_WEIGHTS.gamesAlreadyInsideProduction * production +
        SCORE_WEIGHTS.recentForm * form +
        SCORE_WEIGHTS.minutes * minutes +
        SCORE_WEIGHTS.availability * availability +
        SCORE_WEIGHTS.scheduleQuality * schedule),
  );
  return {
    score,
    parts: `Production already includes games remaining, so the 35% and 20% factors both use projected weekly points (${input.weekly}). Recent form, minutes, availability, next game, and back-to-backs are separate.`,
  };
}

export function matchupStance(margin: number | null): "chase" | "protect" | "neutral" | "unknown" {
  if (margin == null) return "unknown";
  if (margin <= -25) return "chase";
  if (margin >= 25) return "protect";
  return "neutral";
}

export function adjustForMatchup(score: number, stance: ReturnType<typeof matchupStance>, upside: boolean, risk: number): number {
  if (stance === "chase" && upside) return round(score * 1.08);
  if (stance === "protect" && risk > 0.35) return round(score * 0.85);
  if (stance === "neutral") return score;
  return score;
}

export function slotAllows(slot: string | undefined, eligible: string | undefined): boolean | null {
  if (!slot || slot === "BE" || slot === "UT") return true;
  if (!eligible) return null;
  const tokens = new Set(eligible.toUpperCase().split(/[^A-Z]+/).filter(Boolean));
  const need = slot.toUpperCase();
  if (tokens.has(need) || tokens.has("UT")) return true;
  if (need === "PG" && (tokens.has("PG") || tokens.has("G"))) return true;
  if (need === "SG" && (tokens.has("SG") || tokens.has("G"))) return true;
  if (need === "G" && (tokens.has("G") || tokens.has("PG") || tokens.has("SG"))) return true;
  if (need === "SF" && (tokens.has("SF") || tokens.has("F"))) return true;
  if (need === "PF" && (tokens.has("PF") || tokens.has("F"))) return true;
  if (need === "F" && (tokens.has("F") || tokens.has("SF") || tokens.has("PF"))) return true;
  if (need === "C" && tokens.has("C")) return true;
  return false;
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function nextPlay(games: TeamGame[] | null, now = new Date()): { date: string; opponent: string; daysUntil: number } | null {
  const upcoming = (games ?? []).filter((game) => game.state !== "post").sort((a, b) => a.date.localeCompare(b.date));
  const game = upcoming[0];
  if (!game) return null;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(now)
    .replaceAll("-", "");
  return { date: game.date, opponent: game.opponent, daysUntil: dayDiff(today, game.date) };
}

export function formatGameDay(yyyymmdd: string): string {
  const date = new Date(`${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

function dayDiff(left: string, right: string) {
  const a = Date.parse(`${left.slice(0, 4)}-${left.slice(4, 6)}-${left.slice(6, 8)}T00:00:00Z`);
  const b = Date.parse(`${right.slice(0, 4)}-${right.slice(4, 6)}-${right.slice(6, 8)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}
