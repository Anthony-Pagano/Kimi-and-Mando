// What the audience can make out in some of Kimi's gags at home, seen from
// where the page's camera stands: her face isn't behind what she rides, what
// should be hidden is, and what she draws or claps reads as just that.

import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Box3, Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";
import { moveAt } from "./kimi-gestures";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
const SLOW = 300_000;
const morning: WorldState = { ...mockStartState(Date.parse(VISUALS.mock.firstMidnight)), items: { phone: "withMando", controller: "livingArea" } };
const apartment = createApartment(VISUALS);
const camera = new Vector3(...VISUALS.camera.position);
const gags = VISUALS.gags.kimiHome;
const { gestures, looks, holds } = VISUALS.characters.kimi;

/** The page with her at this gag, in the middle of the part of her action it's for. */
function opened(name: string, location: MandoLocation, action: MandoActionName | null): Director {
  const { during, part = 0 } = gags[name]!;
  const { stages } = looks[during];
  const done = (stages[part]!.from + (stages[part + 1]?.from ?? 1)) / 2;
  const { time } = morning;
  const director = createDirector(apartment, VISUALS, { random: () => 0.5 });
  director.apply({
    state: {
      ...morning,
      mando: { ...morning.mando, location, activity: action && { action, startedAt: time - HOUR, endsAt: time + HOUR } },
      kimi: { ...morning.kimi, activity: { action: during, startedAt: time - done * HOUR, endsAt: time + (1 - done) * HOUR, words: "" } },
    },
    log: [],
    pace: 0,
  });
  director.playGag(name);
  for (let t = 0; t < 30 && !director.gag; t += FRAME) director.tick(FRAME);
  expect(director.gag?.name).toBe(name);
  return director;
}
/** Plays it until it has been on for so long. */
function until(director: Director, into: number): void {
  while (director.gag && director.gag.seconds < into) director.tick(FRAME);
  director.group.updateMatrixWorld(true);
}
const named = (director: Director, name: string): Object3D => director.group.getObjectByName(name)!;

describe("what can be seen of Kimi's gags at home", () => {
  it("shows her face before the tall pencil she rides, which takes its time to grow", () => {
    const director = opened("ridesPencil", "livingArea", "watchTv");
    const pencil = named(director, "tallPencil");
    until(director, 0.5);
    expect(pencil.visible).toBe(true);
    expect(pencil.scale.y).toBeLessThan(0.6);
    const [face, its, across] = [new Vector3(), new Vector3(), new Vector3()];
    // Up to where she goes round with it.
    for (let t = 0.8; t < 2.6; t += 0.1) {
      until(director, t);
      expect(pencil.scale.y).toBe(1);
      director.kimi.pieces.head!.getWorldPosition(face);
      // The bit of it that's level with her neck.
      pencil.localToWorld(its.set(0, -holds.tallPencil.pivot[1] + 0.25, 0));
      expect(across.copy(camera).sub(face).length(), `${t.toFixed(1)} s in`).toBeLessThan(its.distanceTo(camera) - 0.05);
    }
  }, SLOW);

  it("has the rest of her list hang over the curl at its usual end, which would show halfway down", () => {
    const director = opened("listRollsOff", "livingArea", null);
    const [list, rest] = [named(director, "failureList"), named(director, "longerList")];
    const point = new Vector3();
    for (let t = 1.1; t < 6; t += 0.2) {
      until(director, t);
      for (const x of [-0.12, 0, 0.12]) {
        // The front of the curl, its upper and its lower edge, as it hangs behind the long sheet: a metre of that is drawn squeezed.
        for (const y of [-0.605, -0.655]) {
          rest.worldToLocal(list.localToWorld(point.set(x, y, 0.042)));
          expect(point.y, `${t.toFixed(1)} s in`).toBeLessThan(0);
          expect(point.z, `${t.toFixed(1)} s in`).toBeLessThan(0.007);
        }
      }
    }
  }, SLOW);

  it("draws her plan right round in a loop, so it's no graph", () => {
    const strokes = Object.entries(gags.drawsPlan!.things!).filter(([name]) => name.startsWith("line")).map(([, { parts }]) => parts[0]!.at);
    let round = 0;
    for (let index = 2; index < strokes.length; index++) {
      const [before, here, next] = [strokes[index - 2]!, strokes[index - 1]!, strokes[index]!];
      const turn = Math.atan2(next[1] - here[1], next[0] - here[0]) - Math.atan2(here[1] - before[1], here[0] - before[0]);
      round += Math.atan2(Math.sin(turn), Math.cos(turn));
    }
    expect((round * 180) / Math.PI).toBeGreaterThan(300);
  });

  it("has lines fly off her wings just as they meet, every time she claps", () => {
    const { gesture, things, turned } = gags.clapsAway!;
    const folds = gestures[gesture].moves!.filter(({ part }) => part === "wingFold");
    const starts = things!.clap!.keys.filter(({ by }) => by === "jump").map(({ at }) => at);
    expect(starts).toHaveLength(folds.length);
    for (const at of starts) expect(folds.reduce((sum, fold) => sum + moveAt(fold, at), 0), `${at} s in`).toBeLessThan(-75);
    // Turned to the audience, as she is when she talks to him.
    expect(turned).toBe(gags.drawsPlan!.turned);
  });

  it("lets her footprint on the note fade: each colour is there until the next, paler one is", () => {
    const prints = Object.entries(gags.stampsNote!.things!).filter(([name]) => name.startsWith("print")).map(([, { parts, keys }]) => ({ color: parts[0]!.color, from: keys[0]!.at, until: keys.at(-1)!.at }));
    expect(prints.length).toBeGreaterThan(3);
    const light = (color: string): number => [1, 3, 5].reduce((sum, at) => sum + parseInt(color.slice(at, at + 2), 16), 0);
    prints.slice(1).forEach((print, index) => {
      expect(print.from).toBeCloseTo(prints[index]!.until, 5);
      expect(light(print.color)).toBeGreaterThan(light(prints[index]!.color));
    });
  });

  it("has her firework go off big enough to see: nearly as big as she is", () => {
    const director = opened("oneSpark", "livingArea", null);
    until(director, 3.2);
    const size = new Box3().setFromObject(named(director, "spark")).getSize(new Vector3());
    expect(size.y).toBeGreaterThan(0.25);
  }, SLOW);

  it("has her flat against the front of the counter when she plays the spy", () => {
    const director = opened("flatLikeASpy", "bedroom", "sleep");
    const front = new Box3().setFromObject(apartment.furniture.counter!).max.z;
    for (const t of [0.6, 1.1, 2.2, 3]) {
      until(director, t);
      const { z } = director.kimi.pieces.body!.getWorldPosition(new Vector3());
      expect(z - front, `${t} s in`).toBeLessThan(0.15);
    }
  }, SLOW);
});
