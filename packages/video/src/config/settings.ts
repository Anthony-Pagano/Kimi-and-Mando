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

  /**
   * The shortest and longest video worth making, in seconds. Wider than what he
   * may write (DIALS.video.seconds), which is a guess: he may talk slower than that.
   */
  seconds: { min: 3, max: 90 },

  /** How long the title shows from the start, in seconds. */
  titleShows: 2.5,
  /** The most that shows in one caption. */
  caption: { words: 5, chars: 28 },

  /** How loud everything is, out of 1, and the loudest the two may be together before it's all turned down. */
  volume: { voice: 1, effects: 0.35, most: 0.9 },
  /** Whether each sound comes as its shot starts, or once he has said his line. */
  effectComes: {
    pop: "first",
    ding: "first",
    whoosh: "first",
    recordScratch: "afterLine",
    drumHit: "afterLine",
    sadTrombone: "afterLine",
  } satisfies Record<Exclude<ShotSound, "none">, "first" | "afterLine">,

  /** How long the film page may take to open before something must be wrong, in milliseconds. */
  pageOpensWithin: 60_000,
  /** The finished file: ffmpeg's quality number (lower is better; 18 looks the same as the frames), and its sound. */
  file: { quality: 18, soundBitrate: "128k", soundRateOut: 48_000 },

  /** The video worker (work.ts): the waits before it tries again to reach the site, 20 minutes in all, and how often it looks for work when it stays. */
  worker: { retryMs: [5_000, 15_000, 40_000, 60_000, 180_000, 300_000, 600_000], lookEveryMs: 60_000 },

  voice: {
    /** Mando's voice. Change this one line to change it. */
    name: "am_puck",
    /** The free male voices worth hearing (am: American, bm: British; there's no Australian one). */
    candidates: ["am_puck", "am_michael", "am_fenrir", "bm_george", "bm_fable", "bm_lewis"],
    model: { id: "onnx-community/Kokoro-82M-v1.0-ONNX", precision: "q8" },
    /** The most characters to give it at once. It silently stops after about 450, and numbers take more room than they look. */
    mostAtOnce: 200,
  },

  /** Below this share of his loudest moment, his mouth is shut. */
  mouthShutBelow: 0.12,
} as const;
