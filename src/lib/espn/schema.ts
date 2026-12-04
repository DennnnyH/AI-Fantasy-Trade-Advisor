import { z } from "zod";

const numberRecord = z.record(z.string(), z.number());
const statMap = z.record(z.string(), z.union([z.number(), z.string(), z.null()]));

export const scoringItemSchema = z.object({
  statId: z.number(),
  points: z.number(),
  isReverseItem: z.boolean().optional(),
  pointsOverrides: z.record(z.string(), z.number()).optional(),
});

export const rosterEntrySchema = z.object({
  playerId: z.number(),
  lineupSlotId: z.number(),
  injuryStatus: z.string().optional(),
  playerPoolEntry: z.object({
    player: z.object({
      id: z.number(),
      fullName: z.string(),
      proTeamId: z.number().optional(),
      defaultPositionId: z.number().optional(),
      eligibleSlots: z.array(z.number()).optional(),
      injuryStatus: z.string().optional(),
      ownership: z
        .object({
          percentOwned: z.number().optional(),
        })
        .optional(),
      stats: z
        .array(
          z.object({
            seasonId: z.number().optional(),
            scoringPeriodId: z.number().optional(),
            statSourceId: z.number().optional(),
            statSplitTypeId: z.number().optional(),
            appliedTotal: z.number().optional(),
            appliedAverage: z.number().optional(),
            stats: statMap.optional(),
          }),
        )
        .optional(),
    }),
  }),
});

export const teamSchema = z.object({
  id: z.number(),
  abbrev: z.string().optional(),
  location: z.string().optional(),
  nickname: z.string().optional(),
  name: z.string().optional(),
  owners: z.array(z.string()).optional(),
  primaryOwner: z.string().optional(),
  roster: z
    .object({
      entries: z.array(rosterEntrySchema).optional(),
    })
    .optional(),
});

export const matchupSideSchema = z.object({
  teamId: z.number(),
  totalPoints: z.number().optional(),
  pointsByScoringPeriod: numberRecord.optional(),
});

export const matchupSchema = z.object({
  id: z.number().optional(),
  matchupPeriodId: z.number(),
  home: matchupSideSchema,
  away: matchupSideSchema,
});

export const leagueResponseSchema = z.object({
  id: z.number(),
  seasonId: z.number(),
  scoringPeriodId: z.number(),
  settings: z.object({
    name: z.string(),
    scoringSettings: z.object({
      scoringType: z.string().optional(),
      scoringItems: z.array(scoringItemSchema).min(1),
    }),
    rosterSettings: z.object({
      lineupSlotCounts: numberRecord,
    }),
    acquisitionSettings: z
      .object({
        acquisitionLimit: z.number().optional(),
        acquisitionType: z.string().optional(),
        waiverHours: z.number().optional(),
      })
      .optional(),
  }),
  status: z.object({
    currentMatchupPeriod: z.number(),
  }),
  teams: z.array(teamSchema).min(1),
  schedule: z.array(matchupSchema),
});

export const freeAgentPlayerSchema = z.object({
  id: z.number(),
  player: z.object({
    id: z.number(),
    fullName: z.string(),
    proTeamId: z.number().optional(),
    defaultPositionId: z.number().optional(),
    eligibleSlots: z.array(z.number()).optional(),
    injuryStatus: z.string().optional(),
    ownership: z
      .object({
        percentOwned: z.number().optional(),
      })
      .optional(),
    stats: rosterEntrySchema.shape.playerPoolEntry.shape.player.shape.stats,
  }),
  status: z.string().optional(),
});

export const freeAgentResponseSchema = z.object({
  players: z.array(freeAgentPlayerSchema),
});

export type LeagueResponse = z.infer<typeof leagueResponseSchema>;
export type FreeAgentResponse = z.infer<typeof freeAgentResponseSchema>;
