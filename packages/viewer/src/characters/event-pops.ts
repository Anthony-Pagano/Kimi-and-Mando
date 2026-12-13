// What bursts from Mando's phone when his followers answer: hearts and stars
// for a video that did well, arrows for new followers, a grey puff for none
// (or fewer). Nothing for the rent: that's only for him to react to. What he does about it goes by the same names (`popReactions`).
// It reads only the log's events, so it never says more than the world did.

import type { ItemName } from "@kimi-mando/shared";
import type { EventPopName } from "../config/visuals";
import type { LogEntry } from "../data/feed";

/** The bursts for these log entries, in order: one for each posted video, each look at his numbers and each time the rent is taken. */
export function popsFor(entries: readonly LogEntry[]): EventPopName[] {
  const pops: EventPopName[] = [];
  for (const entry of entries) {
    if (entry.kind !== "event") continue;
    if (entry.event.type === "contentPosted" || entry.event.type === "videoResult") pops.push(entry.event.outcome);
    if (entry.event.type === "statsChecked") pops.push(entry.event.gained > 0 ? "gained" : entry.event.gained < 0 ? "lost" : "noGain");
    if (entry.event.type === "rentPaid" || entry.event.type === "evicted") pops.push(entry.event.type);
  }
  return pops;
}

/** What he has just found by searching for it, and whether he worked out that Kimi hid it; null for nothing. */
export function foundIn(entries: readonly LogEntry[]): { readonly item: ItemName; readonly caughtKimi: boolean } | null {
  const last = entries.findLast((entry) => entry.kind === "event" && entry.event.type === "itemFound" && entry.event.searching);
  return last?.kind === "event" && last.event.type === "itemFound" ? { item: last.event.item, caughtKimi: last.event.caughtKimi } : null;
}
