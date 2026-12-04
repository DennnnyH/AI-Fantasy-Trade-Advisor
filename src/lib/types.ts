export type GameStatus =
  | "playing"
  | "upcoming"
  | "finished"
  | "off"
  | "injured"
  | "unknown";

export type RosterPlayer = {
  id: string;
  name: string;
  nbaTeam: string;
  position: string;
  lineupSlot?: string;
  eligiblePositions?: string;
  opponent: string | null;
  status: GameStatus;
  fantasyPoints: number | null;
  seasonFantasyPoints?: number | null;
  fieldGoals?: string | null;
  threes?: string | null;
  freeThrows?: string | null;
  statusDetail?: string;
  unmatched?: boolean;
  boxFreshness?: "live" | "final" | "scheduled" | "missing" | "cached";
  minutes: number | null;
  points: number | null;
  rebounds: number | null;
  assists: number | null;
  steals: number | null;
  blocks: number | null;
  turnovers: number | null;
  estimatedRemainingPoints: number | null;
  gamesRemaining: number | null;
  seasonAverage: number | null;
  last7Average: number | null;
  last14Average: number | null;
  last30Average?: number | null;
  minutesSeason?: number | null;
  minutesRecent?: number | null;
  availability?: string;
};

export type DailyScore = {
  day: string;
  mine: number;
  opponent: number;
};

export type FreeAgent = {
  id: string;
  name: string;
  nbaTeam: string;
  position: string;
  eligiblePositions?: string;
  availability?: string;
  ownershipPercent?: number | null;
  seasonAverage: number | null;
  recentAverage: number | null;
  last14Average?: number | null;
  last30Average?: number | null;
  minutesSeason?: number | null;
  minutesRecent?: number | null;
  gamesRemaining: number | null;
  estimatedWeekPoints: number | null;
  note: string;
};

export type ScoringLine = {
  statId: number;
  name: string;
  points: number;
};

export type RosterSlot = {
  slotId: number;
  name: string;
  count: number;
};

export type DemoRecommendation = {
  id: string;
  action: "hold" | "consider_drop";
  playerName: string;
  explanation: string;
  confidence: "low" | "medium";
  estimatedRemainingPoints: number;
};

export type DashboardPayload = {
  simulated: boolean;
  readOnly: true;
  rosterChanged: false;
  mode: "demo" | "espn";
  phase: number;
  notice: string;
  refreshedAt: string;
  refreshIntervalMs: number;
  stale: boolean;
  leagueName: string | null;
  seasonId: number | null;
  teamName: string;
  opponentName: string;
  actualScore: { mine: number; opponent: number } | null;
  estimatedFinal: { mine: number; opponent: number } | null;
  projectionNote: string;
  activePlayers: number | null;
  gamesRemaining: number | null;
  players: RosterPlayer[];
  opponentPlayers: RosterPlayer[];
  dailyScores: DailyScore[];
  freeAgents: FreeAgent[];
  recommendations: DemoRecommendation[];
  scoringLines: ScoringLine[];
  rosterSlots: RosterSlot[];
  scoringType: string | null;
  acquisitionType: string | null;
  acquisitionLimit: number | null;
  scoringPeriodId: number | null;
  playedPeriods: number[];
  teamSelection: { id: number; name: string }[] | null;
  espnError: string | null;
  openaiConfigured: boolean;
  nba: {
    provider: string;
    upstreamUpdatedAt: string | null;
    freshness: "live" | "cached" | "unavailable";
    error: string | null;
  };
  liveFantasyPoints: number | null;
  completedFantasyPoints: number | null;
  playingNow: number | null;
  upcomingToday: number | null;
  finishedToday: number | null;
  topLivePlayer: string | null;
};

export const GAME_STATUS_LABEL: Record<GameStatus, string> = {
  playing: "Playing now",
  upcoming: "Game upcoming",
  finished: "Game finished",
  off: "Not playing today",
  injured: "Injured or unavailable",
  unknown: "Unknown status",
};
