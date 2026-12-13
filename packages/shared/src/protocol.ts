// What the world server and the viewer say to each other, over a WebSocket, as
// JSON. The full contract, with examples, is docs/design/server-protocol.md.
//
// The viewer is for the audience, so it sees everything, both agents' thoughts
// included. Nothing the viewer sends ever reaches an agent: an agent's prompt is
// built inside the server from that agent's own memory.

import { z } from "zod";
import type { KimiResponse, MandoResponse } from "./agent-response";
import type { EpochMs, WorldEvent, WorldState } from "./world";

/** Bumped whenever a message changes shape in a way old viewers can't read. */
export const PROTOCOL_VERSION = 4;

/** How fast the world runs: stopped, one game week per real week, or as fast as the AI allows. */
export const SPEEDS = ["paused", "realTime", "fastForward"] as const;
export type Speed = (typeof SPEEDS)[number];

/** Whether a turn's speech was heard: said aloud, written down (note, plan, idea), unheard, or no speech. */
export type Words = "aloud" | "written" | "unheard";

interface MindCommon {
  readonly at: EpochMs;
  /** Why they thought now, like "heartbeat" or "rent day". */
  readonly trigger: string;
  /** started: the action went ahead. rejected: the world refused it. invalid: a garbled reply. failed: the AI call failed. */
  readonly outcome: "started" | "rejected" | "invalid" | "failed";
  /** Why the world refused the action, or what was wrong with the reply. */
  readonly reason: string | null;
  readonly words: Words | null;
}

/** One agent's turn. `response` is null when there was no usable reply (invalid or failed). */
export type MindEntry =
  | (MindCommon & { readonly who: "mando"; readonly response: MandoResponse | null })
  | (MindCommon & { readonly who: "kimi"; readonly response: KimiResponse | null });

/** A weekly reflection one of them wrote at the rent deadline (only saved ones are sent). */
export interface ReflectionEntry {
  readonly who: "mando" | "kimi";
  readonly at: EpochMs;
  /** The week it looks back on, counting from 1. */
  readonly week: number;
  readonly text: string;
}

/** One line of the shared history, in time order. */
export type LogEntry =
  | { readonly kind: "event"; readonly event: WorldEvent }
  | { readonly kind: "mind"; readonly mind: MindEntry }
  | { readonly kind: "reflection"; readonly reflection: ReflectionEntry };

/** The clock as the viewer needs it. */
export interface Clock {
  readonly speed: Speed;
  /** The next rent deadline (12am Monday Sydney time). */
  readonly rentDueAt: EpochMs;
  /** Which game week this is, counting from 1. */
  readonly week: number;
}

/** One step of the past: what the update sent at the time said. */
export interface PastMoment {
  readonly state: WorldState;
  readonly clock: Clock;
  readonly log: readonly LogEntry[];
}

export type ServerMessage =
  /**
   * Sent once on connect: the world now, and the last game day so a late viewer can catch up.
   * `backlog` is what happened, and `past` the whole world at every step, for looking back.
   * Both are oldest first. `past` can reach less far back: it starts when the server first kept it.
   */
  | {
      readonly type: "hello";
      readonly protocol: number;
      readonly state: WorldState;
      readonly clock: Clock;
      readonly backlog: readonly LogEntry[];
      readonly past: readonly PastMoment[];
    }
  /** Sent after every tick: the world after it, and that tick's events followed by the turns they led to. */
  | { readonly type: "update"; readonly state: WorldState; readonly clock: Clock; readonly log: readonly LogEntry[] };

/** The only thing the viewer can send: a speed change. The server checks every message against this and ignores anything else. */
export const viewerMessageSchema = z.object({ type: z.literal("setSpeed"), speed: z.enum(SPEEDS) });
export type ViewerMessage = z.infer<typeof viewerMessageSchema>;
