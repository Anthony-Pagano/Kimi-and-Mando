// The goodbye and the hello at the front door, played through the director on
// the real apartment: he picks up his work clothes, and Kimi sees him off and
// is there when he's back.

import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const { spots, kimiSpots, kimi: { door } } = VISUALS.characters;
const FRAME = 1 / 30;
const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const { time } = morning;
const DOORWAY = [5.42, 2.6] as const;

/** A world where he's at something that takes `seconds` here, from now or `gone` seconds ago. */
function world(location: MandoLocation, action: MandoActionName | null, { seconds = 60, gone = 0, laidOut = false, kimi = false }: { seconds?: number; gone?: number; laidOut?: boolean; kimi?: boolean } = {}) {
  const pace = HOUR / (seconds * 1000);
  const startedAt = time - gone * 1000 * pace;
  const state: WorldState = {
    ...morning,
    help: { ...morning.help, workStuffLaidOut: laidOut },
    mando: { ...morning.mando, location, activity: action && { action, startedAt, endsAt: startedAt + HOUR } },
    kimi: { ...morning.kimi, activity: kimi ? { action: "tidyApartment", startedAt: time, endsAt: time + HOUR, words: "" } : null },
  };
  return { state, log: [] as LogEntry[], pace, until: startedAt + HOUR };
}
function run(director: Director, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += FRAME) {
    director.tick(FRAME);
    each?.();
  }
}
const apartment = createApartment(VISUALS);
function opened(update: ReturnType<typeof world>): Director {
  const director = createDirector(apartment, VISUALS, { random: () => 0.5 });
  director.apply(update);
  run(director, 2);
  return director;
}
const clothesLie = (director: Director): boolean => {
  const clothes = director.group.getObjectByName("workClothes");
  return clothes !== undefined && clothes.visible;
};
const distance = (a: { x: number; z: number }, [x, z]: readonly [number, number]): number => Math.hypot(a.x - x, a.z - z);
/** How far she's turned from facing him, in degrees. */
const turnedFromHim = ({ mando, kimi }: Director): number => {
  const wanted = Math.atan2(mando.root.position.x - kimi.root.position.x, mando.root.position.z - kimi.root.position.z);
  const turn = wanted - kimi.root.rotation.y;
  return Math.abs((Math.atan2(Math.sin(turn), Math.cos(turn)) * 180) / Math.PI);
};
const feeling = (mood: string): LogEntry =>
  ({ kind: "mind", mind: { at: 1, who: "kimi", response: { thought: "…", speech: "", action: "wait", mood }, trigger: "heartbeat", outcome: "started", reason: null, words: null } }) as never;

describe("his work clothes by the door", () => {
  it("stay until he has bent down for them on his way to work, and then go with him", () => {
    const director = opened(world("livingArea", "watchTv", { laidOut: true }));
    expect(clothesLie(director)).toBe(true);
    director.apply(world("away", "workShift"));
    let bent = 0;
    run(director, 12, () => {
      if (!director.mando.root.visible) return;
      const near = distance(director.mando.root.position, spots.workClothes.at);
      if (clothesLie(director) && near < 0.05 && director.mandoClip === "search") bent += FRAME;
    });
    expect(bent).toBeGreaterThan(0.8);
    expect(clothesLie(director)).toBe(false);
    expect(director.mando.root.visible).toBe(false);
  });

  it("are never stopped for if they aren't there, or if there's no time to", () => {
    const passes = (laidOut: boolean, seconds: number): number => {
      const director = opened(world("livingArea", "watchTv", { laidOut }));
      director.apply(world("away", "workShift", { seconds }));
      let still = 0;
      run(director, 12, () => {
        if (director.mando.root.visible && director.mandoClip === "search") still += FRAME;
      });
      expect(clothesLie(director)).toBe(false);
      return still;
    };
    expect(passes(false, 60)).toBe(0);
    expect(passes(true, 10)).toBe(0);
    expect(passes(true, 60)).toBeGreaterThan(0.8);
  });
});

