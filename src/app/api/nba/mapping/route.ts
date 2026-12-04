import { prisma } from "@/lib/db";
import { connection, NextResponse } from "next/server";

export async function POST(request: Request) {
  await connection();
  const body = (await request.json()) as { espnPlayerId?: string; nbaPlayerId?: string };
  const espnPlayerId = body.espnPlayerId?.trim() ?? "";
  const nbaPlayerId = body.nbaPlayerId?.trim() ?? "";
  if (!/^\d+$/.test(espnPlayerId) || !/^\d+$/.test(nbaPlayerId)) {
    return NextResponse.json({ ok: false, error: "Player ids must be numeric." }, { status: 400 });
  }
  const player = await prisma.player.findUnique({ where: { id: espnPlayerId } });
  if (!player) {
    return NextResponse.json({ ok: false, error: "That ESPN player is not on the saved roster." }, { status: 404 });
  }
  await prisma.player.update({
    where: { id: espnPlayerId },
    data: { nbaPlayerId },
  });
  return NextResponse.json({ ok: true, espnPlayerId, nbaPlayerId });
}
