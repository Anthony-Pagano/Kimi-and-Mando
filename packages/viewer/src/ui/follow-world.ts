// Where each world update goes. Every update goes into the history first,
// which says which of its entries are new; only those reach the characters
// (Kimi's attention) and the bubbles. So a re-sent update never replays
// old lines. On connecting, the server's backlog becomes the history and
// only sets the moods: nothing pops up for the past.

import type { LogEntry, WorldSource, WorldUpdate } from "../data/feed";
import type { HistoryStore } from "./history-store";

/** What follows the world: the director (characters) and the bubbles. */
export interface Followers {
  readonly director: { apply(update: WorldUpdate): void; catchUp(entries: readonly LogEntry[]): void };
  readonly bubbles: { show(entries: readonly LogEntry[]): void };
}

/** Sends every update from `source` through the history to the followers. Returns a function that stops it. */
export function followWorld(source: WorldSource, history: HistoryStore, { director, bubbles }: Followers): () => void {
  return source.subscribe((update) => {
    if (update.backlog) {
      history.restart(update.backlog);
      director.catchUp(update.backlog);
    }
    const fresh = history.add(update.log);
    director.apply({ ...update, log: fresh });
    bubbles.show(fresh);
  });
}
