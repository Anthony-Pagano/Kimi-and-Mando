// Settings for running the server. These are about the machine, not the game,
// so they live here rather than in the sim's dials.

export const SERVER_SETTINGS = {
  /** The WebSocket port while developing (docs/design/server-protocol.md). */
  port: 8787,
  /** Listen only on this machine, so nobody else on the network can change the speed. */
  host: "127.0.0.1",
  /** Where the game is saved, from the repo root. Git-ignored. */
  savePath: "data/game.json",
  /** Where the last game day is kept for viewers looking back, beside the game. */
  pastPath: "data/past-day.json",
  /** The longest the loop sleeps at once, so a speed change or a stop is noticed quickly. */
  idleCheckMs: 1000,
  /** The biggest message a viewer may send; a setSpeed is about 50 bytes. */
  maxViewerMessageBytes: 1024,
  /** After a step where an AI request failed, wait this long before the next, doubling up to `max` while it keeps failing. */
  aiFailureBackoffMs: { first: 5_000, max: 300_000 },
  /** Making the videos he posts into real ones. */
  video: {
    /** Where they go, from the repo root. Git-ignored. */
    folder: "data/videos/mando",
    /** A video can fail for a passing reason, like a full memory, so each gets this many goes. */
    tries: 2,
    /** Give up on one after 4 hours. A 25-second one takes 10 to 60 minutes here. */
    longestMs: 4 * 60 * 60_000,
    /** How long it gets to close its browser when it's stopped. */
    graceMs: 10_000,
    /** The most of a title that goes in the file's name. */
    nameMaxChars: 40,
  },
} as const;
