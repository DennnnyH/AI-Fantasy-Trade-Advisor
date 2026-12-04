"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ChatCard, ChatTurn } from "@/lib/ai/assistant";
import { oneDecimal } from "@/lib/utils";
import Link from "next/link";
import { useState } from "react";

const PROMPTS = [
  "Who should I pick up today?",
  "Who is my best streaming option?",
  "Who should I consider dropping?",
  "How can I maximize my chances of winning this week?",
  "Analyze my current matchup.",
  "Compare my best available free agents.",
  "Should I protect my lead or take more risks?",
  "Why is this player recommended?",
  "What are my biggest roster weaknesses?",
];

export function ChatView() {
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [cards, setCards] = useState<ChatCard[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(message: string) {
    const text = message.trim();
    if (!text || pending) return;
    setPending(true);
    setError(null);
    const next = [...history, { role: "user" as const, text }];
    setHistory(next);
    setDraft("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const body = (await response.json()) as { text?: string; cards?: ChatCard[]; error?: string };
      if (!response.ok || !body.text) throw new Error(body.error ?? "The assistant could not answer.");
      setHistory([...next, { role: "assistant", text: body.text }]);
      setCards(body.cards ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The assistant could not answer.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-semibold">CourtVision AI</h2>
        <p className="text-sm text-muted-foreground">A read-only analyst for this ESPN league. Suggestions stay on this screen. Roster moves happen on ESPN.</p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {PROMPTS.map((prompt) => (
          <button key={prompt} type="button" onClick={() => void send(prompt)} className="shrink-0 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            {prompt}
          </button>
        ))}
      </div>
      <div className="min-h-80 space-y-3 rounded-xl border border-border p-4">
        {history.length === 0 ? <p className="text-sm text-muted-foreground">Ask about a pickup, a drop, or this week&apos;s matchup.</p> : null}
        {history.map((turn, index) => (
          <p key={`${turn.role}-${index}`} className={turn.role === "user" ? "text-sm" : "text-sm text-muted-foreground"}>
            <span className="font-medium text-foreground">{turn.role === "user" ? "You" : "CourtVision"}: </span>
            {turn.text}
          </p>
        ))}
        {pending ? <p className="text-sm">Looking up the current roster and projections…</p> : null}
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {cards.map((card) => (
          <Card key={card.name}>
            <CardHeader><CardTitle>{card.name} · {card.nbaTeam}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>{card.positions}. Upcoming {card.upcoming}. Projected week {oneDecimal(card.weekly)}. Net weekly value {oneDecimal(card.net)}. Confidence {card.confidence}.</p>
              <p>{card.explanation}</p>
              <Link href={card.href} className="underline">Open recommendations</Link>
            </CardContent>
          </Card>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void send(draft); }}>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about your week" className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <button type="submit" disabled={pending} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">Send</button>
        <button type="button" onClick={() => { setHistory([]); setCards([]); }} className="rounded-lg border border-border px-3 py-2 text-sm">Clear</button>
      </form>
    </div>
  );
}