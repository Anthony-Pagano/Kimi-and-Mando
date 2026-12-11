// Catching Kimi in a lie (docs/design/needs-and-actions.md, "Catching her").
//
// While something she hid is missing, the first time Mando names it out loud
// counts as asking her about it, and the next thing she says that he hears is
// her answer. If he later works out she hid it, he remembers her exact words.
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

/** Kimi said something he heard: the first line after he asked is her answer. */
export function heardKimi(watch: LieWatch, speech: string): LieWatch {
  return watch.map((w) => (w.asked && w.answer === null ? { ...w, answer: speech } : w));
}

/** What he remembers on working out she hid the item, if he'd asked and she'd answered; otherwise null. */
export function uncovered(watch: LieWatch, item: ItemName): string | null {
  const watched = watch.find((w) => w.item === item);
  if (watched?.answer == null) return null;
  return `When you asked about the ${item}, Kimi told you: "${watched.answer}". She'd hidden it herself.`;
}
