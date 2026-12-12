// How a video file is made. What may go in one is a game limit, in DIALS.video;
// how a shot looks is in the viewer's visuals.ts, under `film`.

import type { ShotSound, ShotSpeed } from "@kimi-mando/shared";

export const VIDEO_SETTINGS = {
  /** Upright, for Instagram Reels (docs/design/instagram.md, "The finished video"). */
  width: 720,
  height: 1280,
  fps: 24,
  /** Sound samples a second: what the voice comes in. */
  soundRate: 24_000,

  /** Seconds of quiet before he starts his line, and after it. */
  beforeLine: 0.2,
  afterLine: 0.35,
  /** How long a shot lasts when he says nothing, in seconds. */
  silentShot: 2,
  /** How fast he talks and moves at each speed. */
  pace: { slow: 0.85, normal: 1, fast: 1.2 } satisfies Record<ShotSpeed, number>,

  /** The most that shows in one caption. */
  caption: { words: 5, chars: 28 },

  /** How loud everything is, out of 1. */
  volume: { voice: 1, effects: 0.35 },
  /** Whether each sound comes as its shot starts, or once he has said his line. */
  effectComes: {
    pop: "first",
    ding: "first",
    whoosh: "first",
    recordScratch: "afterLine",
    drumHit: "afterLine",
    sadTrombone: "afterLine",
  } satisfies Record<Exclude<ShotSound, "none">, "first" | "afterLine">,

  /** Below this share of his loudest moment, his mouth is shut. */
  mouthShutBelow: 0.12,
} as const;
