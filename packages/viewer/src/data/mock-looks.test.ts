// The made-up day plays long enough for each look to be seen: every action
// of Mando's that moves through stops or parts gets to its last one before
// the next action replaces it. Played through the real display clock, as the
// page does, with the day's own beat lengths.

import { KIMI_ACTIONS, type EpochMs } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { createDirector } from "../characters/director";
import { fractionDone } from "../characters/look-now";
import { createApartment } from "../scene/apartment";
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
    expect(checked.sort()).toEqual(["deepClean", "eatInstantNoodles", "orderTakeout", "searchForItem", "searchForItem"]);
  });

  it("gives him time to settle at every stop and every spot, not just walk between them", () => {
    const source = createMockSource({
      script: MOCK_DAY,
      firstMidnight: Date.parse(VISUALS.mock.firstMidnight),
      beatIntervalMs: VISUALS.mock.secondsPerBeat * 1000,
    });
    // Painting the TV's picture would be most of the work, and nobody's watching.
    const visuals = { ...VISUALS, pictures: { ...VISUALS.pictures, perSecond: 0.01 } };
    const director = createDirector(createApartment(visuals), visuals, { random: () => 0.5 });
    let shown: WorldUpdate | null = null;
    source.subscribe((update) => {
      shown = update;
      director.apply(update);
    });
    source.start();
    const { spots, mando } = VISUALS.characters;
    /** Each of Kimi's actions (and when it began): whether she got to its last part, at its place. */
    const kimiFinished = new Map<string, boolean>();
    const { kimiSpots, kimi } = VISUALS.characters;
    /** Seconds settled, by action (and when it began) and spot. */
    const settled = new Map<string, number>();
    /** Seconds Kimi has been at the front door with nothing else to do; and that and her mood, each time he came home. */
    let atDoor = 0;
    const homecomings: { waited: number; mood: string }[] = [];
    let out = false;
    const step = 1 / 5;
    // Its beats, and the wait before the first: the last beat plays to its end too.
    const daySeconds = MOCK_DAY.reduce((sum, beat) => sum + (beat.realSeconds ?? VISUALS.mock.secondsPerBeat), VISUALS.mock.secondsPerBeat);
    for (let time = 0; time < daySeconds; time += step) {
      vi.advanceTimersByTime(step * 1000);
      director.tick(step);
      const hers = shown!.state.kimi.activity;
      const home = shown!.state.mando.location !== "away";
      if (out && home) homecomings.push({ waited: atDoor, mood: director.moods.kimi });
      out = !home;
      const { at: door } = kimiSpots.atFrontDoor;
      atDoor = !hers && Math.hypot(director.kimi.root.position.x - door[0], director.kimi.root.position.z - door[1]) < 0.1 ? atDoor + step : 0;
      if (hers) {
        const key = `${hers.action} ${hers.startedAt}`;
        const last = kimi.looks[hers.action].stages.at(-1)!;
        const { x, z } = director.kimi.root.position;
        // Her last part, at a spot of hers: there she works within half a metre of it. Other parts have no one place to check.
        const there = last.at in kimiSpots
          ? Math.hypot(x - kimiSpots[last.at as keyof typeof kimiSpots].at[0], z - kimiSpots[last.at as keyof typeof kimiSpots].at[1]) < 0.5
          : true;
        kimiFinished.set(key, (kimiFinished.get(key) ?? false) || there);
      }
      const activity = shown!.state.mando.activity;
      if (!activity) continue;
      const look = mando.looks[activity.action];
      if (typeof look.where !== "object") continue;
      const { location } = shown!.state.mando;
      const only = "spots" in look.where && location !== "away" ? look.where.spots[location] : undefined;
      const stops = "route" in look.where ? look.where.route.map((stop) => stop.spot) : only ? [only] : [];
      const { x, z } = director.mando.root.position;
      for (const stop of stops) {
        const key = `${activity.action} ${stop} ${activity.startedAt}`;
        const there = director.mandoClip !== "walk" && Math.hypot(x - spots[stop].at[0], z - spots[stop].at[1]) < 0.05;
        // A stop he never reaches counts too, as no time at all.
        settled.set(key, (settled.get(key) ?? 0) + (there ? step : 0));
      }
    }
    source.stop();
    const tooShort = [...settled].filter(([, seconds]) => seconds < 5).map(([key, seconds]) => `${key}: ${seconds.toFixed(1)} s`);
    expect(tooShort).toEqual([]);
    // Back from his shift, he finds her waiting at the door, and glad to see him.
    expect(homecomings).toHaveLength(1);
    expect(homecomings[0]!.waited).toBeGreaterThan(2);
    expect(homecomings[0]!.mood).toBe("calm");
    expect([...kimiFinished].filter(([, done]) => !done)).toEqual([]);
    expect(new Set([...kimiFinished.keys()].map((key) => key.split(" ")[0])).size).toBe(KIMI_ACTIONS.length - 1); // all but waiting
    // Four stops of the clean and three for each search, at least.
    expect(settled.size).toBeGreaterThan(10);
  }, 60_000);
});
