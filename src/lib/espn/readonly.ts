export const ROSTER_UNCHANGED_NOTICE =
  "No roster changes have been made. CourtVision only simulates recommendations. Add, drop, and waiver claims stay on ESPN and require your approval.";

const READS_HOST = "lm-api-reads.fantasy.espn.com";

export function assertEspnReadOnly(url: string, method: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("ESPN requests must use an absolute read URL.");
  }
  if (method.toUpperCase() !== "GET") {
    throw new Error("ESPN writes are disabled. CourtVision cannot add, drop, or submit a waiver claim.");
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== READS_HOST) {
    throw new Error("ESPN requests are limited to the read-only fantasy host.");
  }
}
