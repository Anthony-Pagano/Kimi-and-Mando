// He showers without his clothes, and is never seen without them anywhere else.

import { MANDO_ACTIONS, type MandoActionName, type MandoLocation, type WorldState } from "@kimi-mando/shared";
import { Box3, Mesh, Vector3, type Object3D } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { WorldUpdate } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const START = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const MINUTE = 60_000;
const { shower } = VISUALS.characters.spots;

/** An update with him at something, `done` of the way through its quarter of an hour. */
function update(location: MandoLocation, action: MandoActionName | null, { done = 0, at = 0, pace = 0 } = {}): WorldUpdate {
  const startedAt = START.time + at * MINUTE;
  const state: WorldState = {
    ...START,
    time: startedAt + done * 15 * MINUTE,
    items: { phone: "withMando", controller: "livingArea" },
    mando: { ...START.mando, location, activity: action && { action, startedAt, endsAt: startedAt + 15 * MINUTE } },
  };
  return { state, log: [], pace };
}

/** What he does under the shower: wash, or one of his gags there. */
const UNDER_THE_SHOWER: readonly (string | null)[] = ["wash", ...Object.values(VISUALS.gags.mandoHome).flatMap(({ during, clip }) => (during === "shower" ? [clip] : []))];

let director: Director;
beforeEach(() => {
  director = createDirector(createApartment(VISUALS), VISUALS, { random: () => 0.5 });
});

/** Whether a piece and everything it hangs off is shown. */
function shown(piece: Object3D): boolean {
  for (let at: Object3D | null = piece; at; at = at.parent) if (!at.visible) return false;
  return true;
}
/** His clothes and what's under them, each piece with the part of him it hangs off that's named for it. They're always the same ones, so they're looked up once for each Mando: this is asked every frame. */
const wardrobes = new WeakMap<Object3D, { readonly worn: (readonly [Object3D, Object3D])[]; readonly bare: (readonly [Object3D, Object3D])[] }>();
function wardrobeOf(root: Object3D) {
  const known = wardrobes.get(root);
  if (known) return known;
  const found = { worn: [] as (readonly [Object3D, Object3D])[], bare: [] as (readonly [Object3D, Object3D])[] };
  root.traverse((piece) => {
    if (!(piece instanceof Mesh)) return;
    for (let at: Object3D | null = piece; at; at = at.parent) {
      if (/(^|_)worn[A-Z]/.test(at.name)) found.worn.push([piece, at]);
      if (/(^|_)bare[A-Z]/.test(at.name)) found.bare.push([piece, at]);
    }
  });
  wardrobes.set(root, found);
  return found;
}
/** What he has on: "dressed", "bare", or (which must never be) a bit of both. */
function looks(): string {
  const { worn: wornPieces, bare: barePieces } = wardrobeOf(director.mando.root);
  const [worn, bare] = [wornPieces, barePieces].map((pieces) => pieces.map(([piece, at]) => piece.visible && at.visible)) as [boolean[], boolean[]];
  expect(Math.min(worn.length, bare.length)).toBeGreaterThan(3);
  if (worn.every(Boolean) && !bare.some(Boolean)) return "dressed";
  if (bare.every(Boolean) && !worn.some(Boolean)) return "bare";
  return "a bit of both";
}
const heap = (): boolean => shown(director.group.getObjectByName("clothesOnFloor")!);
const onTray = (): boolean => Math.hypot(director.mando.root.position.x - shower.at[0], director.mando.root.position.z - shower.at[1]) < 0.01;

/** Runs on, and checks every frame that he's bare only under the shower, with his clothes on the floor just then. Returns the seconds he was. */
function run(seconds: number, washing: () => boolean): number {
  let bare = 0;
  for (let time = 0; time < seconds; time += 1 / 30) {
    director.tick(1 / 30);
    const now = looks();
    expect(now).not.toBe("a bit of both");
    expect(heap()).toBe(now === "bare");
    if (now === "dressed") continue;
    bare += 1 / 30;
    expect(washing() && onTray()).toBe(true);
    expect(UNDER_THE_SHOWER).toContain(director.mandoClip);
  }
  return bare;
}