describe("Kimi at the front door", () => {
  it("sees him off: near the door, facing him, until a little after he's gone", () => {
    const director = opened(world("livingArea", "watchTv"));
    director.apply(world("away", "workShift"));
    let gone = 0;
    let [furthest, turned] = [0, 0];
    run(director, 20, () => {
      const away = distance(director.kimi.root.position, DOORWAY);
      if (director.mando.root.visible) {
        if (distance(director.mando.root.position, DOORWAY) < 0.6) [furthest, turned] = [Math.max(furthest, away), Math.max(turned, turnedFromHim(director))];
      } else {
        gone += FRAME;
        if (gone < door.staysAfter - 0.1) furthest = Math.max(furthest, away);
      }
    });
    expect(furthest).toBeLessThan(1.05);
    // (As he walks she looks a little ahead of him.)
    expect(turned).toBeLessThan(25);
    expect(distance(director.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeGreaterThan(0.5);
  });

  it("is there again for the last seconds before he's back, then goes beside him", () => {
    for (const action of ["workShift", "groceryRun"] as const) {
      const seconds = 40;
      const director = opened(world("away", action, { seconds }));
      run(director, seconds - 2 - door.waitsFor - 0.5);
      expect(distance(director.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeGreaterThan(0.3);
      run(director, door.waitsFor);
      expect(distance(director.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeLessThan(0.1);
      director.apply(world("livingArea", null));
      run(director, door.hello.seconds / 2);
      expect(distance(director.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeLessThan(0.1);
      run(director, 6);
      expect(distance(director.kimi.root.position, [director.mando.root.position.x, director.mando.root.position.z])).toBeLessThan(0.8);
    }
  });

  it("does her own work first, whether he's leaving or coming back", () => {
    const leaving = opened(world("livingArea", "watchTv"));
    leaving.apply(world("away", "workShift", { kimi: true }));
    let nearest = Infinity;
    run(leaving, 12, () => (nearest = Math.min(nearest, distance(leaving.kimi.root.position, kimiSpots.atFrontDoor.at))));
    expect(nearest).toBeGreaterThan(0.5);
    // Work that comes up while she's waiting takes her from the door at once.
    const waiting = opened(world("away", "workShift", { seconds: 10, gone: 6 }));
    expect(distance(waiting.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeLessThan(0.1);
    waiting.apply(world("away", "workShift", { seconds: 10, gone: 8, kimi: true }));
    run(waiting, 1);
    expect(distance(waiting.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeGreaterThan(0.5);
  });

  it("says hello by her mood: two hops, nothing, or turned half away", () => {
    const hello = (mood: string): { hops: number; turned: number } => {
      const director = opened(world("away", "workShift", { seconds: 10, gone: 6 }));
      director.apply({ ...world("away", "workShift", { seconds: 10, gone: 8 }), log: [feeling(mood)] });
      run(director, 1.5);
      director.apply(world("livingArea", null));
      const heights: number[] = [];
      let turned = 0;
      run(director, door.hello.seconds - 0.1, () => {
        director.kimi.root.updateMatrixWorld(true);
        heights.push(director.kimi.pieces.body!.matrixWorld.elements[13]!);
        turned = turnedFromHim(director);
      });
      const middle = (Math.max(...heights) + Math.min(...heights)) / 2;
      const hops = heights.filter((height, index) => index > 0 && heights[index - 1]! < middle && height >= middle).length;
      return { hops: Math.max(...heights) - Math.min(...heights) > 0.1 ? hops : 0, turned };
    };
    expect(hello("calm").hops).toBe(2);
    expect(hello("calm").turned).toBeLessThan(25);
    expect(hello("frustrated").hops).toBe(0);
    expect(hello("fed up").hops).toBe(0);
    expect(hello("fed up").turned).toBeGreaterThan(40);
  });
});
