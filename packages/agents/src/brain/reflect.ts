// The weekly reflection (docs/design/memory.md): at the rent deadline each agent
// looks back on the week in 2 to 3 sentences, saved for good in their own
// long-term memory. The prompt holds only that agent's own memories, so a
// reflection can quote their own thoughts but never the other's.
//
// A failed or invalid reply saves nothing that week; the run carries on.

import type { EpochMs, WorldState } from "@kimi-mando/shared";
import type { ChatClient } from "../ai/client";
import { longTermText, rememberReflection, type LongTermMemory } from "../memory/long-term";
import type { ShortTermMemory } from "../memory/short-term";
import { memoryText } from "../perception/common";
import { buildPrompt } from "../prompt/build-prompt";
import type { PromptFile } from "../prompt/prompt-file";
import { parseReflection } from "../response/parse-response";
import type { Agent } from "./run-both";

/** One reflection call, for the log and the viewer. `text` is null unless it was saved. */
export interface ReflectionRecord {
  readonly who: Agent;
  readonly at: EpochMs;
  /** The week looked back on, counting from 1. */
  readonly week: number;
  readonly text: string | null;
  readonly outcome: "saved" | "invalid" | "failed";
  readonly reason: string | null;
}

/** What a reflection needs from a mind: its own memories. */
export interface Memories {
  readonly memory: ShortTermMemory;
  readonly longTerm: LongTermMemory;
}

export async function reflect(
  who: Agent,
  mind: Memories,
  client: ChatClient,
  promptFile: PromptFile,
  world: WorldState,
  week: number,
  howItEnded: string,
): Promise<{ longTerm: LongTermMemory; record: ReflectionRecord }> {
  const at = world.time;
  const prompt = buildPrompt(promptFile, {
    week: String(week),
    how_it_ended: howItEnded,
    recent_memories: memoryText(mind.memory),
    long_term_memories: longTermText(mind.longTerm),
  });
  const nothing = (outcome: "invalid" | "failed", reason: string) => ({
    longTerm: mind.longTerm,
    record: { who, at, week, text: null, outcome, reason },
  });

  let text: string;
  try {
    text = await client.complete(prompt);
  } catch (error) {
    return nothing("failed", error instanceof Error ? error.message : String(error));
  }
  const parsed = parseReflection(text);
  if (!parsed.ok) return nothing("invalid", parsed.reason);
  return {
    longTerm: rememberReflection(mind.longTerm, { week, at, text: parsed.response }),
    record: { who, at, week, text: parsed.response, outcome: "saved", reason: null },
  };
}