describe("showering", () => {
  it("takes his clothes off once he's on the tray, and has them back on as he steps out", () => {
    director.apply(update("livingArea", "watchTv"));
    expect(looks()).toBe("dressed");
    run(1, () => false);
    director.apply(update("bathroom", "shower", { at: 15 }));
    expect(looks()).toBe("dressed");
    let showering = true;
    expect(run(25, () => showering)).toBeGreaterThan(8);
    expect(looks()).toBe("bare");
    // Over, or cut short: the world has him at something else from one moment to the next.
    showering = false;
    director.apply(update("kitchen", "eatFromFridge", { at: 30 }));
    expect([looks(), heap()]).toEqual(["dressed", false]);
    expect(run(20, () => false)).toBe(0);
  });

  it("has nobody see him change: a puff of steam is all round him as his clothes come off, and go on", () => {
    const puffs = (): number => director.group.getObjectByName("changePuff")!.children.filter((each) => each.visible).length;
    director.apply(update("livingArea", "watchTv"));
    run(1, () => false);
    director.apply(update("bathroom", "shower", { at: 15 }));
    let before = looks();
    const changes: number[] = [];
    const watch = (seconds: number): void => {
      for (let time = 0; time < seconds; time += 1 / 30) {
        director.tick(1 / 30);
        if (looks() !== before) changes.push(puffs());
        before = looks();
      }
    };
    watch(25);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toBeGreaterThan(6);
    director.apply(update("bathroom", null, { at: 30 }));
    before = looks();
    watch(0.1);
    expect(puffs()).toBeGreaterThan(2);
  });

  it("is shown at once on a page opened in the middle of it, with no puff", () => {
    director.apply(update("bathroom", "shower", { done: 0.5 }));
    expect([looks(), heap()]).toEqual(["bare", true]);
    director.tick(1 / 30);
    expect(director.group.getObjectByName("changePuff")!.children.some((each) => each.visible)).toBe(false);
  });

  it("is the only thing he does without his clothes, in any room, also on a page opened in the middle", () => {
    // Without what's in his cloud, which is most of what it takes to make a director: here he's at home.
    const atHome = { ...VISUALS, cloud: { ...VISUALS.cloud, scenes: {} } };
    const apartment = createApartment(VISUALS);
    for (const location of ["bedroom", "bathroom", "kitchen", "livingArea"] as const) {
      for (const action of [null, ...MANDO_ACTIONS]) {
        director = createDirector(apartment, atHome, { random: () => 0.5 });
        director.apply(update(location, action, { done: 0.4 }));
        director.tick(1 / 30);
        expect(looks(), `${action} in the ${location}`).toBe(action === "shower" && location === "bathroom" ? "bare" : "dressed");
      }
    }
  }, 300_000);

  it("ends as soon as he does something else there, even if he stays where he is", () => {
    director.apply(update("bathroom", "shower", { done: 0.5 }));
    director.apply(update("bathroom", "talkToKimi", { at: 15 }));
    expect(looks()).toBe("dressed");
    expect(run(5, () => false)).toBe(0);
  });

  it("never leaves him undressed elsewhere, whatever the world jumps to and however fast", () => {
    // A repeatable stand-in for Math.random.
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const HOMES = ["bedroom", "bathroom", "kitchen", "livingArea"] as const;
    const out: readonly MandoActionName[] = ["workShift", "groceryRun", "beachTrip", "shoppingSpree", "arcadeTrip", "hobbyTrip"];
    const actions = MANDO_ACTIONS.filter((action) => !out.includes(action));
    let bare = 0;
    let showering = false;
    for (let jump = 0; jump < 150; jump++) {
      const kind = random();
      const done = random() * 0.9;
      const next =
        kind < 0.5
          ? update("bathroom", "shower", { at: jump * 15, done, pace: random() * 200 })
          : kind < 0.6
            ? update("away", "workShift", { at: jump * 15, done })
            : update(HOMES[Math.floor(random() * 4)]!, kind < 0.7 ? null : actions[Math.floor(random() * actions.length)]!, { at: jump * 15, done, pace: random() * 200 });
      // Any of his actions can also turn out to be a shower.
      showering = next.state.mando.location === "bathroom" && next.state.mando.activity?.action === "shower";
      director.apply(next);
      expect(looks() === "bare" && !showering).toBe(false);
      bare += run(random() < 0.5 ? random() : random() * 12, () => showering);
    }
    expect(bare).toBeGreaterThan(20);
  }, 300_000);

  it("leaves his clothes on the bathroom floor, off the tray and out of his way", () => {
    const apartment = createApartment(VISUALS);
    director = createDirector(apartment, VISUALS, { random: () => 0.5 });
    director.apply(update("bathroom", "shower", { done: 0.5 }));
    const clothes = director.group.getObjectByName("clothesOnFloor")!.getWorldPosition(new Vector3());
    // No part of them in the tray, the toilet or the floor.
    director.group.updateMatrixWorld(true);
    apartment.group.updateMatrixWorld(true);
    const partsOf = (group: Object3D): Box3[] => {
      const boxes: Box3[] = [];
      group.traverse((part) => part instanceof Mesh && boxes.push(new Box3().setFromObject(part, true)));
      return boxes;
    };
    const solid = [...partsOf(apartment.furniture.shower!), ...partsOf(apartment.furniture.toilet!)];
    for (const part of partsOf(director.group.getObjectByName("clothesOnFloor")!)) {
      for (const each of solid) expect(part.intersectsBox(each)).toBe(false);
      expect(part.min.y).toBeGreaterThan(VISUALS.apartment.floorThickness - 0.001);
    }
    const { x: [left, right], z: [back, front] } = VISUALS.apartment.rooms.bathroom;
    expect(clothes.x).toBeGreaterThan(left + 0.25);
    expect(clothes.x).toBeLessThan(right - 0.25);
    expect(clothes.z).toBeGreaterThan(back + 0.25);
    expect(clothes.z).toBeLessThan(front - 0.25);
    // Every way he comes and goes, from the middle of the heap.
    director.apply(update("bathroom", null, { at: 15 }));
    for (const [location, action] of [["bathroom", "shower"], ["bathroom", "scrollPhone"], ["bathroom", "shower"], ["kitchen", null]] as const) {
      director.apply(update(location, action, { at: 30 }));
      for (let time = 0; time < 12; time += 1 / 30) {
        director.tick(1 / 30);
        const { x, z } = director.mando.root.position;
        expect(Math.hypot(x - clothes.x, z - clothes.z), `${action}`).toBeGreaterThan(0.45);
      }
    }
  });
});
