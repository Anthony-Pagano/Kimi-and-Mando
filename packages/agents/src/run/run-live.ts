// Run Mando and Kimi as AI agents and print everything: `npm run live`.
//
//   npm run live                          a 24-hour game day in fast-forward (needs a key in .env)
//   npm run live -- --hours 6             a shorter run
//   npm run live -- --seed 1234           repeat the world's dice from an earlier run (the AI replies still vary)
//   npm run live -- --show-prompt mando   print the prompt Mando would get right now, and stop (no key needed)
//   npm run live -- --show-prompt kimi    the same for Kimi
//
// The key comes from OPENROUTER_API_KEY, or a .env file at the repo root (see .env.example).
// Everything printed during a run is also saved to logs/, named by date, hours and seed.

import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { WorldState } from "@kimi-mando/shared";
import { createWorld, ruleBreaks, toSydneyTime } from "@kimi-mando/sim";
import { createOpenRouterClient } from "../ai/client";
import { eventForLog } from "../brain/describe-event";
import type { TurnRecord } from "../brain/mando-turn";
import type { ReflectionRecord } from "../brain/reflect";
import { runBoth, type Agent } from "../brain/run-both";
import { MODEL_SETTINGS } from "../config/model";
import { AGENT_SETTINGS } from "../config/settings";
import { loadVideoTools } from "../content/write-video";
import { loadInterestTools } from "../interests/interest-prompts";
import { openInBackground } from "../originality/word-table";
import { EMPTY_LONG_TERM } from "../memory/long-term";
import { EMPTY_MEMORY } from "../memory/short-term";
import { kimiPromptValues } from "../perception/kimi-view";
import { mandoPromptValues } from "../perception/mando-view";
import { buildPrompt } from "../prompt/build-prompt";
import { loadPrompt } from "../prompt/load-prompt";
import { KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, parsePromptFile, REFLECTION_PLACEHOLDERS, type PromptFile } from "../prompt/prompt-file";
import { createTavilySearch, type SearchCounter } from "../web/search";
import { diceFromSeed, diceOptions } from "./dice";
import { addRuleBreaks, countEvent, countReflection, countTurn, emptyStats, freshBreaks, summaryLines, type RunStats } from "./run-summary";

/** Start: Wednesday 16 December 2026, 07:00 Sydney time, as in the sim demo. */
const START = Date.parse("2026-12-15T20:00:00Z");
const DEFAULT_HOURS = 24;
const ENV_FILE = fileURLToPath(new URL("../../../../.env", import.meta.url));
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const LOGS_DIR = join(REPO_ROOT, "logs");
/** The most web searches in one run: about two game weeks' worth. The site has its own limit (packages/server). */
const MOST_SEARCHES = 50;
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

/** The seed for the world's dice: the one given, or a new one picked now (and printed, so the run can be repeated). */
function seedArgument(args: readonly string[]): number {
  const index = args.indexOf("--seed");
  if (index === -1) return Math.floor(Math.random() * 2 ** 31);
  const seed = Number(args[index + 1]);
  if (!Number.isSafeInteger(seed) || seed < 0 || seed >= 2 ** 32) fail("--seed needs a whole number from 0 to 4294967295, like --seed 1234");
  return seed;
}

type PromptName = "mando" | "kimi" | "reflection-mando" | "reflection-kimi";
const PLACEHOLDERS_FOR: Readonly<Record<PromptName, readonly string[]>> = {
  mando: MANDO_PLACEHOLDERS,
  kimi: KIMI_PLACEHOLDERS,
  "reflection-mando": REFLECTION_PLACEHOLDERS,
  "reflection-kimi": REFLECTION_PLACEHOLDERS,
};

/** Reads and checks a prompt file, or stops with a message saying what to fix. */
function promptFile(name: PromptName): PromptFile {
  try {
    return parsePromptFile(loadPrompt(name), PLACEHOLDERS_FOR[name]);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}

/** A short fingerprint of a prompt file, so a log says exactly which version of the prompt it ran with. */
const fingerprint = (name: PromptName) => createHash("sha256").update(loadPrompt(name)).digest("hex").slice(0, 8);

/** A weekly reflection as a log line. */
function reflectionLine(record: ReflectionRecord, w: WorldState): string {
  const who = record.who.toUpperCase();
  if (record.text !== null) return `${time(w)}  ${who} looks back on week ${record.week}: "${record.text}"`;
  return `${time(w)}  ${who}'s reflection on week ${record.week} wasn't saved (${record.outcome}): ${record.reason ?? ""}`;
}

/** logs/2026-12-11-143005-24h-seed1234.log, stamped with the real (local) time the run started. */
function logPath(hours: number, seed: number): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  return join(LOGS_DIR, `${stamp}-${hours}h-seed${seed}.log`);
}

function countSearches(): SearchCounter {
  let made = 0;
  return { left: () => made < MOST_SEARCHES, add: () => void made++ };
}

const time = (world: WorldState) => toSydneyTime(world.time).label;

