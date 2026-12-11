// Where Kimi goes for her actions and what she does there, played through
// the director on the real apartment.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const { time } = morning;
const start: WorldState = { ...morning, items: { phone: "withMando", controller: "livingArea" }, mando: { ...morning.mando, activity: null, location: "livingArea" } };

interface Ask {
  readonly mando?: readonly [MandoLocation, MandoActionName | null];
  readonly kimi?: KimiActionName | null;
  /** How far through her action it is. */
  readonly done?: number;
  readonly change?: Partial<WorldState>;
}
/** The world with each of them at something, at the same moment. */
function world({ mando: [location, action] = ["livingArea", "watchTv"], kimi = null, done = 0.5, change = {} }: Ask): WorldState {
  return {
    ...start,
    ...change,
    time,
    mando: { ...start.mando, location, activity: action && { action, startedAt: time - HOUR, endsAt: time + HOUR } },
    kimi: { ...start.kimi, activity: kimi && { action: kimi, startedAt: time - done * HOUR, endsAt: time + (1 - done) * HOUR, words: "…" } },
  };
}
const show = (director: Director, ask: Ask): void => director.apply({ state: world(ask), log: [], pace: 0 });
function run(director: Director, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    director.tick(1 / 30);
    each?.();
  }
}
/** A page opened on this, a moment later. */
function opened(ask: Ask): Director {
  const director = createDirector(createApartment(VISUALS), VISUALS, { random: () => 0.5 });
  show(director, ask);
  run(director, 2);
  return director;
}
const bodyAt = (director: Director): Vector3 => {
  director.kimi.root.updateMatrixWorld(true);
  return director.kimi.pieces.body!.getWorldPosition(new Vector3());
};
const headOf = (director: Director): Vector3 => {
  director.mando.root.updateMatrixWorld(true);
  return director.mando.pieces.head!.localToWorld(new Vector3(0, VISUALS.characters.mando.headMiddle, 0));
};
/** How many of an effect's particles are out. */
const particles = (director: Director, name: string): number =>
  director.group.getObjectByName("particles")!.getObjectByName(name)!.children.filter((each) => each.visible).length;

describe("the four ways Kimi talks to him", () => {
  const TALKS = ["talkToMando", "encourageOrPraise", "guiltTrip", "bringUpPastFailures"] as const;

  it("keep her place beside his head, wherever he is", () => {
    const places: [MandoLocation, MandoActionName | null][] = [["livingArea", "watchTv"], ["kitchen", "cookMeal"], ["bedroom", "filmContent"], ["bathroom", "shower"]];
    for (const kimi of TALKS) {
      for (const mando of places) {
        const director = opened({ mando, kimi });
        const beside = director.kimi.root.position.clone().sub(headOf(director));
        expect(Math.abs(Math.hypot(beside.x, beside.z) - 0.6), `${kimi}, ${mando[1]}`).toBeLessThan(0.02);
      }
    }
  });

  it("are told apart by height, and by which way she's turned", () => {
    const seen = Object.fromEntries(
      TALKS.map((kimi) => {
        const director = opened({ kimi });
        let height = 0;
        let count = 0;
        run(director, 5, () => {
          height += bodyAt(director).y;
          count += 1;
        });
        const toHim = headOf(director).sub(director.kimi.root.position).setY(0).normalize();
        const forward = new Vector3(0, 0, 1).applyQuaternion(director.kimi.root.quaternion);
        return [kimi, { height: height / count, turned: forward.angleTo(toHim) }];
      }),
    ) as Record<(typeof TALKS)[number], { height: number; turned: number }>;
    expect(seen.encourageOrPraise.height).toBeGreaterThan(seen.talkToMando.height + 0.1);
    expect(seen.bringUpPastFailures.height).toBeLessThan(seen.talkToMando.height - 0.15);
    expect(seen.talkToMando.turned).toBeLessThan(degrees(10));
    expect(seen.encourageOrPraise.turned).toBeLessThan(degrees(10));
    expect(seen.guiltTrip.turned).toBeGreaterThan(degrees(130));
  });

  it("let out hearts for praise and a grey cloud for his failures, only while she's at it", () => {
    for (const [kimi, effect] of [["encourageOrPraise", "hearts"], ["bringUpPastFailures", "gloomCloud"]] as const) {
      const director = opened({ kimi });
      expect(particles(director, effect), kimi).toBeGreaterThan(0);
      show(director, {});
      run(director, VISUALS.effects[effect].life + 0.1);
      expect(particles(director, effect), `after ${kimi}`).toBe(0);
    }
    expect(particles(opened({ kimi: "talkToMando" }), "hearts")).toBe(0);
  });
});

describe("Kimi with nothing to do", () => {
  it("looks slowly about beside him, so she's plainly awake", () => {
    for (const kimi of [null, "wait"] as const) {
      const director = opened({ kimi });
      const turns: number[] = [];
      run(director, 6, () => turns.push(director.kimi.pieces.head!.rotation.y));
      expect(Math.max(...turns)).toBeGreaterThan(degrees(15));
      expect(Math.min(...turns)).toBeLessThan(degrees(-15));
    }
  });
});
