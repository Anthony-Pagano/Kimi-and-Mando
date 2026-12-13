// The world server: `npm run server -- [--new] [--speed realTime|fastForward|paused] [--seed N] [--port N] [--scripted] [--videos] [--step-ms N]`.
//
// It carries on the saved game (data/game.json), or starts a new one at the
// current time. It steps the world at its speed, saves after every step, and
// streams everything to the viewers (docs/design/server-protocol.md). Ctrl+C
// saves and stops; starting again carries on where it stopped. Meanwhile the
// videos he posts are made into real ones, in a folder on this computer. Only a
// live game puts them on Instagram, which takes more than an option here: see
// instagram/mode.ts.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenRouterClient, eventForLog, loadPromptSet, loadVideoTools, MODEL_SETTINGS } from "@kimi-mando/agents";
import type { LogEntry } from "@kimi-mando/shared";
import { createWorld, DIALS, toSydneyTime } from "@kimi-mando/sim";
import { parseServerArgs } from "./args";
import { newGame, openGame, type Agents } from "./game";
import { isLive, readKeys } from "./instagram/mode";
import { openInstagram } from "./instagram/open";
import { howFarFromRealTime, runGame } from "./pace";
import { pastFile, saveAll } from "./past-store";
import { runVideoMaker } from "./run-video-maker";
import { scriptedAgents } from "./scripted";
import { SERVER_SETTINGS } from "./settings";
import { fileStore } from "./store";
import { openVideoQueue } from "./video-queue";
import { startViewerServer } from "./viewers";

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

function realAgents(): Agents {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const apiKey = process.env[MODEL_SETTINGS.apiKeyEnv];
  if (!apiKey) fail(`No API key. Copy .env.example to .env and set ${MODEL_SETTINGS.apiKeyEnv}, or run with --scripted (no AI).`);
  const client = createOpenRouterClient(apiKey);
  return { ...loadPromptSet(), mandoClient: client, kimiClient: client, videos: loadVideoTools(client) };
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

  let agents: Agents;
  try {
    agents = args.scripted ? scriptedAgents() : realAgents();
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }

  const store = fileStore(join(REPO_ROOT, SERVER_SETTINGS.savePath));
  let saved;
  try {
    saved = args.fresh ? null : store.load();
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  let live;
  try {
    live = isLive({ posting, scripted: args.scripted, speed: args.speed, saved });
    if (live) readKeys(process.env); // a missing key is better found now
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
  const pastStore = pastFile(join(REPO_ROOT, SERVER_SETTINGS.pastPath), console.log);
  let videoTrouble = "";
  const game = openGame(saved, agents, fresh ? [] : pastStore.load(saved.run.world), {
    instagram: { working: (worldTime) => uploader?.working(worldTime) ?? false, outcome: (video) => uploader?.outcome(video) ?? null },
    onPosted: (video) => {
      videoTrouble = "";
      if (args.videos || (!args.scripted && game.speed() === "realTime")) videos?.add(video);
    },
    // Tried again at every step, so a lasting problem is only said once.
    onVideoTrouble: ({ reason }) => {
      if (reason !== videoTrouble) console.log(reason);
      videoTrouble = reason;
    },
  });
  if (args.speed !== null) game.setSpeed(args.speed);
  // The port is taken before a new game is saved, so a failed start (port in use) never replaces the old save.
  let viewers: Awaited<ReturnType<typeof startViewerServer>>;
  try {
    viewers = await startViewerServer({
      port: args.port,
      hello: game.hello,
      // Every viewer sees the new speed at once, not only at the next step (which may be minutes away in real time, or never while paused).
      onSetSpeed: (speed) => {
        const update = game.setSpeed(speed);
        if (update !== null) viewers.broadcast(update);
      },
    });
  } catch (error) {
    fail(`Couldn't listen for viewers on port ${args.port} (${error instanceof Error ? error.message : String(error)}). Is the server already running? Use --port to pick another.`);
  }
  if (fresh) {
    pastStore.save(game.past());
    store.startOver(game.saved());
    console.log(`New game at ${toSydneyTime(game.world().time).label} Sydney time, seed ${seed}. (Any old save is kept as ${SERVER_SETTINGS.savePath}.bak.)`);
  } else {
    console.log(`Carrying on the saved game at ${toSydneyTime(game.world().time).label} Sydney time.`);
  }
  const gap = howFarFromRealTime(game.world().time, game.speed(), Date.now());
  if (gap !== null) console.log(gap);
  console.log(`Speed: ${game.speed()}. ${args.scripted ? "Scripted agents (no AI)." : `AI: ${MODEL_SETTINGS.model}.`}`);
  console.log(`Viewers: ws://${viewers.host}:${viewers.port}/  (Ctrl+C saves and stops.)`);

  // Opened only now, with the port taken, so starting the server twice doesn't make the same videos twice.
  const { folder, waitsMs, longestMs, graceMs } = SERVER_SETTINGS.video;
  const makesVideos = !live && (args.videos || !args.scripted);
  const make = runVideoMaker({ longestMs, graceMs, program: VIDEO_PROGRAM });
  const videos = makesVideos ? openVideoQueue({ folder: join(REPO_ROOT, folder), make, waitsMs, say: console.log }) : null;
  const uploader = openInstagram({ world: game.world(), keys: () => readKeys(process.env), root: REPO_ROOT, settings: SERVER_SETTINGS.instagram, make, say: console.log });
  console.log(live ? "LIVE: his videos go to the real Instagram." : "Practice: nothing is posted anywhere.");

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
    stepMs: args.stepMs,
    save: () => {
      saveAll(game, pastStore, store);
      uploader?.send(game.world().content.live?.goingUp ?? []); // only once it's saved
    },
    onUpdate: (update) => {
      viewers.broadcast(update);
      const time = toSydneyTime(update.state.time).label;
      for (const entry of update.log) console.log(`${time}  ${describe(entry)}`);
    },
  });

  saveAll(game, pastStore, store);
  await videos?.stop();
  await uploader?.stop();
  await viewers.close();
  console.log(`Saved at ${toSydneyTime(game.world().time).label}. Start again to carry on.`);
}

await main();
