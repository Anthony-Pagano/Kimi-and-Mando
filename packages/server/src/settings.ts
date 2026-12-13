// Settings for running the server. These are about the machine, not the game,
// so they live here rather than in the sim's dials.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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
    /** How long to wait after each failure before trying that video again. They're long because the reason is often the computer (a full disk, no memory left), which would fail the next video too. After the last, it's set aside. */
    waitsMs: [10 * 60_000, 60 * 60_000, 6 * 60 * 60_000],
    /** Give up on one after 4 hours. A 25-second one takes 10 to 60 minutes here. */
    longestMs: 4 * 60 * 60_000,
    /** How long it gets to close its browser when it's stopped. */
    graceMs: 10_000,
    /** The only things from the server's surroundings that the video program gets to know: where its tools and files are. Never a key. */
    environment: ["PATH", "HOME", "TMPDIR", "LANG", "XDG_CACHE_HOME", "PLAYWRIGHT_BROWSERS_PATH", "FFMPEG_BIN"],
    /** The most of a title that goes in the file's name. */
    nameMaxChars: 40,
  },
  /** Putting his videos on the real Instagram, in a live game (instagram/mode.ts). */
  instagram: {
    /** The last lock. False until a live game gets real numbers (build step 9e): without them he'd never hear how a video did. */
    ready: false,
    baseUrl: "https://graph.instagram.com",
    /** Meta keeps a version working for about two years. */
    version: "v27.0",
    /** A call that takes longer is given up on, and tried again later. */
    longestCallMs: 2 * 60_000,
    /** Where the login and the videos on their way up are kept, from the repo root. Git-ignored. */
    loginPath: "data/instagram/login.json",
    folder: "data/instagram/videos",
    /** The login lasts 60 days. */
    renewEveryMs: 7 * DAY,
    times: {
      /** Meta asks for no more than once a minute. */
      statusEveryMs: MINUTE,
      waitsMs: [MINUTE, 5 * MINUTE, 15 * MINUTE, HOUR, 3 * HOUR],
      giveUpMs: DAY,
      /** They last a day. The extra hour is to be sure. */
      containerLifeMs: DAY + HOUR,
      blockedMs: 6 * HOUR,
      checkEveryMs: HOUR,
      checkAgainMs: 5 * MINUTE,
      keepMs: 7 * DAY,
      caughtUpMs: 15 * MINUTE,
      clocksDifferMs: 2 * MINUTE,
    },
  },
} as const;
