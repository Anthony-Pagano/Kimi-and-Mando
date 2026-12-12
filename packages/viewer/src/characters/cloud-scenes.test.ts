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
import { placeholderMando } from "./load-mando";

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
  it("comes once he has gone out of the door to work, stays until the world has him home, and is gone before he's in", () => {
    const director = page();
    director.apply(AT_HOME);
    run(director, 2);
    director.apply(world("away", "workShift", { seconds: 40 }));
    // The shift is over after 40 seconds, but the world takes its time to say what he does next.
    const out = run(director, 55);
    expect(out.him).toHaveLength(1);
    expect(out.cloud).toHaveLength(1);
    expect(out.cloud[0]!).toBeGreaterThan(out.him[0]! + VISUALS.cloud.comesAfter - 0.1);
    director.apply(AT_HOME);
    const home = run(director, 3);
    expect(home.cloud).toHaveLength(1);
    expect(home.cloud[0]!).toBeLessThan(VISUALS.cloud.goes + 0.1);
    expect(home.him).toHaveLength(1);
    expect(home.him[0]! - home.cloud[0]!).toBeLessThan(0.1);
  }, 300_000);

  it("starts no gag once his time there is up, nor one that would go on past it", () => {
    const director = page();
    director.apply(world("away", "workShift", { seconds: 60, gone: 10 }));
    for (let t = 0; t < 120; t += FRAME) {
      director.tick(FRAME);
      if (t > 50) expect(director.gag, `${(t - 50).toFixed(2)} s late`).toBeNull();
    }
    expect(director.cloud.there).toBe(true);
  }, 300_000);

  it("has him nowhere near his place for a line until he's in, however the cloud goes", () => {
    const director = page();
    director.apply(world("away", "workShift", { gone: 20 }));
    run(director, 5);
    // Out there, and on his way out, a line is said before he's gone.
    expect(director.leavesIn("mando")).toBe(0);
    director.apply(world("livingArea", "talkToKimi"));
    for (let t = 0; t < 30 && !(director.mando.root.visible && director.inPlace("mando")); t += FRAME) {
      expect(director.inPlace("mando"), `${t.toFixed(2)} s in`).toBe(false);
      expect(director.leavesIn("mando"), `${t.toFixed(2)} s in`).toBe(Infinity);
      director.tick(FRAME);
    }
    expect(director.inPlace("mando")).toBe(true);
  }, 300_000);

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
  }, 300_000);

  it("is there at once on a page opened in the middle of a shift, and stays through a reconnection", () => {
    const director = page();
    const shift = world("away", "workShift", { gone: 20 });
    director.apply(shift);
    director.tick(FRAME);
    expect(director.cloud.there).toBe(true);
    director.catchUp([]);
    director.apply(shift);
    expect(run(director, 5)).toEqual({ cloud: [], him: [] });
  }, 300_000);

  it("doesn't come for a shift that's as good as over, as in fast-forward", () => {
    const director = page();
    director.apply(AT_HOME);
    run(director, 2);
    director.apply(world("away", "workShift", { seconds: 9 }));
    expect(run(director, 9).cloud).toEqual([]);
  }, 300_000);

  it("is there on a page opened at the very end of a shift, or after it: he's still out", () => {
    for (const gone of [58, 75]) {
      const director = page();
      director.apply(world("away", "workShift", { gone }));
      director.tick(FRAME);
      expect(director.cloud.there).toBe(true);
      expect(run(director, 5)).toEqual({ cloud: [], him: [] });
    }
  }, 300_000);

  it("stands still, with no gags in it or at home, for someone who asked for less motion, and goes by that at once", () => {
    let calm = true;
    const opened = (update: ReturnType<typeof world>): Director => {
      const director = createDirector(apartment, VISUALS, { random: () => 0.5, calm: () => calm });
      director.apply(update);
      return director;
    };
    const [out, home] = [opened(world("away", "workShift", { seconds: 600, gone: 20 })), opened(world("livingArea", "watchTv", { seconds: 600, gone: 20 }))];
    /** Every height the cloud was at, and the gags there were, in this many seconds. */
    const seen = (seconds: number) => {
      const [heights, gags] = [new Set<string>(), new Set<string>()];
      for (let t = 0; t < seconds; t += FRAME) {
        for (const director of [out, home]) {
          director.tick(FRAME);
          if (director.gag) gags.add(director.gag.who + (director === out ? " out" : " home"));
        }
        heights.add(out.cloud.scene.children.find((each) => each.type === "Group")!.position.y.toFixed(6));
      }
      return { heights: heights.size, gags };
    };
    expect(seen(40)).toEqual({ heights: 1, gags: new Set() });
    expect(out.cloud.there).toBe(true);
    calm = false;
    const lively = seen(40);
    expect(lively.heights).toBeGreaterThan(50);
    expect(lively.gags).toContain("mando out");
    expect([...lively.gags].some((each) => each.endsWith("home"))).toBe(true);
    // One that's on ends there and then.
    for (let t = 0; t < 60 && !out.gag; t += FRAME) out.tick(FRAME);
    expect(out.gag).not.toBeNull();
    calm = true;
    out.tick(FRAME);
    expect(out.gag).toBeNull();
  }, 300_000);

  it("leaves out a gag whose clip his model doesn't have", () => {
    const mando = placeholderMando(VISUALS);
    const gags = VISUALS.cloud.scenes.workShift!.gags;
    const missing = Object.keys(gags)[0]!;
    const without = { ...mando, clips: mando.clips.filter(({ name }) => name !== gags[missing]!.clip) };
    const director = createDirector(apartment, VISUALS, { random: () => 0.5, mando: without });
    director.apply(world("away", "workShift", { gone: 20 }));
    director.tick(FRAME);
    expect(director.cloud.gags).not.toContain(missing);
    expect(director.cloud.gags.length).toBeGreaterThan(0);
  });

  it("is another place when he goes from one straight to the other", () => {
    const director = page();
    const shows = (name: string): boolean => {
      let seen = false;
      director.cloud.scene.traverseVisible((thing) => void (seen ||= thing.name === name));
      return seen;
    };
    director.apply(world("away", "workShift", { gone: 20 }));
    run(director, 3);
    const shown = (): string[] => ["pizzaShop", "supermarket", "clothesShop", "arcade", "beachTrip"].filter(shows);
    expect(shown()).toEqual(["pizzaShop"]);
    director.apply(world("away", "groceryRun"));
    run(director, 10);
    expect(shown()).toEqual(["supermarket"]);
    director.apply(world("away", "shoppingSpree"));
    run(director, 10);
    expect(shown()).toEqual(["clothesShop"]);
    director.apply(world("away", "arcadeTrip"));
    run(director, 10);
    expect(shown()).toEqual(["arcade"]);
    director.apply(world("away", "beachTrip"));
    run(director, 10);
    expect(shown()).toEqual(["beachTrip"]);
  }, 300_000);

  it.each(["workShift", "groceryRun", "shoppingSpree", "arcadeTrip", "beachTrip"] as const)("keeps him at it (%s), with a gag now and then, for as long as time stands still", (action) => {
    const director = page();
    director.apply({ ...world("away", action, { gone: 20 }), pace: 0 });
    const gags = new Set<string>();
    for (let t = 0; t < 240; t += FRAME) {
      director.tick(FRAME);
      if (director.gag?.who === "mando") gags.add(director.gag.name);
    }
    expect(gags).toEqual(new Set(Object.keys(VISUALS.cloud.scenes[action]!.gags)));
  }, 300_000);

  it.each(["beachTrip", "shoppingSpree", "arcadeTrip"] as const)("simply isn't there while he's out at something with no scene (%s), and he comes home as ever", (action) => {
    // Only the pizza shop, whatever scenes there are by now.
    const { workShift } = VISUALS.cloud.scenes;
    const bare = { ...VISUALS, cloud: { ...VISUALS.cloud, scenes: { workShift } } };
    const director = createDirector(apartment, bare, { random: () => 0.5 });
    director.apply(world("away", action, { gone: 20 }));
    expect(run(director, 10)).toEqual({ cloud: [], him: [] });
    expect(director.mando.root.visible).toBe(false);
    director.apply(world("livingArea", null));
    expect(run(director, 5).cloud).toEqual([]);
    expect(director.mando.root.visible).toBe(true);
  }, 300_000);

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
  }, 300_000);
});
