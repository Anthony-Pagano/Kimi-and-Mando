// Run Mando and Kimi as AI agents and print everything: `npm run live`.
//
//   npm run live                          a 24-hour game day in fast-forward (needs a key in .env)
//   npm run live -- --hours 6             a shorter run
//   npm run live -- --show-prompt mando   print the prompt Mando would get right now, and stop (no key needed)
//   npm run live -- --show-prompt kimi    the same for Kimi
//
// The key comes from OPENROUTER_API_KEY, or a .env file at the repo root (see .env.example).

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { WorldState } from "@kimi-mando/shared";
import { createWorld, toSydneyTime } from "@kimi-mando/sim";
import { createOpenRouterClient } from "../ai/client";
import { eventForLog } from "../brain/describe-event";
import type { TurnRecord } from "../brain/mando-turn";
import { runBoth, type Agent } from "../brain/run-both";
import { MODEL_SETTINGS } from "../config/model";
import { AGENT_SETTINGS } from "../config/settings";
import { EMPTY_MEMORY } from "../memory/short-term";
import { kimiPromptValues } from "../perception/kimi-view";
import { mandoPromptValues } from "../perception/mando-view";
import { buildPrompt } from "../prompt/build-prompt";
import { loadPrompt } from "../prompt/load-prompt";
import { KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, parsePromptFile, type PromptFile } from "../prompt/prompt-file";

/** Start: Wednesday 16 December 2026, 07:00 Sydney time, as in the sim demo. */
const START = Date.parse("2026-12-15T20:00:00Z");
const DEFAULT_HOURS = 24;
const ENV_FILE = fileURLToPath(new URL("../../../../.env", import.meta.url));
const NOTHING_HAPPENED = { heard: null, talkAllowed: true, lastRejection: null };

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function hoursArgument(args: readonly string[]): number {
  const index = args.indexOf("--hours");
  if (index === -1) return DEFAULT_HOURS;
  const hours = Number(args[index + 1]);
  if (!Number.isFinite(hours) || hours <= 0) fail("--hours needs a positive number, like --hours 6");
  return hours;
}

/** Reads and checks an agent's prompt file, or stops with a message saying what to fix. */
function promptFile(who: Agent): PromptFile {
  try {
    return parsePromptFile(loadPrompt(who), who === "mando" ? MANDO_PLACEHOLDERS : KIMI_PLACEHOLDERS);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}

const time = (world: WorldState) => toSydneyTime(world.time).label;

function printTurn(who: Agent, record: TurnRecord, world: WorldState): void {
  const name = who === "mando" ? "MANDO" : `KIMI (${world.kimi.points} points left)`;
  console.log(`\n${toSydneyTime(record.at).label}  ${name}  [${record.trigger}]`);
  if (record.thought !== null) console.log(`  (thinks) ${record.thought}`);
  if (record.speech) console.log(`  says: "${record.speech}"`);
  const chosen = record.action === null ? "nothing" : `${record.action.action}${record.action.minutes ? ` ${record.action.minutes} min` : ""}`;
  switch (record.outcome) {
    case "started":
      console.log(`  does: ${chosen}`);
      break;
    case "rejected":
      console.log(`  tries: ${chosen}, but can't: ${record.reason}`);
      break;
    case "invalid":
      console.log(`  (reply rejected) ${record.reason}`);
      break;
    case "failed":
      console.log(`  (AI call failed) ${record.reason}`);
      break;
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const world = createWorld(START);

  const showIndex = args.indexOf("--show-prompt");
  if (showIndex !== -1) {
    const who: Agent = args[showIndex + 1] === "kimi" ? "kimi" : "mando";
    const prompt =
      who === "mando"
        ? buildPrompt(promptFile("mando"), mandoPromptValues(world, EMPTY_MEMORY, NOTHING_HAPPENED, AGENT_SETTINGS.needsDisplay))
        : buildPrompt(promptFile("kimi"), kimiPromptValues(world, EMPTY_MEMORY, NOTHING_HAPPENED));
    console.log("===== SYSTEM MESSAGE (stable: cached) =====\n");
    console.log(prompt.system);
    console.log("\n===== USER MESSAGE (changes every turn) =====\n");
    console.log(prompt.user);
    return;
  }

  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const apiKey = process.env[MODEL_SETTINGS.apiKeyEnv];
  if (!apiKey) {
    fail(`No API key. Copy .env.example to .env and set ${MODEL_SETTINGS.apiKeyEnv}, or set it in your shell.`);
  }

  const mandoPrompt = promptFile("mando");
  const kimiPrompt = promptFile("kimi");
  const hours = hoursArgument(args);
  const client = createOpenRouterClient(apiKey);
  console.log(`Running Mando and Kimi for ${hours} game hours on ${MODEL_SETTINGS.model} (fast-forward).`);
  const result = await runBoth(world, {
    minutes: hours * 60,
    mandoClient: client,
    kimiClient: client,
    mandoPrompt,
    kimiPrompt,
    onTurn: printTurn,
    onEvent: (event, w) => console.log(`${time(w)}  · ${eventForLog(event)}`),
  });

  const end = result.world;
  console.log(
    `\nDone: ${result.turns} AI calls. Coins ${end.coins}, followers ${end.content.followers}, fridge ${end.apartment.fridge.meals}, Kimi's points ${end.kimi.points}.`,
  );
}

await main();
