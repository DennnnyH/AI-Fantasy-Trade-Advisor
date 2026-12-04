export function estimateMoveDifference(
  keepEstimated: number,
  addEstimated: number,
): { difference: number; label: string } {
  const difference = Math.round((addEstimated - keepEstimated) * 10) / 10;
  const direction = difference > 0 ? "higher" : difference < 0 ? "lower" : "unchanged";
  return {
    difference,
    label: `Estimate only. Adding the selected player is ${Math.abs(difference)} fantasy points ${direction} than keeping the current player for the rest of this sample week.`,
  };
}