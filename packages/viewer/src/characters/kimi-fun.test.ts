// Kimi having fun of her own while he's out (his game, a dance, a nap on his
// bed), and what she does as he walks in on it. Played through the director
// on the real apartment.

import type { KimiActionName, WorldState } from "@kimi-mando/shared";
import { Vector3, type Mesh, type MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees, type KimiLook } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { besideHim } from "./beside-him";
import { createDirector, type Director } from "./director";
import { addGesture, restingOffsets } from "./kimi-gestures";
import { inRound, leftToDo } from "./kimi-now";
import { createKimiSteering } from "./kimi-steer";

const FRAME = 1 / 30;
const MIN = 60_000;
const SLOW = 300_000;
const FUN = ["playHisGame", "danceAround", "napOnHisBed"] as const;
const { characters } = VISUALS;
const { looks, gestures } = characters.kimi;
const start: WorldState = { ...mockStartState(Date.parse(VISUALS.mock.firstMidnight)), items: { phone: "withMando", controller: "livingArea" } };
const apartment = createApartment(VISUALS);

/** The world as fast as real time, with him out at work (or home, doing this), and her at something, which she began so many minutes ago. */
function world({ kimi = null, gone = 0, home = null, later = 0 }: { kimi?: KimiActionName | null; gone?: number; home?: "gamingMarathon" | "watchTv" | null; later?: number }) {
  const time = start.time + later * 1000;
  const state: WorldState = {
    ...start,
    time,
    mando: {
      ...start.mando,
      location: home ? "livingArea" : "away",
      activity: home ? { action: home, startedAt: time, endsAt: time + 120 * MIN } : { action: "workShift", startedAt: start.time - 60 * MIN, endsAt: start.time + 180 * MIN },
    },
    kimi: { ...start.kimi, activity: kimi && { action: kimi, startedAt: start.time - gone * MIN, endsAt: start.time + (30 - gone) * MIN, words: "" } },
  };
  return { state, log: [], pace: 1 };
}
function opened(ask: Parameters<typeof world>[0], calm = false): Director {
  const director = createDirector(apartment, besideHim(VISUALS), { random: () => 0.5, calm: () => calm });
  director.apply(world(ask));
  return director;
}
function run(director: Director, seconds: number, each?: (t: number) => void): void {
  for (let t = 0; t < seconds; t += FRAME) {
    director.tick(FRAME);
    each?.(t);
  }
}
/** Where each controller to be seen is, his own hands' too. */
function controllers(director: Director): Vector3[] {
  const seen: Vector3[] = [];
  director.group.updateMatrixWorld(true);
  director.group.traverseVisible((piece) => void (/^(gamePad|controller|carriedController|controllerOnTable)$/.test(piece.name) && seen.push(piece.getWorldPosition(new Vector3()))));
  return seen;
}
const tvIsOn = (): boolean => (apartment.pieces["tv.screen"]!.children[0] as Mesh<never, MeshStandardMaterial>).material.emissiveIntensity > 0.1;
const shows = (director: Director, name: string): boolean => {
  let seen = false;
  director.group.traverseVisible((piece) => void (seen ||= piece.name === name));
  return seen;
};
const particles = (director: Director, name: string): number => director.group.getObjectByName("particles")!.getObjectByName(name)!.children.filter((each) => each.visible).length;
const bodyOf = (director: Director): Vector3 => director.kimi.pieces.body!.getWorldPosition(new Vector3());
const spotOf = (action: KimiActionName): Vector3 => {
  const { at, up } = characters.kimiSpots[looks[action].stages.at(-1)!.at as keyof typeof characters.kimiSpots];
  return new Vector3(at[0], VISUALS.apartment.floorThickness + up!, at[1]);
};

