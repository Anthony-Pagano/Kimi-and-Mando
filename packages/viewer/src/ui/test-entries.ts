// Made-up log entries for the ui tests. Test-only.

import type { KimiActionName, WorldEvent } from "@kimi-mando/shared";
import type { LogEntry, Words } from "../data/feed";

/** A turn of Mando's at `at`. */
export function mandoTurn(at: number, thought: string, speech = "", words: Words | null = null, change: { outcome?: "started" | "rejected"; reason?: string | null; action?: string; topic?: string } = {}): LogEntry {
  return {
    kind: "mind",
    mind: {
      at,
      who: "mando",
      response: { thought, speech, action: (change.action ?? "scrollPhone") as never, ...(change.topic === undefined ? {} : { topic: change.topic }) },
      trigger: "heartbeat",
      outcome: change.outcome ?? "started",
      reason: change.reason ?? null,
      words,
    },
  };
}

/** A turn of Kimi's at `at`. */
export function kimiTurn(at: number, thought: string, speech = "", words: Words | null = null, change: { outcome?: "started" | "rejected"; reason?: string | null; action?: KimiActionName } = {}): LogEntry {
  return {
    kind: "mind",
    mind: {
      at,
      who: "kimi",
      response: { thought, speech, action: change.action ?? "talkToMando" },
      trigger: "heartbeat",
      outcome: change.outcome ?? "started",
      reason: change.reason ?? null,
      words,
    },
  };
}

export const event = (value: WorldEvent): LogEntry => ({ kind: "event", event: value });

export const reflection = (who: "mando" | "kimi", at: number, week: number, text: string): LogEntry => ({
  kind: "reflection",
  reflection: { who, at, week, text },
});

/** A turn with no usable answer: the AI call failed, or its reply was garbled. */
export function noAnswerTurn(at: number, who: "mando" | "kimi", outcome: "failed" | "invalid", reason: string): LogEntry {
  return { kind: "mind", mind: { at, who, response: null, trigger: "heartbeat", outcome, reason, words: null } };
}
