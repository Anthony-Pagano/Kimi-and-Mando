// Settings for running the server. These are about the machine, not the game,
// so they live here rather than in the sim's dials.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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
  /** In it, the word table that his videos are compared with (packages/agents/src/originality). Downloaded once, 31 MB. */
  wordTableFolder: "word-table",
  /** The last game day, for viewers looking back. */
  pastFile: "past-day.json",
  /** What the AI has cost today. */
  spendingFile: "spending.json",
  /** Looking things up (docs/design/interests.md): which environment variable holds Tavily's key, where the month's searches are counted, and the most he may make. Tavily gives 1,500 a month for free; he needs about 120. */
  searches: { keyEnv: "TAVILY_API_KEY", file: "searches.json", perMonth: 900 },
  /** The most people who can watch at once. The next one is told it's full. */
  maxViewers: 200,
  /** A viewer with more than this still waiting to be sent (a bad connection) is cut off. Their page comes back by itself, and starts from now. A long day's hello is under 1 MB. */
  maxBehindBytes: 4_000_000,
  /** How often to check that each viewer is still there. It also keeps quiet connections open: front doors and phone networks close one with nothing on it for a minute or so. */
  pingMs: 30_000,
  /** In it, how much data the site has sent this month (with --open). */
  dataSentFile: "data-sent.json",
  /**
   * With --open: the most data to send in a month, as the host charges for it. Each day gets an equal share of what's left.
   * A first visit is about 5 MB. So 15 GB is about 97 new visitors every day of a month, and it keeps the site within the
   * $5 that's free on Fly.io (docs/hosting.md). `leastPerDay` is room for 50 of them, whatever the rest of the month used.
   */
  dataPerMonth: { bytes: 15_000_000_000, leastPerDay: 250_000_000, finishBytes: 50_000_000, saveMs: 60_000 },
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
  /** Making the videos he posts into real ones. */
  video: {
    /** In the data folder, where they go. */
    folder: "videos/mando",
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
    /**
     * When another computer makes them (video-worker.ts). `perMonth` is what keeps it free: 60 is the
     * most he could ever post, and fits in Modal's free $30 a month (docs/hosting.md). A start that fails counts too, as it costs the same.
     */
    worker: { file: "video-worker.json", perMonth: 60, triesPerVideo: 2, longestMs: 2 * HOUR, byItselfMs: DAY, maxBytes: 100_000_000, longestCallMs: 30_000 },
  },
  /** Putting his videos on the real Instagram, in a live game (instagram/mode.ts). */
  instagram: {
    /** The last lock. The author opened it on 14 December 2026: with INSTAGRAM_POSTING=live, what he posts is really on Instagram. */
    ready: true,
    baseUrl: "https://graph.instagram.com",
    /** The same calls, with a key from Facebook's side: the only kind Meta gives to newer apps. */
    facebookUrl: "https://graph.facebook.com",
    /** Meta keeps a version working for about two years. */
    version: "v27.0",
    /** A call that takes longer is given up on, and tried again later. */
    longestCallMs: 2 * 60_000,
    /** In the data folder, where the login and the videos on their way up are kept. */
    loginPath: "instagram/login.json",
    folder: "instagram/videos",
    /** The finished ones that Instagram may fetch. Anyone can who knows the address, so nothing else goes in here. */
    publicFolder: "instagram/public",
    /** Instagram's own login lasts 60 days. A key from Facebook's side is never renewed. */
    renewEveryMs: 7 * DAY,
    /** How often to read how his videos are doing. Instagram's own numbers can be up to two days late. */
    numbersEveryMs: HOUR,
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
