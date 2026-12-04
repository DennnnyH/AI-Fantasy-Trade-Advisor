import { replyWithOptionalOpenAI, type ChatTurn } from "@/lib/ai/assistant";
import { loadWeekReport } from "@/lib/recommend/load";
import { connection, NextResponse } from "next/server";
import { z } from "zod";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(4000) })).max(12).default([]),
});

export async function POST(request: Request) {
  await connection();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, rosterChanged: false, error: "Send a short text question." }, { status: 400 });
  }
  const { dashboard, report } = await loadWeekReport();
  const key = process.env.OPENAI_API_KEY?.trim();
  const reply = await replyWithOptionalOpenAI(parsed.data.message, parsed.data.history as ChatTurn[], {
    mode: dashboard.mode,
    stale: dashboard.stale,
    refreshedAt: dashboard.refreshedAt,
    espnError: dashboard.espnError,
    leagueName: dashboard.leagueName,
    teamName: dashboard.teamName,
    opponentName: dashboard.opponentName,
    report,
  }, key ? (rules) => completeOpenAI(key, rules) : undefined);
  return NextResponse.json({ ok: true, ...reply, notice: "Read-only. No ESPN roster change was attempted." });
}

async function completeOpenAI(key: string, rules: string): Promise<string | null> {
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        messages: [
          { role: "system", content: "Rephrase the analyst note. Do not add players, numbers, or actions. Do not claim a win. Do not say a roster change was made." },
          { role: "user", content: rules },
        ],
      }),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return body.choices?.[0]?.message?.content ?? null;
  } catch {
    return null;
  }
}