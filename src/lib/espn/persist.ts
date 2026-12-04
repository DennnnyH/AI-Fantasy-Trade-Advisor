import { prisma } from "../db";
import type { ParsedLeague } from "./parse";

export async function persistLeague(league: ParsedLeague): Promise<void> {
  const leagueId = String(league.leagueId);
  await prisma.league.upsert({
    where: { id: leagueId },
    update: {
      name: league.name,
      season: league.seasonId,
      scoring: JSON.stringify({
        scoringType: league.scoringType,
        items: league.scoringItems,
        slots: league.rosterSlots,
      }),
    },
    create: {
      id: leagueId,
      name: league.name,
      season: league.seasonId,
      scoring: JSON.stringify({
        scoringType: league.scoringType,
        items: league.scoringItems,
        slots: league.rosterSlots,
      }),
    },
  });

  for (const team of league.teams) {
    const teamId = `${leagueId}:${team.id}`;
    await prisma.team.upsert({
      where: { id: teamId },
      update: { name: team.name, isMine: league.myTeamIds.includes(team.id) },
      create: {
        id: teamId,
        leagueId,
        name: team.name,
        isMine: league.myTeamIds.includes(team.id),
      },
    });
    const playerIds = team.players.map((player) => player.id);
    await prisma.roster.deleteMany({
      where: { teamId, playerId: { notIn: playerIds } },
    });
    for (const player of team.players) {
      await prisma.player.upsert({
        where: { id: player.id },
        update: {
          name: player.name,
          nbaTeam: player.nbaTeam,
          positions: player.eligiblePositions || player.position,
          espnPlayerId: player.id,
        },
        create: {
          id: player.id,
          name: player.name,
          nbaTeam: player.nbaTeam,
          positions: player.eligiblePositions || player.position,
          espnPlayerId: player.id,
        },
      });
      await prisma.roster.upsert({
        where: { teamId_playerId: { teamId, playerId: player.id } },
        update: { slot: player.lineupSlot },
        create: { teamId, playerId: player.id, slot: player.lineupSlot },
      });
    }
  }

  if (league.matchup) {
    const homeId = `${leagueId}:${league.matchup.mine.teamId}`;
    const awayId = `${leagueId}:${league.matchup.opponent.teamId}`;
    const matchupId = `${leagueId}:${league.matchup.periodId}:${league.matchup.mine.teamId}:${league.matchup.opponent.teamId}`;
    await prisma.matchup.upsert({
      where: { id: matchupId },
      update: {
        homeScore: league.matchup.mine.totalPoints,
        awayScore: league.matchup.opponent.totalPoints,
      },
      create: {
        id: matchupId,
        leagueId,
        week: league.matchup.periodId,
        homeTeamId: homeId,
        awayTeamId: awayId,
        homeScore: league.matchup.mine.totalPoints,
        awayScore: league.matchup.opponent.totalPoints,
      },
    });
  }

  await prisma.dataRefreshLog.create({
    data: {
      source: "espn",
      success: true,
      message: `League ${league.name}, season ${league.seasonId}`,
    },
  });
}
