// The options of `npm run server`. A bad value stops with a message saying what
// would work, never a guess.

import { SPEEDS, type Speed } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import { SERVER_SETTINGS } from "./settings";

export interface ServerArgs {
  /** Start a new game, replacing the save. */
  readonly fresh: boolean;
  /** The speed to run at; null keeps the saved game's (a new game runs in real time). */
  readonly speed: Speed | null;
  /** Seed for a new game's dice; null picks one at random. */
  readonly seed: number | null;
  readonly port: number;
  /** The folder the game is kept in, from the repo root. */
  readonly data: string;
  /** Scripted agents instead of the AI: free, for testing the viewer. */
  readonly scripted: boolean;
  /** Make every video he posts into a real one. Otherwise that's only done in real time with the AI, so a fast-forward doesn't leave days of filming behind. */
  readonly videos: boolean;
  /** Anyone watching may change the speed. Only for the author's own machine, never for a public site. */
  readonly controls: boolean;
  /** Listen to other computers too, not only this one. For a rented machine whose own front door does the secure connection (docs/hosting.md). */
  readonly open: boolean;
  /** The most the AI may cost in a day, in US dollars. Then the world waits for the next day. */
  readonly dollarsPerDay: number;
  /** At least this many real milliseconds between steps, so a fast-forward can be watched (0: no wait). */
  readonly stepMs: number;
}

const isSpeed = (value: string): value is Speed => (SPEEDS as readonly string[]).includes(value);

function wholeNumber(value: string | undefined, name: string, max: number): number {
  const n = Number(value);
  if (value === undefined || !Number.isSafeInteger(n) || n < 0 || n > max) throw new Error(`${name} needs a whole number from 0 to ${max}.`);
  return n;
}

function dollars(value: string | undefined, name: string, max: number): number {
  const n = Number(value);
  if (value === undefined || value.trim() === "" || !(n >= 0 && n <= max)) throw new Error(`${name} needs a number of US dollars from 0 to ${max}.`);
  return n;
}

export function parseServerArgs(args: readonly string[]): ServerArgs {
  let result: ServerArgs = { fresh: false, speed: null, seed: null, port: SERVER_SETTINGS.port, data: SERVER_SETTINGS.dataFolder, scripted: false, videos: false, controls: false, open: false, dollarsPerDay: SERVER_SETTINGS.dollarsPerDay, stepMs: DIALS.time.fastForwardMsPerTick };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--new") result = { ...result, fresh: true };
    else if (arg === "--scripted") result = { ...result, scripted: true };
    else if (arg === "--videos") result = { ...result, videos: true };
    else if (arg === "--controls") result = { ...result, controls: true };
    else if (arg === "--open") result = { ...result, open: true };
    else if (arg === "--speed") {
      const speed = args[++i];
      if (speed === undefined || !isSpeed(speed)) throw new Error(`--speed needs one of: ${SPEEDS.join(", ")}.`);
      result = { ...result, speed };
    } else if (arg === "--seed") result = { ...result, seed: wholeNumber(args[++i], "--seed", 2 ** 32 - 1) };
    else if (arg === "--port") result = { ...result, port: wholeNumber(args[++i], "--port", 65535) };
    else if (arg === "--dollars-a-day") result = { ...result, dollarsPerDay: dollars(args[++i], "--dollars-a-day", SERVER_SETTINGS.maxDollarsPerDay) };
    else if (arg === "--data") {
      const data = args[++i];
      if (data === undefined || data === "" || data.startsWith("--")) throw new Error("--data needs the name of a folder to keep the game in.");
      result = { ...result, data };
    } else if (arg === "--step-ms") result = { ...result, stepMs: wholeNumber(args[++i], "--step-ms", 60_000) };
    else throw new Error(`Unknown option ${String(arg)}. Options: --new, --speed <${SPEEDS.join("|")}>, --seed <n>, --port <n>, --data <folder>, --scripted, --videos, --controls, --open, --dollars-a-day <n>, --step-ms <n>.`);
  }
  // Together they'd let any stranger put the world in fast-forward, which spends the AI money.
  if (result.open && result.controls) throw new Error("--open can't be used with --controls: anyone on the internet could change the speed.");
  return result;
}
