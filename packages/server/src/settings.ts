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
  /** Where today's AI spending is counted. */
  spendingPath: "data/spending.json",
  /** The most the AI may cost in one day (Sydney time), in US dollars. A usual day in real time is about 0.05; after a stop, catching up costs as much as the days missed. */
  dollarsPerDay: 0.25,
  /** The highest limit --dollars-a-day takes, so a slip of the finger can't lift it out of sight. */
  maxDollarsPerDay: 20,
  /** What a reply that came without a price counts as. A usual one is about 0.001. */
  assumedDollarsPerReply: 0.005,
  /** The longest the loop sleeps at once, so a speed change or a stop is noticed quickly. */
  idleCheckMs: 1000,
  /** The biggest message a viewer may send; a setSpeed is about 50 bytes. */
  maxViewerMessageBytes: 1024,
  /** After a step where an AI request failed, wait this long before the next, doubling up to `max` while it keeps failing. */
  aiFailureBackoffMs: { first: 5_000, max: 300_000 },
} as const;
