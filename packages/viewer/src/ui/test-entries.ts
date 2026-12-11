// Made-up log entries for the ui tests. Test-only.

import type { WorldEvent } from "@kimi-mando/shared";
import type { LogEntry, Words } from "../data/feed";

/** A turn of Mando's at `at`. */
export function mandoTurn(at: number, thought: string, speech = "", words: Words | null = null, change: { outcome?: "started" | "rejected"; reason?: string | null; action?: string } = {}): LogEntry {
  return {
    kind: "mind",
    mind: {
      at,
      who: "mando",
      response: { thought, speech, action: (change.action ?? "scrollPhone") as never },
      outcome: change.outcome ?? "started",
      reason: change.reason ?? null,
      words,
    },
  };
}

/** A turn of Kimi's at `at`. */
export function kimiTurn(at: number, thought: string, speech = "", words: Words | null = null): LogEntry {
  return {
    kind: "mind",
    mind: { at, who: "kimi", response: { thought, speech, action: "talkToMando" }, outcome: "started", reason: null, words },
  };
}

export const event = (value: WorldEvent): LogEntry => ({ kind: "event", event: value });

export const reflection = (who: "mando" | "kimi", at: number, week: number, text: string): LogEntry => ({
  kind: "reflection",
  reflection: { who, at, week, text },
});
