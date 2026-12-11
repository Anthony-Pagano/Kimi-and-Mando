// Short-term memory: what Mando did and thought recently.
// See docs/design/memory.md. Sizes come from the dials (about 10 actions and
// 50 thoughts). Long-term memory (big events, weekly reflections) comes later.

import type { EpochMs } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";

/** One remembered thing, with when it happened. */
export interface MemoryEntry {
  readonly at: EpochMs;
  readonly text: string;
}

/** Recent actions and thoughts, oldest first. */
export interface ShortTermMemory {
  readonly actions: readonly MemoryEntry[];
  readonly thoughts: readonly MemoryEntry[];
}

export const EMPTY_MEMORY: ShortTermMemory = { actions: [], thoughts: [] };

/** Adds an entry and drops the oldest ones beyond `limit`. */
function keepLast(entries: readonly MemoryEntry[], entry: MemoryEntry, limit: number): readonly MemoryEntry[] {
  return [...entries, entry].slice(-limit);
}

export function rememberAction(memory: ShortTermMemory, entry: MemoryEntry): ShortTermMemory {
  return { ...memory, actions: keepLast(memory.actions, entry, DIALS.memory.shortTermActions) };
}

export function rememberThought(memory: ShortTermMemory, entry: MemoryEntry): ShortTermMemory {
  return { ...memory, thoughts: keepLast(memory.thoughts, entry, DIALS.memory.shortTermThoughts) };
}
