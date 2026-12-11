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
  /**
   * Starts over from these past entries (the server's backlog on connecting):
   * they become the whole history. Nothing is reported as new; listeners are
   * told the history changed.
   */
  restart(entries: readonly LogEntry[]): void;
  /** Every entry kept, oldest first. */
  all(): readonly LogEntry[];
  /** Calls `listener` whenever the history changes (new entries, or a restart). Returns a function that stops it. */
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
 * What makes an entry itself, whichever way it was written down: a
 * character's turn or reflection by who and when (no one takes two turns in
 * the same millisecond); an event by everything in it, with its fields in a
 * fixed order (so the order they arrived in doesn't matter).
 */
export function identityOf(entry: LogEntry): string {
  if (entry.kind === "mind") return `mind ${entry.mind.who} ${entry.mind.at}`;
  if (entry.kind === "reflection") return `reflection ${entry.reflection.who} ${entry.reflection.at}`;
  const event = entry.event as unknown as Record<string, unknown>;
  return `event ${JSON.stringify(Object.keys(event).sort().map((key) => [key, event[key]]))}`;
}

/**
 * A store that keeps at most `limit` entries, oldest first. Two entries are
 * the same if they have the same identity (above), so a re-sent entry is
 * recognised even if it was written down a little differently.
 */
export function createHistoryStore(limit: number): HistoryStore {
  const entries: LogEntry[] = [];
  const seen = new Set<string>();
  const listeners = new Set<() => void>();

  function tell(): void {
    for (const listener of listeners) listener();
  }

  /** Adds the entries not seen before, keeping time order. Returns them. */
  function insert(incoming: readonly LogEntry[]): LogEntry[] {
    const added: LogEntry[] = [];
    for (const entry of incoming) {
      const key = identityOf(entry);
      if (seen.has(key)) continue;
      // Full, and older than everything kept: it was dropped long ago, not new.
      if (entries.length >= limit && timeOf(entry) < timeOf(entries[0]!)) continue;
      seen.add(key);
      added.push(entry);
      // Usually it belongs at the end; a backlog's older entries slide back into place.
      let index = entries.length;
      while (index > 0 && timeOf(entries[index - 1]!) > timeOf(entry)) index--;
      entries.splice(index, 0, entry);
    }
    // Too many: the oldest go, and are forgotten.
    while (entries.length > limit) seen.delete(identityOf(entries.shift()!));
    return added;
  }

  return {
    add(incoming) {
      const added = insert(incoming);
      if (added.length > 0) tell();
      return added;
    },
    restart(incoming) {
      entries.length = 0;
      seen.clear();
      insert(incoming);
      // One change, told once, even if the backlog is empty.
      tell();
    },
    all: () => entries,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
