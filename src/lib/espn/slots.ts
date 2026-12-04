const SLOT_NAMES: Record<number, string> = {
  0: "PG",
  1: "SG",
  2: "SF",
  3: "PF",
  4: "C",
  5: "G",
  6: "F",
  7: "UTIL",
  8: "UTIL",
  9: "UTIL",
  10: "UTIL",
  11: "Bench",
  12: "IR",
  13: "IR+",
};

const PRO_TEAMS: Record<number, string> = {
  1: "ATL",
  2: "BOS",
  3: "NOP",
  4: "CHI",
  5: "CLE",
  6: "DAL",
  7: "DEN",
  8: "DET",
  9: "GSW",
  10: "HOU",
  11: "IND",
  12: "LAC",
  13: "LAL",
  14: "MIA",
  15: "MIL",
  16: "MIN",
  17: "BKN",
  18: "NYK",
  19: "ORL",
  20: "PHI",
  21: "PHX",
  22: "POR",
  23: "SAC",
  24: "SAS",
  25: "OKC",
  26: "UTA",
  27: "WAS",
  28: "TOR",
  29: "MEM",
  30: "CHA",
};

export function slotName(slotId: number): string {
  return SLOT_NAMES[slotId] ?? `Slot ${slotId}`;
}

export function proTeamAbbrev(proTeamId: number | null | undefined): string {
  if (proTeamId == null) return "—";
  return PRO_TEAMS[proTeamId] ?? `Team ${proTeamId}`;
}

export const BASKETBALL_STAT_NAMES: Record<number, string> = {
  0: "Points",
  1: "Blocks",
  2: "Steals",
  3: "Assists",
  4: "Offensive rebounds",
  5: "Defensive rebounds",
  6: "Rebounds",
  11: "Turnovers",
  13: "Field goals made",
  14: "Field goals attempted",
  15: "Free throws made",
  16: "Free throws attempted",
  17: "Three-pointers made",
  37: "Double-doubles",
  38: "Triple-doubles",
  39: "Quadruple-doubles",
};
