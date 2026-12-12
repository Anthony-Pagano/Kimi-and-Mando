// What a gag of Kimi's at home can ask for: to be had only while he does
// something, only where there's room for all of it, her turned another way,
// empty paws, a way down to what's under her or to his hand, little things of
// its own, and a look away from him. With made-up gags, so this holds
// whichever ones the real table has.

import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees, type KimiActionGag, type KimiGesture, type KimiGestureName, type Visuals } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const apartment = createApartment(VISUALS);
const floor = VISUALS.apartment.floorThickness;

/** The real config, but with only this gag at home, and its gesture ("poke") doing this. */
function withGag(gag: Partial<KimiActionGag>, gesture: KimiGesture = {}): Visuals {
  const { characters, gags } = VISUALS;
  const gestures = { ...characters.kimi.gestures, poke: gesture } as Readonly<Record<KimiGestureName, KimiGesture>>;
  const kimiHome: Record<string, KimiActionGag> = { tried: { during: "wait", seconds: 3, gesture: "poke", ...gag } };
  return { ...VISUALS, characters: { ...characters, kimi: { ...characters.kimi, gestures } }, gags: { ...gags, mandoHome: {}, kimiHome } };
}
function opened(visuals: Visuals, location: MandoLocation, action: MandoActionName | null): Director {
  const { time } = morning;
  const times = { startedAt: time - HOUR, endsAt: time + HOUR };
  const state: WorldState = {
    ...morning,
    mando: { ...morning.mando, location, activity: action && { action, ...times } },
    kimi: { ...morning.kimi, activity: { action: visuals.gags.kimiHome.tried!.during, ...times, words: "" } },
  };
  const director = createDirector(apartment, visuals, { random: () => 0.5 });
  director.apply({ state, log: [], pace: 0 });
  director.playGag("tried");
  return director;
}
/** Plays until the gag has been on for `into` seconds; false if it never comes. */
function until(director: Director, into: number): boolean {
  for (let t = 0; t < 20; t += FRAME) {
    if (director.gag && director.gag.seconds >= into) return true;
    director.tick(FRAME);
  }
  return false;
}
const feetOf = (director: Director): Vector3 => {
  director.group.updateMatrixWorld(true);
  return director.kimi.pieces.body!.getWorldPosition(new Vector3());
};

