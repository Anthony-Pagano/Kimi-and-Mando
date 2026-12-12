// The second helping of Kimi's gags at home, each as the config has it: short,
// clear of the furniture at the places she works at, back as she was at the
// end with none of its little things left, and broken off without a trace.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { KIMI_GESTURE_PARTS, VISUALS, degrees, type Visuals } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";
import { addGesture, moveAt, restingOffsets } from "./kimi-gestures";
import { createKimiSteering } from "./kimi-steer";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const apartment = createApartment(VISUALS);
/** The real config without the scenes of his cloud: he stays home here, and building them takes longer than all the rest of a page. */
const AT_HOME: Visuals = { ...VISUALS, cloud: { ...VISUALS.cloud, scenes: {} } };
const { gags, characters } = VISUALS;
const { kimi: config, kimiSpots } = characters;

/** Each of them, and where Mando is meanwhile: out of her way, or at something she may be beside him for. */
const MINE: Readonly<Record<string, readonly [MandoLocation, MandoActionName | null]>> = {
  stampsNote: ["livingArea", "watchTv"],
  pushesPiece: ["livingArea", "watchTv"],
  binsIdeas: ["livingArea", "watchTv"],
  tangles: ["livingArea", "watchTv"],
  sniffsShirt: ["bedroom", "sleep"],
  laysFlower: ["livingArea", "watchTv"],
  scrubsHerself: ["bedroom", "sleep"],
  clicksButton: ["bedroom", "sleep"],
  surfsPhone: ["bedroom", "sleep"],
  hangsUpsideDown: ["livingArea", null],
  drawsPlan: ["livingArea", null],
  clapsAway: ["livingArea", null],
  deflates: ["livingArea", null],
  tapsCross: ["livingArea", null],
};
const NAMES = Object.keys(MINE);

/** A page in the middle of the part of her action the gag is for, with only that gag to come. */
function opened(name: string): Director {
  const { during, part = 0 } = gags.kimiHome[name]!;
  const { stages } = config.looks[during as KimiActionName];
  const done = (stages[part]!.from + (stages[part + 1]?.from ?? 1)) / 2;
  const [location, action] = MINE[name]!;
  const { time } = morning;
  const state: WorldState = {
    ...morning,
    mando: { ...morning.mando, location, activity: action && { action, startedAt: time - HOUR, endsAt: time + HOUR } },
    items: { phone: "withMando", controller: "livingArea" },
    kimi: { ...morning.kimi, activity: { action: during, startedAt: time - done * HOUR, endsAt: time + (1 - done) * HOUR, words: "" } },
  };
  const director = createDirector(apartment, AT_HOME, { random: () => 0.5 });
  director.apply({ state, log: [], pace: 0 });
  director.playGag(name);
  return director;
}
function until(director: Director, into: number): boolean {
  for (let t = 0; t < 30; t += FRAME) {
    if (director.gag && director.gag.seconds >= into) return true;
    director.tick(FRAME);
  }
  return false;
}
/** The things of the gag that show. */
const showing = (director: Director, name: string): string[] =>
  Object.keys(gags.kimiHome[name]!.things ?? {}).filter((thing) => {
    let seen = false;
    director.kimi.root.traverse((each: Object3D) => {
      if (each.name === thing && each.visible) seen = true;
    });
    return seen;
  });

describe("the second helping of Kimi's gags at home", () => {
  it("takes four seconds or so each", () => {
    for (const name of NAMES) expect(gags.kimiHome[name]!.seconds, name).toBeLessThanOrEqual(4.3);
  });

  it("ends each with every move of hers over, and every little thing gone", () => {
    for (const name of NAMES) {
      const { gesture, seconds, things = {} } = gags.kimiHome[name]!;
      for (const part of KIMI_GESTURE_PARTS) {
        const left = config.gestures[gesture].moves!.filter((move) => move.part === part).reduce((sum, move) => sum + moveAt(move, seconds), 0);
        expect(Math.abs(left), `${name} ${part}`).toBeLessThan(0.02);
      }
      for (const [thing, { keys }] of Object.entries(things)) expect([keys.at(-1)!.size, keys.at(-1)!.at <= seconds], `${name} ${thing}`).toEqual([[0, 0, 0], true]);
    }
  });

  it("takes her through no furniture at the places she works at", () => {
    // As much room as a gag beside him asks for (`gagRoom`).
    const { size } = config.steering;
    const { share } = config.gagRoom;
    const smaller = { side: size.side * share, up: size.up * share, down: size.down * share };
    const steering = createKimiSteering(apartment, { ...VISUALS, characters: { ...characters, kimi: { ...config, steering: { ...config.steering, size: smaller } } } });
    for (const name of NAMES) {
      const { during, part = 0, at: own, gesture, seconds } = gags.kimiHome[name]!;
      const look = config.looks[during];
      // Some actions have another place for her while he lies on the couch.
      for (const stage of [look.stages[part]!, ...(look.onCouch ? [look.onCouch[part]!] : [])]) {
        const place = own ?? stage.at;
        if (place === "mando" || place === "wander" || place === "rounds") continue;
        const spot = kimiSpots[place];
        for (const hop of own ? [[0, 0, 0]] : (stage.hops ?? [[0, 0, 0]])) {
          const [x, up, z] = [spot.at[0] + hop[0]!, spot.up! + hop[1]!, spot.at[1] + hop[2]!];
          const angle = spot.towards ? Math.atan2(spot.towards[0] - x, spot.towards[1] - z) : degrees(spot.facing!);
          const where = (t: number): Vector3 => {
            const add = restingOffsets();
            addGesture(add, config.gestures[gesture], t, 1);
            return new Vector3(x + Math.cos(angle) * add.side + Math.sin(angle) * add.forward, VISUALS.apartment.floorThickness + up + add.up, z - Math.sin(angle) * add.side + Math.cos(angle) * add.forward);
          };
          for (let t = 0; t < seconds; t += FRAME) {
            const at = where(t);
            // Coming down on what she works on, her feet touch it.
            at.y = Math.max(at.y, VISUALS.apartment.floorThickness + up);
            expect(steering.free(at), `${name} at ${place}, ${t.toFixed(2)} s in`).toBe(true);
          }
        }
      }
    }
  });

  it("comes while she does what it's for, and leaves her in her place with nothing about, at its end or broken off", () => {
    for (const name of NAMES) {
      for (const broken of [false, true]) {
        const director = opened(name);
        expect(until(director, 0.05), name).toBe(true);
        const before = director.kimi.root.position.clone();
        const { seconds } = gags.kimiHome[name]!;
        until(director, seconds / 2);
        // Her body moves about in a gag; her place doesn't (his head, which she's beside, may sway a little).
        if (!gags.kimiHome[name]!.at) expect(director.kimi.root.position.distanceTo(before), name).toBeLessThan(0.25);
        if (broken) director.hear("kimi", 5);
        for (let t = 0; t < (broken ? 0.5 : seconds / 2 + 0.2); t += FRAME) director.tick(FRAME);
        expect(director.gag, name).toBeNull();
        expect(showing(director, name), name).toEqual([]);
      }
    }
  }, 300_000);
});
