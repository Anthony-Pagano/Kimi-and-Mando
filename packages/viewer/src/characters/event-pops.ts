// What bursts from Mando's phone when his followers answer: hearts and stars
// for a video that did well, arrows for new followers, a grey puff for none
// (or fewer). What he does about it goes by the same names (`popReactions`).
// It reads only the log's events, so it never says more than the world did.

import type { EventPopName } from "../config/visuals";
import type { LogEntry } from "../data/feed";

/** The bursts for these log entries, in order: one for each posted video and each look at his numbers. */
export function popsFor(entries: readonly LogEntry[]): EventPopName[] {
  const pops: EventPopName[] = [];
  for (const entry of entries) {
    if (entry.kind !== "event") continue;
    if (entry.event.type === "contentPosted") pops.push(entry.event.outcome);
    if (entry.event.type === "statsChecked") pops.push(entry.event.gained > 0 ? "gained" : entry.event.gained < 0 ? "lost" : "noGain");
  }
  return pops;
}
