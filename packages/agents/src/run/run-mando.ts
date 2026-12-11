// Run Mando as an AI agent and print everything: `npm run mando`.
//
//   npm run mando                      a 24-hour game day in fast-forward (needs a key and prompts/mando.md)
//   npm run mando -- --hours 6         a shorter run
//   npm run mando -- --show-prompt     print the prompt he'd get right now, filled in from prompts/mando.md, and stop (no key needed)
//
// The key comes from OPENROUTER_API_KEY, or a .env file at the repo root (see .env.example).

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { WorldState } from "@kimi-mando/shared";
import { createWorld, toSydneyTime } from "@kimi-mando/sim";
import { createOpenRouterClient } from "../ai/client";
import { eventForLog } from "../brain/describe-event";
import type { TurnRecord } from "../brain/mando-turn";
import { runMando } from "../brain/run-day";
import { MODEL_SETTINGS } from "../config/model";
import { AGENT_SETTINGS } from "../config/settings";
import { EMPTY_MEMORY } from "../memory/short-term";
import { mandoPromptValues } from "../perception/mando-view";
import { buildMandoPrompt } from "../prompt/build-prompt";
import { loadPrompt } from "../prompt/load-prompt";
import { parsePromptFile, type PromptFile } from "../prompt/prompt-file";

/** Start: Wednesday 16 December 2026, 07:00 Sydney time, as in the sim demo. */
const START = Date.parse("2026-12-15T20:00:00Z");
const DEFAULT_HOURS = 24;
const ENV_FILE = fileURLToPath(new URL("../../../../.env", import.meta.url));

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

/** Reads and checks prompts/mando.md, or stops with a message saying what to fix. */
function mandoPromptFile(): PromptFile {
  try {
    return parsePromptFile(loadPrompt("mando"));
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}

const time = (world: WorldState) => toSydneyTime(world.time).label;

function printTurn(record: TurnRecord): void {
  console.log(`\n${toSydneyTime(record.at).label}  [${record.trigger}]`);
  if (record.thought !== null) console.log(`  (thinks) ${record.thought}`);
  if (record.speech) console.log(`  says: "${record.speech}"`);
  const action = record.action === null ? "nothing" : `${record.action.action}${record.action.minutes ? ` ${record.action.minutes} min` : ""}`;
  switch (record.outcome) {
    case "started":
      console.log(`  does: ${action}`);
      break;
    case "rejected":
      console.log(`  tries: ${action}, but can't: ${record.reason}`);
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

  if (args.includes("--show-prompt")) {
    const values = mandoPromptValues(world, EMPTY_MEMORY, { heard: null, talkAllowed: true, lastRejection: null }, AGENT_SETTINGS.needsDisplay);
    const prompt = buildMandoPrompt(mandoPromptFile(), values);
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

  const prompt = mandoPromptFile();

  const hours = hoursArgument(args);
  console.log(`Running Mando for ${hours} game hours on ${MODEL_SETTINGS.model} (fast-forward).`);
  const result = await runMando(world, {
    minutes: hours * 60,
    client: createOpenRouterClient(apiKey),
    prompt,
    onTurn: (record) => printTurn(record),
    onEvent: (event, w) => console.log(`${time(w)}  · ${eventForLog(event)}`),
  });

  const end = result.world;
  console.log(
    `\nDone: ${result.turns} AI calls. Coins ${end.coins}, followers ${end.content.followers}, fridge ${end.apartment.fridge.meals}.`,
  );
}

await main();
