// The world server: `npm run server -- [--new] [--speed realTime|fastForward|paused] [--seed N] [--port N] [--data FOLDER] [--scripted] [--controls] [--open] [--dollars-a-day N] [--step-ms N]`.
//
// It carries on the saved game (data/game.json), or starts a new one at the
// current time. It steps the world at its speed, saves after every step, and
// streams everything to the viewers (docs/design/server-protocol.md). Ctrl+C
// saves and stops; starting again carries on where it stopped.

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createOpenRouterClient, eventForLog, loadPromptSet, MODEL_SETTINGS } from "@kimi-mando/agents";
import type { LogEntry, Speed } from "@kimi-mando/shared";
import { createWorld, DIALS, toSydneyTime } from "@kimi-mando/sim";
import { parseServerArgs } from "./args";
import { newGame, openGame, type Agents } from "./game";
import { howFarFromRealTime, runGame } from "./pace";
import { loadPage } from "./page";
import { pastFile, saveAll } from "./past-store";
import { scriptedAgents } from "./scripted";
import { SERVER_SETTINGS } from "./settings";
import { openSpending, type Spending } from "./spending";
import { fileStore } from "./store";
import { startViewerServer } from "./viewers";

const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const ENV_FILE = join(REPO_ROOT, ".env");
const TICK_MS = DIALS.time.tickMinutes * 60_000;

/** Stops with a message. Never includes the API key: no message here is built from it. */
function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function realAgents(spending: Spending): Agents {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const apiKey = process.env[MODEL_SETTINGS.apiKeyEnv];
  if (!apiKey) fail(`No API key. Copy .env.example to .env and set ${MODEL_SETTINGS.apiKeyEnv}, or run with --scripted (no AI).`);
  const client = createOpenRouterClient(apiKey, fetch, spending.add);
  return { ...loadPromptSet(), mandoClient: client, kimiClient: client };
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
  try {
    if (!args.scripted) {
      const { spendingFile, assumedDollarsPerReply } = SERVER_SETTINGS;
      spending = openSpending({ path: join(data, spendingFile), dollarsPerDay: args.dollarsPerDay, assumedDollarsPerReply, now: Date.now });
    }
    agents = spending === null ? scriptedAgents() : realAgents(spending);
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
  const fresh = saved === null;
  let seed = 0;
  if (saved === null) {
    const now = Math.floor(Date.now() / TICK_MS) * TICK_MS;
    seed = args.seed ?? Math.floor(Math.random() * 2 ** 31);
    saved = newGame(createWorld(now), seed, args.speed ?? "realTime");
  }

  // The last game day for viewers. A new game has none: the old one's is another world.
  const pastStore = pastFile(join(data, SERVER_SETTINGS.pastFile), console.log);
  const game = openGame(saved, agents, fresh ? [] : pastStore.load(saved.run.world));
  if (args.speed !== null) game.setSpeed(args.speed);
  const page = loadPage(join(REPO_ROOT, SERVER_SETTINGS.pagePath));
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
      // Without --controls nobody watching can change the speed.
      ...(args.controls ? { onSetSpeed: changeSpeed } : {}),
    });
  } catch (error) {
    fail(`Couldn't listen for viewers on port ${args.port} (${error instanceof Error ? error.message : String(error)}). Is the server already running? Use --port to pick another.`);
  }
  if (fresh) {
    pastStore.save(game.past());
    store.startOver(game.saved());
    console.log(`New game at ${toSydneyTime(game.world().time).label} Sydney time, seed ${seed}. (Any old save is kept as ${savePath}.bak.)`);
  } else {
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
    save: () => saveAll(game, pastStore, store),
    onUpdate: (update) => {
      viewers.broadcast(update);
      const time = toSydneyTime(update.state.time).label;
      for (const entry of update.log) console.log(`${time}  ${describe(entry)}`);
    },
  });

  saveAll(game, pastStore, store);
  await viewers.close();
  console.log(`Saved at ${toSydneyTime(game.world().time).label}. Start again to carry on.`);
}

await main();