describe("a gag of Kimi's at home", () => {
  it("only comes while he does what it's for", () => {
    const visuals = withGag({ whileHe: ["watchTv"] });
    expect(until(opened(visuals, "livingArea", "watchTv"), 1)).toBe(true);
    expect(until(opened(visuals, "livingArea", "scrollPhone"), 1)).toBe(false);
    expect(until(opened(visuals, "livingArea", null), 1)).toBe(false);
  }, 60_000);

  it("only comes where there's room for all its moves", () => {
    const dash: KimiGesture = { moves: [{ part: "forward", by: 1, shape: "loop", lasts: 2 }] };
    const at = (forward: number): KimiGesture => ({ moves: [{ part: "forward", by: forward, shape: "loop", lasts: 2 }] });
    // In the middle of the living area, away from him; but not through him.
    expect(until(opened(withGag({ turned: 180 }, dash), "livingArea", null), 1)).toBe(true);
    expect(until(opened(withGag({ turned: 0 }, dash), "livingArea", null), 1)).toBe(false);
    // Nor through a wall of the bathroom, some way round.
    const ways = [0, 90, 180, 270].map((turned) => until(opened(withGag({ turned }, at(2)), "bathroom", "shower"), 1));
    expect(ways).toContain(false);
  }, 60_000);

  it("turns her its own way, with nothing in her paws if it says so, and then back to how the action has her", () => {
    const director = opened(withGag({ during: "bringUpPastFailures", turned: 0, holds: null }), "livingArea", "watchTv");
    const list = director.group.getObjectByName("failureList")!;
    const turned = (): number => {
      director.mando.root.updateMatrixWorld(true);
      const him = director.mando.pieces.head!.getWorldPosition(new Vector3()).sub(director.kimi.root.position).setY(0);
      return new Vector3(0, 0, 1).applyQuaternion(director.kimi.root.quaternion).angleTo(him);
    };
    expect(until(director, 2)).toBe(true);
    expect(turned()).toBeLessThan(degrees(10));
    expect(list.visible).toBe(false);
    for (let t = 0; t < 2.5; t += FRAME) director.tick(FRAME);
    expect(director.gag).toBeNull();
    expect(turned()).toBeGreaterThan(degrees(60));
    expect(list.visible).toBe(true);
  }, 60_000);

  it("takes her down until her feet touch what's under her, and up again", () => {
    const sink: KimiGesture = { bob: 0, moves: [{ part: "reach", by: 1, shape: "hold", lasts: 3, snap: 0.5 }] };
    const director = opened(withGag({ reaches: "below" }, sink), "livingArea", null);
    expect(until(director, 0.05)).toBe(true);
    expect(feetOf(director).y).toBeGreaterThan(0.7);
    until(director, 2);
    expect(feetOf(director).y).toBeGreaterThan(floor - 0.02);
    expect(feetOf(director).y).toBeLessThan(floor + 0.03);
    for (let t = 0; t < 2; t += FRAME) director.tick(FRAME);
    expect(feetOf(director).y).toBeGreaterThan(0.7);
  }, 60_000);

  it("takes her to the hand of his that's nearest to her", () => {
    const go: KimiGesture = { bob: 0, moves: [{ part: "reach", by: 1, shape: "hold", lasts: 3, snap: 0.5 }] };
    const director = opened(withGag({ reaches: "hisHand" }, go), "livingArea", null);
    expect(until(director, 2)).toBe(true);
    const feet = feetOf(director);
    const hands = (["gripRight", "gripLeft"] as const).map((grip) => director.mando.pieces[grip]!.getWorldPosition(new Vector3()).distanceTo(feet));
    expect(Math.min(...hands)).toBeLessThan(0.03);
  }, 60_000);

  it("has its little things only while it's on, going with her or staying put in the room", () => {
    const ball = { parts: [{ shape: "sphere", radius: 0.05, at: [0, 0, 0], color: "#FFFFFF" }] as const };
    const visuals = withGag(
      {
        turned: 180,
        things: {
          with: { ...ball, keys: [{ at: 0, on: "her", to: [0, 0.3, 0] }] },
          put: { ...ball, keys: [{ at: 0, on: "place", to: [0, 0.3, 0] }] },
          wing: { ...ball, keys: [{ at: 1, on: "leftWing", to: [0, 0, 0] }] },
        },
      },
      { bob: 0, moves: [{ part: "forward", by: 0.5, shape: "hold", lasts: 3, snap: 0.5 }] },
    );
    const director = opened(visuals, "livingArea", null);
    const thing = (name: string) => director.group.getObjectByName(name)!;
    const placeOf = (name: string): Vector3 => thing(name).getWorldPosition(new Vector3());
    expect(thing("with").visible).toBe(false);
    until(director, 0.5);
    expect(["with", "put", "wing"].map((name) => thing(name).visible)).toEqual([true, true, false]);
    until(director, 2);
    const feet = feetOf(director);
    expect(placeOf("with").distanceTo(feet)).toBeCloseTo(0.3, 1);
    expect(placeOf("put").distanceTo(feet)).toBeGreaterThan(0.5);
    expect(placeOf("wing").distanceTo(director.kimi.pieces.wingLeft!.getWorldPosition(new Vector3()))).toBeLessThan(0.2);
    for (let t = 0; t < 1.2; t += FRAME) director.tick(FRAME);
    expect(["with", "put", "wing"].map((name) => thing(name).visible)).toEqual([false, false, false]);
  }, 60_000);

  it("has him look away, and back once it's over or broken off", () => {
    const visuals = withGag({ hisHead: [{ part: "turn", by: -45, shape: "hold", lasts: 3, snap: 0.4 }] });
    const faceOf = (director: Director): number => {
      director.mando.root.updateMatrixWorld(true);
      const front = new Vector3(0, 0, 1).transformDirection(director.mando.pieces.head!.matrixWorld);
      return Math.atan2(front.x, front.z);
    };
    for (const broken of [false, true]) {
      const director = opened(visuals, "livingArea", "watchTv");
      until(director, 0.05);
      const before = faceOf(director);
      until(director, 1.5);
      expect(faceOf(director) - before).toBeLessThan(degrees(-30));
      if (broken) director.hear("kimi", 1);
      for (let t = 0; t < (broken ? 1 : 2.5); t += FRAME) director.tick(FRAME);
      if (!broken) expect(Math.abs(faceOf(director) - before)).toBeLessThan(degrees(12));
      else expect(director.gag).toBeNull();
    }
  }, 60_000);
});
