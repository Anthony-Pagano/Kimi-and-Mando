// Mando in his cloud while he's out, played through the director on the real
// apartment: there's only ever one of him, and the cloud is only there while
// he's out at something it has a scene for.

import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const { time } = morning;
const apartment = createApartment(VISUALS);

/** A world where he's at something that takes `seconds` here, from now or `gone` seconds ago. Infinity: time stands still. */
function world(location: MandoLocation, action: MandoActionName | null, { seconds = 60, gone = 0 } = {}) {
  const pace = HOUR / (seconds * 1000);
  const startedAt = time - gone * 1000 * pace;
  const state: WorldState = { ...morning, mando: { ...morning.mando, location, activity: action && { action, startedAt, endsAt: startedAt + HOUR } }, kimi: { ...morning.kimi, activity: null } };
  return { state, log: [] as LogEntry[], pace, until: startedAt + HOUR };
}
const page = (): Director => createDirector(apartment, VISUALS, { random: () => 0.5 });
/** Plays `seconds`, and says when the cloud came and went and when he did. He may never be in both places. */
function run(director: Director, seconds: number): { cloud: number[]; him: number[] } {
  const seen = { cloud: [] as number[], him: [] as number[] };
  for (let t = 0; t < seconds; t += FRAME) {
    const before = { cloud: director.cloud.there, him: director.mando.root.visible };
    director.tick(FRAME);
    expect(director.cloud.there && director.mando.root.visible, `both at once, ${t.toFixed(2)} s in`).toBe(false);
    if (director.cloud.there !== before.cloud) seen.cloud.push(t);
    if (director.mando.root.visible !== before.him) seen.him.push(t);
  }
  return seen;
}
const AT_HOME = world("livingArea", "watchTv");

describe("the cloud he's in while he's out", () => {
  it("comes once he has gone out of the door to work, and is gone before he's back in", () => {
    const director = page();
    director.apply(AT_HOME);
    run(director, 2);
    director.apply(world("away", "workShift", { seconds: 40 }));
    const out = run(director, 39);
    expect(out.him).toHaveLength(1);
    expect(out.cloud).toHaveLength(2);
    expect(out.cloud[0]!).toBeGreaterThan(out.him[0]! + VISUALS.cloud.comesAfter - 0.1);
    // It leaves by itself, ahead of the world.
    expect(out.cloud[1]!).toBeGreaterThan(36);
    director.apply(AT_HOME);
    // The way is clear, so he's at the door at once.
    expect(director.mando.root.visible).toBe(true);
    expect(run(director, 3)).toEqual({ cloud: [], him: [] });
  }, 60_000);

  it("goes first if he's wanted home before its time, and he waits outside for it", () => {
    for (const next of [world("bedroom", "sleep"), world("livingArea", null), world("kitchen", "cookMeal", { seconds: 5 })]) {
      const director = page();
      director.apply(world("away", "workShift", { gone: 20 }));
      run(director, 5);
      expect(director.cloud.there).toBe(true);
      // The jump itself, with no frame between.
      director.apply(next);
      expect(director.cloud.there && director.mando.root.visible).toBe(false);
      const { cloud, him } = run(director, 12);
      expect(cloud[0]!).toBeLessThan(VISUALS.cloud.goes + 0.1);
      expect(him[0]!).toBeGreaterThanOrEqual(cloud[0]!);
      expect(him[0]!).toBeLessThan(1);
    }
  }, 60_000);

  it("is there at once on a page opened in the middle of a shift, and stays through a reconnection", () => {
    const director = page();
    const shift = world("away", "workShift", { gone: 20 });
    director.apply(shift);
    director.tick(FRAME);
    expect(director.cloud.there).toBe(true);
    director.catchUp([]);
    director.apply(shift);
    expect(run(director, 5)).toEqual({ cloud: [], him: [] });
  }, 60_000);

  it("doesn't come for a shift that's as good as over, as in fast-forward", () => {
    const director = page();
    director.apply(AT_HOME);
    run(director, 2);
    director.apply(world("away", "workShift", { seconds: 9 }));
    expect(run(director, 9).cloud).toEqual([]);
    // Nor on a page opened right at the end of one.
    const late = page();
    late.apply(world("away", "workShift", { gone: 58 }));
    expect(run(late, 2).cloud).toEqual([]);
  }, 60_000);

  it("isn't there for shopping, which has no scene yet", () => {
    const director = page();
    director.apply(world("away", "groceryRun", { gone: 10 }));
    expect(run(director, 20).cloud).toEqual([]);
  }, 60_000);

  it("keeps him at it, with a gag now and then, for as long as time stands still", () => {
    const director = page();
    director.apply({ ...world("away", "workShift", { gone: 20 }), pace: 0 });
    const gags = new Set<string>();
    for (let t = 0; t < 120; t += FRAME) {
      director.tick(FRAME);
      if (director.gag?.who === "mando") gags.add(director.gag.name);
    }
    expect(gags).toEqual(new Set(Object.keys(VISUALS.cloud.scenes.workShift!.gags)));
  }, 60_000);

  it("lets him finish his gag through a line, but starts none while it's on", () => {
    const director = page();
    director.apply({ ...world("away", "workShift", { gone: 20 }), pace: 0 });
    for (let t = 0; t < 30 && !director.gag; t += FRAME) director.tick(FRAME);
    const { name } = director.gag!;
    const { seconds } = VISUALS.cloud.scenes.workShift!.gags[name]!;
    director.hear("kimi", 40);
    let lasted = 0;
    for (; director.gag?.name === name; lasted += FRAME) director.tick(FRAME);
    expect(lasted).toBeCloseTo(seconds, 0);
    for (let t = lasted; t < 39; t += FRAME) {
      director.tick(FRAME);
      expect(director.gag, `${t.toFixed(2)} s into the line`).toBeNull();
    }
  }, 60_000);
});
