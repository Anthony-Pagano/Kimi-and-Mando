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

export interface LoopDeps {
  now(): number;
  sleep(ms: number): Promise<void>;
  /** Checked before every step and wait; the loop ends once it's true. */
  stopped(): boolean;
  onUpdate(update: Update): void;
  save(game: SavedGame): void;
  /** At least this long (real milliseconds) between steps, so a fast-forward can be watched. 0 or missing: no wait. */
  stepMs?: number;
}

/** Steps the game at its speed until stopped, saving after every step. */
export async function runGame(game: Game, deps: LoopDeps): Promise<void> {
  while (!deps.stopped()) {
    const saved = game.saved();
    const delay = nextStepDelay({ worldTime: saved.run.world.time, begun: saved.run.begun }, game.speed(), deps.now());
    if (delay === null || delay > 0) {
      await deps.sleep(Math.min(delay ?? SERVER_SETTINGS.idleCheckMs, SERVER_SETTINGS.idleCheckMs));
      continue;
    }
    const update = await game.step();
    deps.save(game.saved());
    deps.onUpdate(update);
    // Let everything else run before the next step: with agents that answer
    // instantly (scripted), the loop would otherwise never give Ctrl+C, viewer
    // messages or socket sends a turn.
    if (deps.stepMs) await deps.sleep(deps.stepMs);
    else await new Promise((resolve) => setImmediate(resolve));
  }
}
