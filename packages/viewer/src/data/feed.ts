// What the viewer receives, from any source: the mock now, the world server
// later. Built only from the shared types, which stay unchanged
// (docs/decisions.md, Viewer). The viewer displays these; it never decides
// anything itself, so everything it needs to show is spelled out here.
//
// FOR VIEWERS ONLY. An update holds both characters' thoughts. The agents
// must never be given this feed: one agent's thoughts never reach the other
// (CLAUDE.md). When this moves into packages/shared for the world server,
// keep it in a viewer-only module.

import type {
  EpochMs,
  KimiResponse,
  MandoResponse,
  WorldEvent,
  WorldState,
} from "@kimi-mando/shared";

/**
 * What became of a character's words on a turn:
 * - "aloud": said, and heard by the other character;
 * - "written": Kimi's note, plan or content idea, written down, not said;
 * - "unheard": said while Mando couldn't hear (away, asleep, or busy with a
 *   big action), so it went nowhere. Only words that come with a non-talking
 *   action can go unheard: the world refuses a talking action he can't hear.
 */
export type Words = "aloud" | "written" | "unheard";

/** The part of a turn every character shares. */
interface TurnBase {
  readonly at: EpochMs;
  /**
   * "started": the action went ahead. "rejected": the world refused it (the
   * reason says why), so nothing happened and nothing was said.
   */
  readonly outcome: "started" | "rejected";
  /** Why the world refused the action; null when it went ahead. */
  readonly reason: string | null;
  /** What became of the speech; null when there was no speech or the turn was rejected. */
  readonly words: Words | null;
}

/**
 * One character's turn: what they thought, said and asked to do, exactly as
 * their AI answered, plus what the world did with it.
 */
export type Mind =
  | (TurnBase & { readonly who: "mando"; readonly response: MandoResponse })
  | (TurnBase & { readonly who: "kimi"; readonly response: KimiResponse });

/**
 * A character's private look back at the week, written at the rent deadline.
 * Like thoughts, it's never shown to the other character; the audience sees
 * everything.
 */
export interface Reflection {
  readonly who: "mando" | "kimi";
  readonly at: EpochMs;
  readonly week: number;
  readonly text: string;
}

/** One thing that happened: a world event, a character's turn, or a weekly reflection. */
export type LogEntry =
  | { readonly kind: "event"; readonly event: WorldEvent }
  | { readonly kind: "mind"; readonly mind: Mind }
  | { readonly kind: "reflection"; readonly reflection: Reflection };

/** One step of the world: the new state and what happened to get there. */
export interface WorldUpdate {
  /** The whole world as it is now. The latest update is always the truth. */
  readonly state: WorldState;
  /**
   * What happened since the previous update, in the order it happened. A
   * turn comes just before the event its action caused (the thought, then
   * the action starting), so the history can be shown exactly in this order.
   */
  readonly log: readonly LogEntry[];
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
