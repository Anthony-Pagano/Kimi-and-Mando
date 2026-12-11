// The made-up day plays long enough for each look to be seen: every action
// of Mando's that moves through stops or parts gets to its last one before
// the next action replaces it. Played through the real display clock, as the
// page does, with the day's own beat lengths.

import type { EpochMs } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { fractionDone } from "../characters/look-now";
import { createDisplayClock } from "./display-clock";
import type { WorldUpdate } from "./feed";
import { MOCK_DAY } from "./mock-script";
import { createMockSource } from "./mock-source";

/** How far into its last part an action must get, as a share of the whole action, to count as seen. */
const SEEN = 0.05;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** Where the last stop or part of a look starts, as a share of the action; null for a look that stays put. */
function lastPartStarts(look: (typeof VISUALS.characters.mando.looks)[keyof typeof VISUALS.characters.mando.looks]): number | null {
  if (typeof look.where === "object" && "route" in look.where) return (look.where.route.length - 1) / look.where.route.length;
  const phases = look.phases ?? [];
  return phases.length > 1 ? phases.at(-1)!.from : null;
}

describe("the made-up day", () => {
  it("lets every round and every action with parts reach its last part", () => {
    const source = createMockSource({
      script: MOCK_DAY,
      firstMidnight: Date.parse(VISUALS.mock.firstMidnight),
      beatIntervalMs: VISUALS.mock.secondsPerBeat * 1000,
    });
    const clock = createDisplayClock();
    // The furthest each action was shown, by when it started.
    const reached = new Map<EpochMs, { action: string; fraction: number }>();
    let shown: WorldUpdate | null = null;
    // The fake timers' clock, so each update is stamped when it really arrived.
    const measure = (): void => {
      const activity = shown?.state.mando.activity;
      const time = clock.now(Date.now());
      if (!activity || time === null) return;
      const fraction = fractionDone(activity, time, VISUALS.characters.actionProgressCap);
      const best = reached.get(activity.startedAt)?.fraction ?? 0;
      reached.set(activity.startedAt, { action: activity.action, fraction: Math.max(best, fraction) });
    };
    source.subscribe((update) => {
      measure(); // how far the shown time got just before this update arrived
      shown = update;
      clock.receive(update, Date.now());
    });
    source.start();
    // A whole day, a second at a time.
    const dayMs = MOCK_DAY.reduce((sum, beat) => sum + (beat.realSeconds ?? VISUALS.mock.secondsPerBeat) * 1000, 0);
    vi.advanceTimersByTime(dayMs + 1000);
    source.stop();

    const checked: string[] = [];
    for (const { action, fraction } of reached.values()) {
      const starts = lastPartStarts(VISUALS.characters.mando.looks[action as keyof typeof VISUALS.characters.mando.looks]);
      if (starts === null) continue;
      checked.push(action);
      // Not just touching it: some way into the last part, so it's seen.
      expect(fraction, action).toBeGreaterThan(starts + SEEN);
    }
    expect(checked.sort()).toEqual(["deepClean", "orderTakeout", "searchForItem", "searchForItem"]);
  });
});
