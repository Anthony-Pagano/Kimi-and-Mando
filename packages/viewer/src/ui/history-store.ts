// Everything that has happened, as far as this page knows: the history the
// panel shows. It's also the one place that decides whether an entry is new.
// A re-sent update, or a late visitor's backlog, holds entries the page has
// already seen, and those must never pop up bubbles or catch Kimi's attention
// a second time.

import type { LogEntry } from "../data/feed";

/** Whose history: one character's, or everything. */
export type HistoryTab = "mando" | "kimi" | "both";

export interface HistoryStore {
  /** Adds what an update brought. Returns only the entries not seen before, in order. */
  add(entries: readonly LogEntry[]): LogEntry[];
  /** Adds past entries (a late visitor's catch-up). They go into the history, but nothing new is reported. */
  addBacklog(entries: readonly LogEntry[]): void;
  /** Every entry kept, oldest first. */
  all(): readonly LogEntry[];
  /** Calls `listener` whenever entries are added (new or backlog). Returns a function that stops it. */
  subscribe(listener: () => void): () => void;
}

/** When an entry happened. */
export function timeOf(entry: LogEntry): number {
  if (entry.kind === "event") return entry.event.at;
  if (entry.kind === "mind") return entry.mind.at;
  return entry.reflection.at;
}

/** Whose entry it is, or null for a world event (which belongs to everyone). */
export function whoseEntry(entry: LogEntry): "mando" | "kimi" | null {
  if (entry.kind === "mind") return entry.mind.who;
  if (entry.kind === "reflection") return entry.reflection.who;
  return null;
}

/** Whether an entry belongs in a tab: a character's own entries, and world events everywhere. */
export function inTab(entry: LogEntry, tab: HistoryTab): boolean {
  const who = whoseEntry(entry);
  return tab === "both" || who === null || who === tab;
}

/**
 * A store that keeps at most `limit` entries, oldest first. Two entries are
 * the same if everything in them is the same: an entry carries its own time,
 * so a genuinely new line is never mistaken for an old one.
 */
export function createHistoryStore(limit: number): HistoryStore {
  const entries: LogEntry[] = [];
  const seen = new Set<string>();
  const listeners = new Set<() => void>();

  /** Adds the entries not seen before, keeping time order. Returns them. */
  function insert(incoming: readonly LogEntry[]): LogEntry[] {
    const added: LogEntry[] = [];
    for (const entry of incoming) {
      const key = JSON.stringify(entry);
      if (seen.has(key)) continue;
      seen.add(key);
      added.push(entry);
      // Usually it belongs at the end; a backlog's older entries slide back into place.
      let index = entries.length;
      while (index > 0 && timeOf(entries[index - 1]!) > timeOf(entry)) index--;
      entries.splice(index, 0, entry);
    }
    // Too many: the oldest go, and are forgotten.
    while (entries.length > limit) seen.delete(JSON.stringify(entries.shift()));
    if (added.length > 0) for (const listener of listeners) listener();
    return added;
  }

  return {
    add: insert,
    addBacklog(incoming) {
      insert(incoming);
    },
    all: () => entries,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
