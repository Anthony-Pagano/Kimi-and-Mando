// Kimi home alone: her gags come only when he's out and she has nothing of
// her own to do, and she drops them at once when either changes. Played
// through the director on the real apartment.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { KIMI_GESTURE_PARTS, VISUALS, degrees } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";
import { addGesture, restingOffsets } from "./kimi-gestures";
import { createKimiSteering } from "./kimi-steer";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const { time } = morning;
const apartment = createApartment(VISUALS);
const { gags, characters } = VISUALS;
const NAMES = Object.keys(gags.kimi);

function world(location: MandoLocation, action: MandoActionName, { seconds = 3600, gone = 0, kimi = null }: { seconds?: number; gone?: number; kimi?: KimiActionName | null } = {}) {
  const pace = HOUR / (seconds * 1000);
  const startedAt = time - gone * 1000 * pace;
  const state: WorldState = {
    ...morning,
    mando: { ...morning.mando, location, activity: { action, startedAt, endsAt: startedAt + HOUR } },
    kimi: { ...morning.kimi, activity: kimi && { action: kimi, startedAt: time, endsAt: time + HOUR, words: "" } },
  };
  return { state, log: [] as LogEntry[], pace, until: startedAt + HOUR };
}
function opened(update: ReturnType<typeof world>): Director {
  const director = createDirector(apartment, VISUALS, { random: () => 0.5 });
  director.apply(update);
  return director;
}
/** Which of hers come within this many seconds. */
function hers(director: Director, seconds: number): Set<string> {
  const seen = new Set<string>();
  for (let t = 0; t < seconds; t += FRAME) {
    director.tick(FRAME);
    if (director.gag?.who === "kimi") seen.add(director.gag.name);
  }
  return seen;
}
/** A page where she's two seconds into one of hers, in her place for it. */
function inTheMiddleOf(name: string): Director {
  const director = opened(world("away", "workShift", { gone: 60 }));
  director.playGag(name);
  for (let t = 0; t < 20 && !(director.gag && director.gag.seconds > 2.5); t += FRAME) director.tick(FRAME);
  expect(director.gag?.name).toBe(name);
  return director;
}

/** These play minutes of the viewer, frame by frame: a busy computer takes a while over it. */
const SLOW = 300_000;

describe("Kimi home alone", () => {
  it("has every one of her gags in turn while he's at work, but none while he's home or she's busy", () => {
    expect(hers(opened(world("away", "workShift", { gone: 60 })), 420)).toEqual(new Set(NAMES));
    expect(hers(opened(world("livingArea", "watchTv")), 60)).toEqual(new Set());
    // Busy, she may have one of those for what she's at, but none of these.
    const busy = hers(opened(world("away", "workShift", { gone: 60, kimi: "tidyApartment" })), 60);
    expect(NAMES.filter((name) => busy.has(name))).toEqual([]);
  }, SLOW);

  it("only looks up at the cloud when it's there", () => {
    // As if there were no scene for his work: then there's no cloud.
    const director = createDirector(apartment, { ...VISUALS, cloud: { ...VISUALS.cloud, scenes: {} } }, { random: () => 0.5 });
    director.apply(world("away", "workShift", { gone: 60 }));
    expect(hers(director, 420)).toEqual(new Set(NAMES.filter((name) => !gags.kimi[name]!.needsCloud)));
  }, SLOW);

  it("has none she couldn't finish before she's wanted at the door", () => {
    expect(hers(opened(world("away", "workShift", { seconds: 22 })), 22)).toEqual(new Set());
  }, SLOW);

  it("breaks off at once when she gets something to do, or he's on his way back", () => {
    for (const name of NAMES) {
      for (const next of [world("away", "workShift", { gone: 60, kimi: "makePlan" }), world("livingArea", "watchTv"), world("away", "workShift", { gone: 3595 })]) {
        const director = inTheMiddleOf(name);
        director.apply(next);
        const before = director.kimi.root.position.clone();
        for (let t = 0; t < 1; t += FRAME) director.tick(FRAME);
        expect(director.gag?.who, name).not.toBe("kimi");
        expect(director.group.getObjectByName("hisShirt")!.visible, name).toBe(false);
        expect(director.kimi.root.position.distanceTo(before), name).toBeGreaterThan(0.2);
        // And she's the right way up again.
        expect(Math.cos(director.kimi.pieces.body!.rotation.x), name).toBeGreaterThan(0.75);
      }
    }
  }, SLOW);

  it("breaks off for a line of her own, but not for one of his", () => {
    for (const [speaker, goesOn] of [["kimi", false], ["mando", true]] as const) {
      const director = inTheMiddleOf("hisSpot");
      director.hear(speaker, 10);
      for (let t = 0; t < 1; t += FRAME) director.tick(FRAME);
      expect(director.gag?.name === "hisSpot", speaker).toBe(goesOn);
    }
  }, SLOW);

  it("keeps clear of the furniture all through them, but for his seat, where she sits down", () => {
    const steering = createKimiSteering(apartment, VISUALS);
    for (const name of NAMES) {
      const { stage, seconds } = gags.kimi[name]!;
      const spot = characters.kimiSpots[stage.at as keyof typeof characters.kimiSpots];
      const angle = degrees(spot.facing!);
      for (let t = 0; t < seconds; t += FRAME) {
        const add = restingOffsets();
        addGesture(add, characters.kimi.gestures[stage.gesture], t, 1);
        // On the floor or on the seat, nothing is under her that she isn't standing on.
        const up = Math.max(add.up, 0);
        const at = new Vector3(
          spot.at[0] + Math.cos(angle) * add.side + Math.sin(angle) * add.forward,
          VISUALS.apartment.floorThickness + spot.up! + up,
          spot.at[1] - Math.sin(angle) * add.side + Math.cos(angle) * add.forward,
        );
        expect(steering.free(at), `${name}, ${t.toFixed(2)} s in`).toBe(true);
      }
    }
  }, SLOW);

  it("ends each of them as she began it, so she never jumps", () => {
    for (const name of NAMES) {
      const { stage, seconds } = gags.kimi[name]!;
      const add = restingOffsets();
      addGesture(add, characters.kimi.gestures[stage.gesture], seconds, 1);
      for (const part of KIMI_GESTURE_PARTS) expect(Math.abs(add[part]), `${name} ${part}`).toBeLessThan(0.02);
    }
  }, SLOW);
});
