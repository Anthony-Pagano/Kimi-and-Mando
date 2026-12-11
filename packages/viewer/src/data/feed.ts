// What the viewer receives, from any source: the mock now, the world server
// later. Built only from the shared types, which stay unchanged
// (docs/decisions.md, Viewer). The viewer displays these; it never decides
// anything itself.

import type {
  EpochMs,
  KimiResponse,
  MandoResponse,
  WorldEvent,
  WorldState,
} from "@kimi-mando/shared";

/**
 * What one character thought and said on a turn, exactly as their AI
 * answered. Viewers see both characters' thoughts; the characters never see
 * each other's.
 */
export type Mind =
  | { readonly who: "mando"; readonly at: EpochMs; readonly response: MandoResponse }
  | { readonly who: "kimi"; readonly at: EpochMs; readonly response: KimiResponse };

/** One step of the world: the new state, what happened, and what they thought and said. */
export interface WorldUpdate {
  /** The whole world as it is now. The latest update is always the truth. */
  readonly state: WorldState;
  /** What happened since the previous update, oldest first. */
  readonly events: readonly WorldEvent[];
  /** Thoughts and speech since the previous update, oldest first. */
  readonly minds: readonly Mind[];
}

/** Called with every update a source sends. */
export type UpdateListener = (update: WorldUpdate) => void;

/**
 * Where updates come from. The rest of the viewer only talks to this, so
 * swapping the mock for a live connection changes one line in main.ts.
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