function turnLines(who: Agent, record: TurnRecord, world: WorldState): string[] {
  const name = who === "mando" ? "MANDO" : `KIMI (${world.kimi.points} points left)`;
  const lines = [`\n${toSydneyTime(record.at).label}  ${name}  [${record.trigger}]`];
  if (record.thought !== null) lines.push(`  (thinks) ${record.thought}`);
  if (record.speech) lines.push(`  says: "${record.speech}"`);
  const chosen = record.action === null ? "nothing" : `${record.action.action}${record.action.minutes ? ` ${record.action.minutes} min` : ""}${record.action.topic ? ` "${record.action.topic}"` : ""}${record.action.about ? ` (${record.action.about})` : ""}`;
  switch (record.outcome) {
    case "started":
      lines.push(`  does: ${chosen}`);
      break;
    case "rejected":
      lines.push(`  tries: ${chosen}, but can't: ${record.reason}`);
      break;
    case "invalid":
      lines.push(`  (reply rejected) ${record.reason}`);
      break;
    case "failed":
      lines.push(`  (AI call failed) ${record.reason}`);
      break;
  }
  return lines;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const world = createWorld(START);

  const showIndex = args.indexOf("--show-prompt");
  if (showIndex !== -1) {
    const who: Agent = args[showIndex + 1] === "kimi" ? "kimi" : "mando";
    const prompt =
      who === "mando"
        ? buildPrompt(promptFile("mando"), mandoPromptValues(world, EMPTY_MEMORY, EMPTY_LONG_TERM, NOTHING_HAPPENED, AGENT_SETTINGS.needsDisplay))
        : buildPrompt(promptFile("kimi"), kimiPromptValues(world, EMPTY_MEMORY, EMPTY_LONG_TERM, NOTHING_HAPPENED));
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
  const mandoReflectionPrompt = promptFile("reflection-mando");
  const kimiReflectionPrompt = promptFile("reflection-kimi");
  const hours = hoursArgument(args);
  const seed = seedArgument(args);
  const client = createOpenRouterClient(apiKey);

  const searchKey = process.env.TAVILY_API_KEY;

  mkdirSync(LOGS_DIR, { recursive: true });
  const logFile = logPath(hours, seed);
  /** Prints a line and saves it to the log. */
  const say = (line: string) => {
    console.log(line);
    appendFileSync(logFile, `${line}\n`);
  };

  say(`Running Mando and Kimi for ${hours} game hours on ${MODEL_SETTINGS.model} (fast-forward).`);
  say(`Seed ${seed}: it fixes the world's dice (posting, finding things, Kimi's check-ins, the week's luck), not what the AI says.`);
  say(
    `Prompts: mando.md ${fingerprint("mando")}, kimi.md ${fingerprint("kimi")}, ` +
      `reflection-mando.md ${fingerprint("reflection-mando")}, reflection-kimi.md ${fingerprint("reflection-kimi")}.`,
  );
  say(`Repeat with: npm run live -- --hours ${hours} --seed ${seed}`);
  say(`Log: ${relative(REPO_ROOT, logFile)}`);

  if (!searchKey) say("No TAVILY_API_KEY, so he can't look things up.");

  // Rule checks run after every tick and every turn. A break is printed (and counted) when it
  // first appears, not again on every check while it lasts, even as its numbers change.
  let stats: RunStats = emptyStats();
  let broken: ReadonlySet<string> = new Set();
  const checkRules = (w: WorldState) => {
    const now = ruleBreaks(w);
    const fresh = freshBreaks(broken, now);
    for (const b of fresh) say(`${time(w)}  !! RULE BROKEN: ${b.detail}`);
    stats = addRuleBreaks(stats, fresh);
    broken = new Set(now.map((b) => b.rule));
  };

  // Here it's worth waiting for: game days go by in minutes.
  const wordTable = openInBackground(join(REPO_ROOT, "data/word-table"), say);
  await wordTable.done;

  const startedAt = Date.now();
  const result = await runBoth(world, {
    minutes: hours * 60,
    mandoClient: client,
    kimiClient: client,
    mandoPrompt,
    kimiPrompt,
    mandoReflectionPrompt,
    kimiReflectionPrompt,
    videos: loadVideoTools(client, wordTable.originality),
    ...(searchKey ? { interests: loadInterestTools(client, createTavilySearch(searchKey, { counter: countSearches() })) } : {}),
    ...diceOptions(diceFromSeed(seed)),
    onTick: (w) => checkRules(w),
    onTurn: (who, record, w) => {
      for (const line of turnLines(who, record, w)) say(line);
      stats = countTurn(stats, who, record);
      checkRules(w);
    },
    onEvent: (event, w) => {
      say(`${time(w)}  · ${eventForLog(event)}`);
      stats = countEvent(stats, event);
    },
    onVideoTrouble: ({ reason }) => say(`      ${reason}`),
    onInterestTrouble: ({ reason }) => say(`      ${reason}`),
    onPosted: ({ list }) => {
      for (const { line } of list.shots) say(`      "${line}"`);
      say(`      ${list.caption}`);
    },
    onReflection: (record, w) => {
      say(reflectionLine(record, w));
      stats = countReflection(stats, record);
    },
  });

  say("\n===== SUMMARY =====");
  for (const line of summaryLines(stats, world, result.world, (Date.now() - startedAt) / 1000)) say(line);
}

await main();
