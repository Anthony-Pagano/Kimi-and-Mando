// The world server: `npm run server -- [--new] [--speed realTime|fastForward|paused] [--seed N] [--port N] [--data FOLDER] [--scripted] [--videos] [--controls] [--open] [--dollars-a-day N] [--step-ms N]`.
//
// It carries on the saved game (data/game.json), or starts a new one at the
// current time. It steps the world at its speed, saves after every step, and
// streams everything to the viewers (docs/design/server-protocol.md). Ctrl+C
// saves and stops; starting again carries on where it stopped. Meanwhile the
// videos he posts are made into real ones, in a folder on this computer. Only a
// live game puts them on Instagram, which takes more than an option here: see
// instagram/mode.ts.

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenRouterClient, createTavilySearch, eventForLog, loadInterestTools, loadPromptSet, loadVideoTools, MODEL_SETTINGS, openInBackground, type OpeningTable } from "@kimi-mando/agents";
import type { LogEntry, Speed } from "@kimi-mando/shared";
import { createWorld, DIALS, toSydneyTime } from "@kimi-mando/sim";
import { parseServerArgs } from "./args";
import { newGame, openGame, type Agents } from "./game";
import { isLive, readKeys, type InstagramKeys } from "./instagram/mode";
import { captionEnd } from "./instagram/caption";
import { openInstagram, saveThenSend } from "./instagram/open";
import { createStorage } from "./instagram/storage";
import { openMood } from "./mood/open";
import { howFarFromRealTime, runGame } from "./pace";
import { loadPage } from "./page";
import { pastFile, saveAll } from "./past-store";
import { runVideoMaker } from "./run-video-maker";
import { scriptedAgents } from "./scripted";
import { interestMap } from "./interest-map";
import { searchesOrNone } from "./searches";
import { SERVER_SETTINGS } from "./settings";
import { openSpending, type Spending } from "./spending";
import { fileStore } from "./store";
import { openVideoQueue } from "./video-queue";
import { openVideoWorker, readWorkerKeys, type VideoWorker } from "./video-worker";
import { startViewerServer } from "./viewers";
import { modelsToGive } from "./workshop/models-to-give";
import { openItems, type ItemsSide } from "./workshop/open";
import { scriptedItems } from "./workshop/scripted";

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const ENV_FILE = join(REPO_ROOT, ".env");
/** The video program, run by Node through tsx, as `npm run video` does. */
const VIDEO_PROGRAM = ["--import", import.meta.resolve("tsx"), join(REPO_ROOT, "packages/video/src/main.ts")];
const TICK_MS = DIALS.time.tickMinutes * 60_000;

/** Stops with a message. Never includes the API key: no message here is built from it. */
function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function realAgents(spending: Spending, wordTable: OpeningTable | null, data: string): Agents {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const apiKey = process.env[MODEL_SETTINGS.apiKeyEnv];
  if (!apiKey) fail(`No API key. Copy .env.example to .env and set ${MODEL_SETTINGS.apiKeyEnv}, or run with --scripted (no AI).`);
  const client = createOpenRouterClient(apiKey, fetch, spending.add);
  const { keyEnv, file, perMonth } = SERVER_SETTINGS.searches;
  const searchKey = process.env[keyEnv];
  const searches = searchKey ? searchesOrNone({ path: join(data, file), perMonth, now: Date.now }, console.log) : null;
  const search = searchKey && searches !== null ? createTavilySearch(searchKey, { counter: searches }) : null;
  console.log(search !== null ? "He can look things up on the web." : searchKey ? "He can't look things up." : `No ${keyEnv}, so he can't look things up.`);
  return {
    ...loadPromptSet(),
    mandoClient: client,
    kimiClient: client,
    videos: loadVideoTools(client, wordTable?.originality),
    ...(search === null ? {} : { interests: loadInterestTools(client, search) }),
  };
}

/** One short line for the console. */
function describe(entry: LogEntry): string {
  if (entry.kind === "event") return `· ${eventForLog(entry.event)}`;
  if (entry.kind === "reflection") return `${entry.reflection.who.toUpperCase()} looks back on week ${entry.reflection.week}: "${entry.reflection.text}"`;
  const { who, response, outcome } = entry.mind;
  const said = response?.speech ? ` "${response.speech}"` : "";
  return `${who.toUpperCase()} ${response?.action ?? "(no reply)"}${outcome === "started" ? "" : ` (${outcome})`}${said}`;
}

