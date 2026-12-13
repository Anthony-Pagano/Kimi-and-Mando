// Settings for running the server. These are about the machine, not the game,
// so they live here rather than in the sim's dials.

export const SERVER_SETTINGS = {
  /** The port for both the page and the live world (docs/design/server-protocol.md). */
  port: 8787,
  /** Listen only on this machine. On a public site, the front door that does the secure connection is on the same machine (docs/hosting.md). */
  host: "127.0.0.1",
  /** With --open: listen to other computers too. Only where the host's own front door is in front of it. */
  openHost: "0.0.0.0",
  /** The folder everything is kept in, from the repo root. Git-ignored. --data picks another, so trying something out never touches the real game. */
  dataFolder: "data",
  /** In it, the saved game. */
  saveFile: "game.json",
  /** The last game day, for viewers looking back. */
  pastFile: "past-day.json",
  /** What the AI has cost today. */
  spendingFile: "spending.json",
  /** The most people who can watch at once. The next one is told it's full. */
  maxViewers: 200,
  /** A viewer with more than this still waiting to be sent (a bad connection) is cut off. Their page comes back by itself, and starts from now. A long day's hello is under 1 MB. */
  maxBehindBytes: 4_000_000,
  /** How often to check that each viewer is still there. It also keeps quiet connections open: front doors and phone networks close one with nothing on it for a minute or so. */
  pingMs: 30_000,
  /** With --open: the most data to send in a day (Sydney time), as the host charges for it. A first visit is about 5 MB, so this is about 100 new visitors. A month of full days keeps the site within the $5 that's free on Fly.io (docs/hosting.md). */
  dataPerDay: { bytes: 500_000_000, finishBytes: 50_000_000 },
  /** Where the built page is, from the repo root (`npm run build`). */
  pagePath: "packages/viewer/dist",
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
