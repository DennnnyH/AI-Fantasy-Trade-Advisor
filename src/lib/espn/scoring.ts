import { BASKETBALL_STAT_NAMES } from "./slots";

export type ScoringItem = {
  statId: number;
  points: number;
  isReverseItem: boolean;
  pointsOverrides: Record<string, number>;
};

export type ScoringLine = {
  statId: number;
  name: string;
  points: number;
};

export function scoreStats(stats: Record<string, number | string | null>, items: ScoringItem[]): number {
  let total = 0;
  for (const item of items) {
    const raw = Number(stats[String(item.statId)] ?? 0);
    total += raw * item.points;
    const thresholds = Object.keys(item.pointsOverrides)
      .map(Number)
      .filter((value) => Number.isFinite(value))
      .sort((a, b) => a - b);
    for (const threshold of thresholds) {
      if (raw >= threshold) {
        total += Number(item.pointsOverrides[String(threshold)] ?? 0);
      }
    }
  }
  return Math.round(total * 1000) / 1000;
}

export function scoringLines(items: ScoringItem[]): ScoringLine[] {
  return items.map((item) => ({
    statId: item.statId,
    name: BASKETBALL_STAT_NAMES[item.statId] ?? `Stat ${item.statId}`,
    points: item.points,
  }));
}