describe("Kimi's own fun, with him out", () => {
  it("has her take his controller off the table to his seat, and puts his game on the TV once she's there", () => {
    const director = opened({});
    run(director, 1);
    expect(shows(director, "controllerOnTable")).toBe(true);
    director.apply(world({ kimi: "playHisGame" }));
    let last = controllers(director)[0]!;
    let onEarly = false;
    run(director, 16, () => {
      const seen = controllers(director);
      expect(seen).toHaveLength(1);
      // From the table into her paws, and on from there: never further than she could have brought it.
      expect(seen[0]!.distanceTo(last)).toBeLessThan(0.2);
      last = seen[0]!;
      onEarly ||= tvIsOn() && director.kimi.root.position.distanceTo(spotOf("playHisGame")) > 0.5;
    });
    expect(shows(director, "gamePad")).toBe(true);
    expect(director.kimi.root.position.distanceTo(spotOf("playHisGame"))).toBeLessThan(0.1);
    expect(tvIsOn()).toBe(true);
    expect(onEarly).toBe(false);
  });

  it("is there already on a page opened in the middle of it", () => {
    for (const action of FUN) {
      const director = opened({ kimi: action, gone: 12 });
      run(director, 0.5);
      expect(director.kimi.root.position.distanceTo(spotOf(action)), action).toBeLessThan(0.1);
    }
  });

  it("is never broken by one of her little moments home alone", () => {
    for (const action of FUN) {
      const director = opened({ kimi: action, gone: 5 });
      let hers = 0;
      run(director, 90, () => void (hers += Number(director.gag?.who === "kimi")));
      expect(hers, action).toBe(0);
    }
  }, SLOW);

  it("shows what it is: notes as she dances, and Zs with her eyes shut as she sleeps, until her hiccup wakes her", () => {
    const dancing = opened({ kimi: "danceAround", gone: 5 });
    run(dancing, 3);
    expect(particles(dancing, "danceNotes")).toBeGreaterThan(1);
    const asleep = opened({ kimi: "napOnHisBed", gone: 5 });
    let [shut, open, zs] = [0, 0, 0];
    run(asleep, looks.napOnHisBed.stages.at(-1)!.round!.every, () => {
      if (shows(asleep, "underShirtAsleepFace")) shut += FRAME;
      else open += FRAME;
      zs = Math.max(zs, particles(asleep, "kimiZs"));
    });
    expect(zs).toBeGreaterThan(1);
    expect(shut).toBeGreaterThan(25);
    expect(open).toBeGreaterThan(2);
  });

  it("goes round and round without a jump, and through nothing", () => {
    const steering = createKimiSteering(apartment, VISUALS);
    for (const action of FUN) {
      const { gesture, at, round } = looks[action].stages.at(-1)!;
      const spot = characters.kimiSpots[at as keyof typeof characters.kimiSpots];
      const angle = degrees(spot.facing!);
      const before = restingOffsets();
      // From when she's at it, twice round, and a bit into the next.
      for (let t = round!.after; t < round!.after + 2.2 * round!.every; t += FRAME) {
        const add = restingOffsets();
        addGesture(add, gestures[gesture], t, 1);
        if (t > round!.after) {
          for (const part of ["side", "up", "forward"] as const) expect(Math.abs(add[part] - before[part]), `${action} ${part} at ${t.toFixed(2)}`).toBeLessThan(0.12);
          // Right round is where she began.
          for (const part of ["pitch", "roll", "spin"] as const) expect(Math.cos(degrees(add[part] - before[part])), `${action} ${part} at ${t.toFixed(2)}`).toBeGreaterThan(0.75);
        }
        Object.assign(before, add);
        const place = new Vector3(
          spot.at[0] + Math.cos(angle) * add.side + Math.sin(angle) * add.forward,
          // Sitting and lying, she's on what's under her.
          VISUALS.apartment.floorThickness + spot.up! + Math.max(add.up, 0),
          spot.at[1] - Math.sin(angle) * add.side + Math.cos(angle) * add.forward,
        );
        if (action !== "napOnHisBed") expect(steering.free(place), `${action} at ${t.toFixed(2)}`).toBe(true);
      }
    }
  });

  it("is quiet for someone who asked for less motion, and still says what it is", () => {
    for (const action of FUN) {
      const director = opened({ kimi: action, gone: 5 }, true);
      run(director, 2);
      const at = bodyOf(director);
      const up = new Vector3(0, 1, 0).applyQuaternion(director.kimi.pieces.body!.quaternion);
      const now = new Vector3();
      let sign = false;
      run(director, 50, () => {
        expect(bodyOf(director).distanceTo(at), action).toBeLessThan(0.16);
        expect(degrees(25), action).toBeGreaterThan(now.set(0, 1, 0).applyQuaternion(director.kimi.pieces.body!.quaternion).angleTo(up));
        expect(particles(director, "danceStars") + particles(director, "dreamFlame"), action).toBe(0);
        sign ||= action === "playHisGame" ? tvIsOn() && shows(director, "gamePad") : particles(director, action === "danceAround" ? "danceNotes" : "kimiZs") > 0;
      });
      expect(sign, action).toBe(true);
    }
  });
});

