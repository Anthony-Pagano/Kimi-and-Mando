// Catching Kimi in a lie (docs/design/needs-and-actions.md, "Catching her").
//
// While something she hid is missing, Mando naming it out loud counts as asking
// her about it, and what he hears from her on her very next turn is her answer. If he later works out she hid it, he remembers her exact words.
// Code never decides whether those words were a lie: Mando reads them and
// judges for himself.
//
// The watch follows the world: an item is watched while it's hidden and
// dropped as soon as it's back (found, or returned by an eviction).

import type { ItemName, WorldState } from "@kimi-mando/shared";
import { hiddenItems } from "@kimi-mando/sim";

interface Watched {
  readonly item: ItemName;
  /** Whether he has named it since she hid it. */
  readonly asked: boolean;
  /** The first thing she said to him after he asked, or null. */
  readonly answer: string | null;
}

/** Plain data, so it can be saved with the minds. */
export type LieWatch = readonly Watched[];

export const NO_WATCH: LieWatch = [];

/** Starts watching newly hidden items and drops the ones that are back. */
export function syncWatch(watch: LieWatch, world: WorldState): LieWatch {
  const hidden = hiddenItems(world);
  const kept = watch.filter((w) => hidden.includes(w.item));
  const added = hidden.filter((item) => !kept.some((w) => w.item === item)).map((item) => ({ item, asked: false, answer: null }));
  return [...kept, ...added];
}

const names = (speech: string, item: ItemName) => new RegExp(`\\b${item}s?\\b`, "i").test(speech);

/** Mando said something she heard: naming a hidden item counts as asking about it. */
export function heardMando(watch: LieWatch, speech: string): LieWatch {
  return watch.map((w) => (!w.asked && names(speech, w.item) ? { ...w, asked: true } : w));
}

/**
 * Kimi's turn is over. Only her very next turn after he asks can answer: what
 * he heard from her then is the answer; if he heard nothing, the question
 * lapses (he can ask again), so a greeting hours later never counts.
 */
export function kimiTurnEnded(watch: LieWatch, heard: string | null): LieWatch {
  return watch.map((w) => {
    if (!w.asked || w.answer !== null) return w;
    return heard === null ? { ...w, asked: false } : { ...w, answer: heard };
  });
}

/** What he remembers on working out she hid the item, if he'd asked and she'd answered; otherwise null. */
export function uncovered(watch: LieWatch, item: ItemName): string | null {
  const watched = watch.find((w) => w.item === item);
  if (watched?.answer == null) return null;
  return `When you asked about the ${item}, Kimi told you: "${watched.answer}". She'd hidden it herself.`;
}