async function main() {
  // Before anything reads a .env file, so that only the server's own environment can switch posting on.
  const posting = process.env.INSTAGRAM_POSTING;
  let args;
  try {
    args = parseServerArgs(process.argv.slice(2));
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }

  const data = resolve(REPO_ROOT, args.data);
  const savePath = join(data, SERVER_SETTINGS.saveFile);
  let agents: Agents;
  let spending: Spending | null = null; // scripted agents cost nothing
  // Only for an AI that can write him something: not for scripted agents, nor with no money to spend.
  const wordTable = args.scripted || args.dollarsPerDay === 0 ? null : openInBackground(join(data, SERVER_SETTINGS.wordTableFolder), console.log);
  try {
    if (!args.scripted) {
      const { spendingFile, assumedDollarsPerReply } = SERVER_SETTINGS;
      spending = openSpending({ path: join(data, spendingFile), dollarsPerDay: args.dollarsPerDay, assumedDollarsPerReply, now: Date.now });
    }
    agents = spending === null ? scriptedAgents() : realAgents(spending, wordTable, data);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }

  const store = fileStore(savePath);
  let saved;
  try {
    saved = args.fresh ? null : store.load();
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  const mood = openMood({ client: args.scripted ? null : agents.kimiClient, data, settings: SERVER_SETTINGS.mood, hasMoney: () => !spending?.usedUp(), say: console.log });
  let live: boolean;
  let keys: InstagramKeys | null;
  let worker: VideoWorker | null;
  /** Whether his videos are made into real ones. A public site's computer is too small to do it just for practice. */
  let makesVideos: boolean;
  /** Things for his flat (docs/design/hobbies.md, "Part 3"). */
  let items: ItemsSide;
  try {
    live = isLive({ posting, scripted: args.scripted, speed: args.speed, saved });
    keys = live ? readKeys(process.env) : null; // a missing key is better found now
    makesVideos = live || args.videos || (!args.scripted && !args.open);
    const workerKeys = makesVideos ? readWorkerKeys(process.env) : null;
    if (makesVideos && args.open && workerKeys === null) throw new Error("With --open his videos are made on another computer, the video worker: set VIDEO_WORKER_KEY (docs/hosting.md).");
    const { file, ...settings } = SERVER_SETTINGS.video.worker;
    worker = workerKeys === null ? null : openVideoWorker({ ...workerKeys, path: join(data, file), settings, now: Date.now });
    items = args.scripted
      ? scriptedItems()
      : openItems({ env: process.env, client: agents.mandoClient, data, settings: SERVER_SETTINGS.items, hasMoney: () => !spending?.usedUp(), now: Date.now, say: console.log, moodNights: mood.nights });
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  const fresh = saved === null;
  let seed = 0;
  if (saved === null) {
    const now = Math.floor(Date.now() / TICK_MS) * TICK_MS;
    seed = args.seed ?? Math.floor(Math.random() * 2 ** 31);
    saved = newGame(createWorld(now, live), seed, args.speed ?? "realTime");
  }

  // The last game day for viewers. A new game has none: the old one's is another world.
  const pastStore = pastFile(join(data, SERVER_SETTINGS.pastFile), console.log);
  let videoTrouble = "";
  const goingUp = (): number => game.world().content.live?.goingUp.length ?? 0;
  const game = openGame(saved, agents, fresh ? [] : pastStore.load(saved.run.world), {
    instagram: {
      working: (worldTime) => uploader !== null && uploader.working(worldTime) && (worker?.hasRoom(goingUp()) ?? true),
      outcome: (video) => uploader?.outcome(video) ?? null,
      wentUpAt: (video) => uploader?.wentUpAt(video) ?? null,
      followers: () => uploader?.followers() ?? null,
      numbers: (video) => uploader?.numbers(video) ?? null,
    },
    itemMaker: items.maker,
    onPosted: (video) => {
      videoTrouble = "";
      if (args.videos || (!args.scripted && game.speed() === "realTime")) videos?.add(video);
    },
    // Tried again at every step, so a lasting problem is only said once.
    onVideoTrouble: ({ reason }) => {
      if (reason !== videoTrouble) console.log(reason);
      videoTrouble = reason;
    },
    onInterestTrouble: ({ reason }) => console.log(reason),
  });
  if (args.speed !== null) game.setSpeed(args.speed);
  const page = loadPage(join(REPO_ROOT, SERVER_SETTINGS.pagePath));
  const storage = keys === null ? null : createStorage({ folder: join(data, SERVER_SETTINGS.instagram.publicFolder), siteUrl: keys.siteUrl });
  // The port is taken before a new game is saved, so a failed start (port in use) never replaces the old save.
  let viewers: Awaited<ReturnType<typeof startViewerServer>>;
  // Every viewer sees the new speed at once, not only at the next step (which may be minutes away in real time, or never while paused).
  const changeSpeed = (speed: Speed): void => {
    const update = game.setSpeed(speed);
    if (update !== null) viewers.broadcast(update);
  };
  try {
    viewers = await startViewerServer({
      port: args.port,
      open: args.open,
      // Only where data costs money.
      ...(args.open ? { dataPerMonth: { limit: SERVER_SETTINGS.dataPerMonth, path: join(data, SERVER_SETTINGS.dataSentFile), now: Date.now } } : {}),
      hello: game.hello,
      page,
      data: new Map([["/interests.json", () => interestMap(game.world())]]),
      others: (request, response) => worker?.handle(request, response) || storage?.handle(request, response) || items.handle(request, response),
      itemModel: (askedAt) => (modelsToGive(game.world(), SERVER_SETTINGS.items.modelsInMemory).includes(askedAt) ? items.model(askedAt) : undefined),
      // Without --controls nobody watching can change the speed.
      ...(args.controls ? { onSetSpeed: changeSpeed } : {}),
    });
  } catch (error) {
    fail(`Couldn't listen for viewers on port ${args.port} (${error instanceof Error ? error.message : String(error)}). Is the server already running? Use --port to pick another.`);
  }
  if (fresh) {
    pastStore.save(game.past());
    store.startOver(game.saved());
    mood.startOver();
    console.log(`New game at ${toSydneyTime(game.world().time).label} Sydney time, seed ${seed}. (Any old save is kept as ${savePath}.bak.)`);
  } else {
    mood.carryOn(game.world().time);
    console.log(`Carrying on the saved game at ${toSydneyTime(game.world().time).label} Sydney time.`);
  }
  const gap = howFarFromRealTime(game.world().time, game.speed(), Date.now());
  if (gap !== null) console.log(gap);
  if (args.controls) console.log("Speed controls are on: anyone watching can change the speed. Don't use --controls on a public site.");
  if (args.open) console.log("Open to other computers: meant for a rented machine with a front door of its own (docs/hosting.md).");
  console.log(`Speed: ${game.speed()}. ${args.scripted ? "Scripted agents (no AI)." : `AI: ${MODEL_SETTINGS.model}.`}`);
  if (spending !== null) console.log(`AI spending today: $${spending.today().toFixed(3)} of at most $${args.dollarsPerDay.toFixed(2)} a day.`);
  console.log(page.size > 0 ? `Watch at http://${viewers.host}:${viewers.port}/` : "The page hasn't been built (npm run build), so only the live world is given out.");
  console.log(`Live world: ws://${viewers.host}:${viewers.port}/  (Ctrl+C saves and stops.)`);

  // Opened only now, with the port taken, so starting the server twice doesn't make the same videos twice.
  const { folder, waitsMs, longestMs, graceMs } = SERVER_SETTINGS.video;
  const make = worker?.make ?? runVideoMaker({ longestMs, graceMs, program: VIDEO_PROGRAM });
  const videos = makesVideos && !live ? openVideoQueue({ folder: join(data, folder), make, waitsMs, say: console.log }) : null;
  const uploader = openInstagram({ world: game.world(), firstToken: () => keys?.firstToken ?? "", account: keys?.account ?? null, storage, root: data, settings: SERVER_SETTINGS.instagram, captionEnd: keys === null ? "" : captionEnd(keys.siteUrl), make, say: console.log });
  items.start();
  console.log(live ? "LIVE: his videos go to the real Instagram." : "Practice: nothing is posted anywhere.");

  mood.watch(game.saved().run);

  let stopping = false;
  let wake = () => {};
  const stop = () => {
    if (stopping) process.exit(1); // a second Ctrl+C doesn't wait
    stopping = true;
    wake(); // a long wait (a back-off after AI failures) ends at once
    console.log("Stopping after this step...");
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  process.on("SIGHUP", stop); // the terminal was closed

  await runGame(game, {
    now: () => Date.now(),
    sleep: (ms) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      }),
    stopped: () => stopping,
    onAiFailure: (reason, waitMs, streak) => {
      if (streak === 1) console.log(`AI request failed (${reason}). Waiting ${waitMs / 1000} s, then longer each time it fails, up to ${SERVER_SETTINGS.aiFailureBackoffMs.max / 60_000} min.`);
    },
    outOfMoney: () => spending?.usedUp() ?? false,
    onHold: () => console.log(`Today's AI money is used up ($${args.dollarsPerDay.toFixed(2)}). The world waits until midnight in Sydney, then catches up. To go on now, start again with a higher --dollars-a-day.`),
    stepMs: args.stepMs,
    save: () => saveThenSend(() => saveAll(game, pastStore, store), game.world(), uploader),
    onUpdate: (update) => {
      viewers.broadcast(update);
      mood.watch(game.saved().run);
      const time = toSydneyTime(update.state.time).label;
      for (const entry of update.log) console.log(`${time}  ${describe(entry)}`);
    },
  });

  saveAll(game, pastStore, store);
  wordTable?.stop();
  await videos?.stop();
  await uploader?.stop();
  await viewers.close();
  await items.stop();
  await mood.stop();
  console.log(`Saved at ${toSydneyTime(game.world().time).label}. Start again to carry on.`);
  // Everything is saved and closed. An answer from the AI that nobody waits for any more would keep the program open.
  process.exit(0);
}

await main();