describe("walking in on her", () => {
  it("has her stop, and come to him, without a jump, and nothing of it left", () => {
    for (const action of FUN) {
      const director = opened({ kimi: action, gone: 5 });
      run(director, 4);
      director.apply(world({ home: "watchTv", later: 4 }));
      let last = director.kimi.root.position.clone();
      let pad = controllers(director)[0]!;
      let started = Infinity;
      run(director, 25, (t) => {
        const { position } = director.kimi.root;
        expect(position.distanceTo(last), action).toBeLessThan(0.15);
        last = position.clone();
        if (position.distanceTo(spotOf(action)) > 0.3) started = Math.min(started, t);
        const seen = controllers(director);
        expect(seen, action).toHaveLength(1);
        expect(seen[0]!.distanceTo(pad), action).toBeLessThan(0.2);
        pad = seen[0]!;
      });
      // A moment caught in the act, and off.
      expect(started, action).toBeGreaterThan(0.5);
      expect(started, action).toBeLessThan(2.5);
      expect(shows(director, "controllerOnTable"), action).toBe(true);
      for (const hold of ["gamePad", "underShirt", "underShirtAsleep", "underShirtAsleepFace"]) expect(shows(director, hold), `${action} ${hold}`).toBe(false);
      // He's on the couch by now, and she's beside him as ever.
      const { x, z } = director.mando.root.position;
      expect(Math.hypot(last.x - x, last.z - z), action).toBeLessThan(1.2);
    }
  }, SLOW);

  it("turns his game off at once, however soon he wants it himself", () => {
    const director = opened({ kimi: "playHisGame", gone: 5 });
    run(director, 4);
    expect(tvIsOn()).toBe(true);
    director.apply(world({ home: "gamingMarathon", later: 4 }));
    run(director, 1.5);
    expect(tvIsOn()).toBe(false);
    run(director, 25, () => expect(controllers(director)).toHaveLength(1));
    // His game now, and his controller.
    expect(tvIsOn()).toBe(true);
    expect(shows(director, "controllerOnTable") || shows(director, "gamePad")).toBe(false);
  }, SLOW);

  it("isn't needed for it to end: with him still out she puts it back all the same, but isn't caught", () => {
    const director = opened({ kimi: "playHisGame", gone: 25 });
    run(director, 4);
    director.apply(world({ later: 300 }));
    let still = 0;
    run(director, 6, () => {
      expect(controllers(director)).toHaveLength(1);
      if (director.kimi.root.position.distanceTo(spotOf("playHisGame")) < 0.02) still += FRAME;
    });
    expect(still).toBeLessThan(0.3);
    expect(shows(director, "controllerOnTable")).toBe(true);
  });
});

describe("what's left to do when an action is over", () => {
  const look: KimiLook = {
    stages: [],
    after: [
      { at: "hisSeat", gesture: "frozen", takes: "controller", lasts: 1, caught: true },
      { at: "coffeeTable", gesture: "none", takes: "controller", lasts: 1 },
    ],
  };
  const places = (now: Partial<Parameters<typeof leftToDo>[1]>) => leftToDo(look, { at: "hisSeat", goingTo: "hisSeat", has: "controller", home: true, ...now }).map(({ at }) => at);
  it("is all of it in her place as he comes in; only what she has to bring back on her way there; and nothing if she has nothing of his", () => {
    expect(places({})).toEqual(["hisSeat", "coffeeTable"]);
    expect(places({ home: false })).toEqual(["coffeeTable"]);
    expect(places({ at: null })).toEqual(["coffeeTable"]);
    expect(places({ at: "coffeeTable", goingTo: "coffeeTable", has: null })).toEqual([]);
  });
});

describe("a part that goes round", () => {
  it("has the same steps each time, from when it begins", () => {
    const stage = { from: 0, at: "hisSeat", gesture: "none", effects: ["hearts"], round: { after: 2, every: 10, steps: [{ after: 4, effects: ["sparkles"] }, { after: 5 }] } } as const;
    const effects = (seconds: number) => inRound(stage, seconds).effects;
    for (const round of [0, 10, 50]) {
      expect(effects(round + 3)).toEqual(["hearts"]);
      expect(effects(round + 6.5)).toEqual(["sparkles"]);
      expect(effects(round + 7.5)).toEqual(["hearts"]);
    }
    expect(effects(1)).toEqual(["hearts"]);
  });
});
