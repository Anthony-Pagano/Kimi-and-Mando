// The goodbye and the hello at the front door, played through the director on
// the real apartment: he picks up his work clothes, and Kimi sees him off and
// is there when he's back.

import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";
import { createKimi } from "./models";

const { spots, kimiSpots, kimi: { door }, mando: { headMiddle } } = VISUALS.characters;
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

  it("is at the door in time, wherever she has been wandering", () => {
    const seconds = 20;
    const late: string[] = [];
    for (let seed = 1; seed <= 24; seed++) {
      // Any numbers will do, as long as they're the same ones each time.
      let last = seed * 7919;
      const random = (): number => (last = (last * 16807) % 2147483647) / 2147483647;
      const director = createDirector(apartment, VISUALS, { random });
      director.apply(world("away", "workShift", { seconds: seconds + (seed % 10) }));
      run(director, seconds + (seed % 10) - 1);
      const away = distance(director.kimi.root.position, kimiSpots.atFrontDoor.at);
      if (away > 0.1) late.push(`${seed}: ${away.toFixed(1)} m`);
    }
    expect(late).toEqual([]);
  }, 300_000);

  it("goes on waiting while time stands still", () => {
    const director = opened(world("away", "workShift", { seconds: 10, gone: 4 }));
    run(director, 1);
    expect(distance(director.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeLessThan(0.1);
    const paused = { ...world("away", "workShift", { seconds: 10, gone: 7 }), pace: 0 };
    director.apply(paused);
    let furthest = 0;
    run(director, 15, () => (furthest = Math.max(furthest, distance(director.kimi.root.position, kimiSpots.atFrontDoor.at))));
    expect(furthest).toBeLessThan(0.1);
    // And her hello still comes once he's back.
    director.apply(world("livingArea", null));
    run(director, door.hello.seconds / 2);
    expect(distance(director.kimi.root.position, kimiSpots.atFrontDoor.at)).toBeLessThan(0.1);
  });

  it("has no hello for him if she wasn't at the door as he came", () => {
    // Back long before his time, as she's wandering; or as she's still on her way to the door.
    for (const onHerWay of [false, true]) {
      const director = opened(world("away", "workShift", { seconds: onHerWay ? 10 : 60 }));
      const toDoor = (): number => distance(director.kimi.root.position, kimiSpots.atFrontDoor.at);
      for (let t = 0; onHerWay && toDoor() > 1.5 && t < 10; t += FRAME) director.tick(FRAME);
      expect(toDoor()).toBeGreaterThan(1.4);
      director.apply(world("livingArea", null));
      let nearest = Infinity;
      run(director, 8, () => (nearest = Math.min(nearest, toDoor())));
      expect(nearest).toBeGreaterThan(0.1);
      expect(distance(director.kimi.root.position, [director.mando.root.position.x, director.mando.root.position.z])).toBeLessThan(0.8);
    }
  });

  it("keeps clear of his head as he walks past her hello, in every mood", () => {
    const [head, feet] = [new Vector3(), new Vector3()];
    for (const mood of ["calm", "frustrated", "fed up"]) {
      const director = opened(world("away", "workShift", { seconds: 10, gone: 4 }));
      director.apply({ ...world("away", "workShift", { seconds: 10, gone: 6 }), log: [feeling(mood)] });
      run(director, 3.5);
      const { body } = director.kimi.pieces;
      const rest = createKimi(VISUALS).pieces.body!.position;
      director.apply(world("livingArea", null));
      let touching = 0;
      run(director, 6, () => {
        // Where her feet would be, her hops counted in.
        feet.copy(body!.position).sub(rest).applyEuler(director.kimi.root.rotation).add(director.kimi.root.position);
        director.mando.pieces.head!.localToWorld(head.set(0, headMiddle, 0));
        const hers = new Box3(new Vector3(-0.1, 0.03, -0.1).add(feet), new Vector3(0.1, 0.4, 0.1).add(feet));
        if (new Box3().setFromCenterAndSize(head, new Vector3(0.44, 0.44, 0.44)).intersectsBox(hers)) touching += FRAME;
      });
      expect(touching, mood).toBe(0);
    }
  });

  it("says hello by her mood: two high hops facing him, a sigh side-on and low, or her back to him", () => {
    const hello = (mood: string): { hops: number; high: number; low: number; turned: number } => {
      const director = opened(world("away", "workShift", { seconds: 10, gone: 4 }));
      director.apply({ ...world("away", "workShift", { seconds: 10, gone: 6 }), log: [feeling(mood)] });
      run(director, 3.5);
      const up = (): number => director.kimi.pieces.body!.getWorldPosition(new Vector3()).y;
      const waiting = up();
      director.apply(world("livingArea", null));
      // The cloud he was in goes first: nobody's there to say hello to yet, so she waits on.
      let early = 0;
      for (let t = 0; t < 2 && !director.mando.root.visible; t += FRAME) {
        director.tick(FRAME);
        if (!director.mando.root.visible) early = Math.max(early, Math.abs(up() - waiting));
      }
      expect(director.mando.root.visible).toBe(true);
      // No more than she bobs as she waits.
      expect(early, mood).toBeLessThan(0.1);
      const heights: number[] = [];
      let turned = 0;
      run(director, door.hello.seconds - 0.1, () => {
        heights.push(up());
        turned = turnedFromHim(director);
      });
      const [high, low] = [Math.max(...heights) - waiting, waiting - Math.min(...heights)];
      const middle = waiting + 0.15;
      const hops = heights.filter((height, index) => index > 0 && heights[index - 1]! < middle && height >= middle).length;
      return { hops, high, low, turned };
    };
    const [calm, frustrated, fedUp] = [hello("calm"), hello("frustrated"), hello("fed up")];
    expect(calm.hops).toBe(2);
    expect(calm.high).toBeGreaterThan(0.24);
    expect(calm.turned).toBeLessThan(25);
    expect(frustrated.hops).toBe(0);
    expect(frustrated.low).toBeGreaterThan(0.15);
    expect(frustrated.turned).toBeGreaterThan(45);
    expect(frustrated.turned).toBeLessThan(100);
    expect(fedUp.hops).toBe(0);
    expect(fedUp.low).toBeLessThan(0.1);
    expect(fedUp.turned).toBeGreaterThan(120);
  });
});
