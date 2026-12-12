// What the viewer receives, from any source: the mock now, the world server
// later. Built only from the shared types, which stay unchanged
// (docs/decisions.md, Viewer). The viewer displays these; it never decides
// anything itself, so everything it needs to show is spelled out here.
//
// FOR VIEWERS ONLY. An update holds both characters' thoughts. The agents
// must never be given this feed: one agent's thoughts never reach the other
// (CLAUDE.md). When this moves into packages/shared for the world server,
// keep it in a viewer-only module.

import type { Clock, EpochMs, LogEntry, MindEntry, Needs, ReflectionEntry, WorldState } from "@kimi-mando/shared";

// The world server's own types for a turn, a reflection and a history line
// (packages/shared/src/protocol.ts), under the names the viewer uses.
export type { LogEntry, Words } from "@kimi-mando/shared";
/**
 * One character's turn: what they thought, said and asked to do, exactly as
 * their AI answered (null when there was no usable answer), plus what the
 * world did with it ("started", "rejected", "invalid" or "failed").
 */
export type Mind = MindEntry;
/** A character's private look back at the week, written at the rent deadline. */
export type Reflection = ReflectionEntry;

/** Mando's needs at one moment of game time. */
export interface NeedSample {
  readonly at: EpochMs;
  readonly needs: Needs;
}

/** When an entry happened. */
export function timeOf(entry: LogEntry): EpochMs {
  if (entry.kind === "event") return entry.event.at;
  if (entry.kind === "mind") return entry.mind.at;
  return entry.reflection.at;
}

/** The whole world at one moment of the past, and what had just happened. */
export interface Moment {
  readonly state: WorldState;
  readonly clock?: Clock;
  readonly log: readonly LogEntry[];
}

/**
 * Where the visitor has gone: to a moment of the past, with the turn whose
 * words stay up there (null: nobody had said or thought anything yet), or
 * back to now.
 */
export type Jump = { readonly to: "past"; readonly turn: Mind | null } | { readonly to: "now" };

/** One step of the world: the new state and what happened to get there. */
export interface WorldUpdate {
  /** The whole world as it is now. The latest update is always the truth. */
  readonly state: WorldState;
  /** The world's clock (speed, next rent, week), when the source has one. */
  readonly clock?: Clock;
  /**
   * Only on the first update after connecting, and on a jump: the history up
   * to this moment, oldest first, which replaces whatever the page had. `log`
   * is then empty.
   */
  readonly backlog?: readonly LogEntry[];
  /**
   * Only with `backlog`, when the source knows it: how his needs went over
   * the day before, oldest first, for their graphs (on a jump, longer). A
   * world server that has only just started keeping them knows less of the
   * day, or nothing; then the graphs fill in as the page is watched.
   */
  readonly needsBefore?: readonly NeedSample[];
  /**
   * Only on the first update after connecting, when the source knows it: the world at every step
   * of the last game day, oldest first, for looking back. The last one can be
   * this very world.
   */
  readonly past?: readonly Moment[];
  /**
   * Set when this isn't what came next, but where the visitor has gone
   * (src/data/look-back.ts): everything on the page starts afresh, as if it
   * had just been opened at this moment.
   */
  readonly jump?: Jump;
  /**
   * What happened since the previous update, in the order it happened. A
   * turn comes just before the event its action caused (the thought, then
   * the action starting), so the history can be shown exactly in this order.
   */
  readonly log: readonly LogEntry[];
  /**
   * How fast game time runs until the next update, in game milliseconds per
   * real millisecond (0: it stands still). The viewer's own field, set by
   * each source, so things within an action can move on between updates
   * (src/data/display-clock.ts). Left out: it stands still.
   */
  readonly pace?: number;
  /** The game time not to run past before the next update. Left out: no limit. */
  readonly until?: EpochMs;
  /** How many real milliseconds ago the world was like this, if it's told late: the shown time has run on since. */
  readonly ago?: number;
}

/** Called with every update a source sends. */
export type UpdateListener = (update: WorldUpdate) => void;

/**
 * Where updates come from. The rest of the viewer only talks to this, so
 * swapping the mock for a live connection only changes which source main.ts
 * creates.
 */
export interface WorldSource {
  /**
   * Starts sending updates to `listener`. If the source has already sent
   * one, the listener gets the latest straight away, so it can draw the
   * world at once. Returns a function that stops sending to this listener.
   */
  subscribe(listener: UpdateListener): () => void;
  /** Starts sending updates. */
  start(): void;
  /** Stops sending updates. */
  stop(): void;
}
