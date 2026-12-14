// How fast the game moves (docs/design/premise-and-world.md): in real time a
// tick happens once the real clock reaches the world's next tick, so one game
// week takes one real week; in fast-forward the ticks don't wait; paused, there
// are none. A game that's behind real time (the server was off) catches up tick
// by tick without waiting, so nothing in the gap is skipped.

import type { Speed } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import type { Game, Update } from "./game";
import { SERVER_SETTINGS } from "./settings";
import type { SavedGame } from "./store";

const TICK_MS = DIALS.time.tickMinutes * 60_000;

/** Milliseconds to wait before the next step, or null while paused. */
export function nextStepDelay(at: { worldTime: number; begun: boolean }, speed: Speed, now: number): number | null {
  if (speed === "paused") return null;
  if (speed === "fastForward" || !at.begun) return 0;
  return Math.max(0, at.worldTime + TICK_MS - now);
}

/** A gap in words: minutes under an hour, hours under two days, otherwise days (rounded down). */
function gapInWords(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  return `${Math.floor(hours / 24)} days`;
}

/** For the console at startup: how far a real-time game is behind the clock (it catches up) or ahead of it (it waits). Null if it's on time or not in real time. */
export function howFarFromRealTime(worldTime: number, speed: Speed, now: number): string | null {
  if (speed !== "realTime") return null;
  if (now - worldTime > TICK_MS) return `${gapInWords(now - worldTime)} behind real time: catching up (every missed tick, with the AI).`;
  if (worldTime - now >= TICK_MS) return `${gapInWords(worldTime - now)} ahead of real time: waiting for the clock to catch up.`;
  return null;
}

export interface LoopDeps {
  now(): number;
  sleep(ms: number): Promise<void>;
  /** Checked before every step and wait; the loop ends once it's true. */
  stopped(): boolean;
  onUpdate(update: Update): void;
  save(game: SavedGame): void;
  /** At least this long (real milliseconds) between steps, so a fast-forward can be watched, and longer after a step with something to read in it. 0 or missing: no wait. */
  stepMs?: number;
  /** Whether the day's AI money is used up. The world then stands still, and catches up once there's money again. */
  outOfMoney?(): boolean;
  /** Called once each time the world begins to wait for money. */
  onHold?(): void;
  /** After a step where an AI call failed (a turn, or one for his videos): why, how long the loop now waits, and how many failed steps in a row. */
  onAiFailure?(reason: string, waitMs: number, streak: number): void;
}

/** Whether one of the step's AI turns failed; undefined if the step had no turns. */
function failedIn(update: Update): boolean | undefined {
  let sawTurn = false;
  for (const entry of update.log) {
    if (entry.kind !== "mind") continue;
    sawTurn = true;
    if (entry.mind.outcome === "failed") return true;
  }
  return sawTurn ? false : undefined;
}

/** How long reading an update's thoughts and lines takes, in real milliseconds: the viewer shows them one after the other. */
export function readingMs(update: Update): number {
  const { msPerBubble, msPerLetter } = DIALS.time.fastForwardReading;
  let ms = 0;
  for (const entry of update.log) {
    if (entry.kind !== "mind" || entry.mind.response === null) continue;
    const { thought, speech } = entry.mind.response;
    for (const text of [thought, speech]) if (text !== "") ms += msPerBubble + msPerLetter * text.length;
  }
  return ms;
}

/** Steps the game at its speed until stopped, saving after every step. */
export async function runGame(game: Game, deps: LoopDeps): Promise<void> {
  const { first, max } = SERVER_SETTINGS.aiFailureBackoffMs;
  let streak = 0; // steps in a row with a failed AI call
  let holding = false; // waiting for money
  while (!deps.stopped()) {
    const saved = game.saved();
    const delay = nextStepDelay({ worldTime: saved.run.world.time, begun: saved.run.begun }, game.speed(), deps.now());
    if (delay === null || delay > 0) {
      await deps.sleep(Math.min(delay ?? SERVER_SETTINGS.idleCheckMs, SERVER_SETTINGS.idleCheckMs));
      continue;
    }
    if (deps.outOfMoney?.()) {
      if (!holding) deps.onHold?.();
      holding = true;
      await deps.sleep(SERVER_SETTINGS.idleCheckMs);
      continue;
    }
    holding = false;
    const update = await game.step();
    deps.save(game.saved());
    deps.onUpdate(update);
    // A failing AI (rate limit, provider down) would otherwise be retried every
    // tick, as fast as fast-forward goes: back off, and start again from the
    // shortest wait once a turn succeeds.
    // His videos and what he looks up count too: they're tried again soon, and each try costs money or a search.
    const workTrouble = game.workTrouble();
    const failed = workTrouble !== null ? true : failedIn(update);
    if (failed === false) streak = 0;
    if (failed) {
      streak++;
      const backoff = Math.min(first * 2 ** (streak - 1), max);
      deps.onAiFailure?.(game.whyAiFailed() ?? workTrouble ?? "no reason given", backoff, streak);
      await deps.sleep(Math.max(deps.stepMs ?? 0, backoff));
      continue;
    }
    // Let everything else run before the next step: with agents that answer
    // instantly (scripted), the loop would otherwise never give Ctrl+C, viewer
    // messages or socket sends a turn.
    if (deps.stepMs) await deps.sleep(game.speed() === "fastForward" ? Math.max(deps.stepMs, readingMs(update)) : deps.stepMs);
    else await new Promise((resolve) => setImmediate(resolve));
  }
}
