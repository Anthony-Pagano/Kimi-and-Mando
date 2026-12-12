// His gags while he's busy (filming, the late-night grind, a deep clean, the
// shower, moving out), with his real model: they slip in and out of what he's
// doing without a jump, and leave everything as it was.

import { AnimationMixer, Object3D, Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CLIP_NAMES, VISUALS, type ClipName, type MandoGag, type PropHold, type SpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { buildThing, createThingMover } from "../scene/moving-things";
import { hisGagsFor } from "./home-gags";
import { loadMando, type MandoModel } from "./load-mando";
import { mandoNow } from "./look-now";
import { createHeldProps, type HeldProps } from "./props";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array };
const BUSY = ["filmContent", "lateNightGrind", "deepClean", "shower", "movingOut"] as const;
const gags: readonly (readonly [string, MandoGag])[] = Object.entries(VISUALS.gags.mandoHome).filter(([, { during }]) => (BUSY as readonly string[]).includes(during));
/** What he plays and holds for the action itself. */
const usual = ({ during, spots }: MandoGag): { readonly clip: ClipName; readonly holds: readonly PropHold[] } => {
  const look = VISUALS.characters.mando.looks[during];
  const change = { ...look, ...(during === "filmContent" ? look.inRoom?.[spots?.includes("livingFilm") ? "livingArea" : "bedroom"] : {}) };
  return { clip: change.clip!, holds: change.holds ?? [] };
};

let mando: MandoModel;
let held: HeldProps;
beforeAll(async () => {
  // The face pictures can't be decoded here (no browser images), which three reports and carries on from.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    (globalThis as Record<string, unknown>).self ??= globalThis;
    const bytes = fs.readFileSync(new URL("../../public/models/mando.glb", import.meta.url));
    mando = await loadMando(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, VISUALS);
  } finally {
    vi.restoreAllMocks();
  }
  held = createHeldProps(mando, VISUALS);
});

/** Puts him in a clip, so many seconds into it (its last moment, if it's over). */
function pose(name: ClipName, seconds: number): void {
  const clip = mando.clips.find((each) => each.name === name)!;
  const mixer = new AnimationMixer(mando.root);
  mixer.clipAction(clip).play();
  mixer.setTime(Math.min(seconds, clip.duration - 1e-4));
  mando.root.updateMatrixWorld(true);
}
/** His bones as they are now. */
function bones(): Map<string, { readonly at: Vector3; readonly turn: Quaternion }> {
  const found = new Map<string, { at: Vector3; turn: Quaternion }>();
  mando.root.traverse((each) => each.name.startsWith("mixamorig") && found.set(each.name, { at: each.getWorldPosition(new Vector3()), turn: each.getWorldQuaternion(new Quaternion()) }));
  return found;
}
/** Where what he holds is, now. */
function heldAt(holds: readonly PropHold[]): { readonly at: Vector3; readonly turn: Quaternion } {
  held.show(holds);
  held.update(1);
  mando.root.updateMatrixWorld(true);
  held.update(0);
  mando.root.updateMatrixWorld(true);
  const { prop: what, hand } = holds[0]!;
  const grip = ({ right: "gripRight", left: "gripLeft", front: "gripFront" } as const)[hand];
  const prop = mando.pieces[grip]!.getObjectByName(`prop:${what}`)!;
  return { at: prop.getWorldPosition(new Vector3()), turn: prop.getWorldQuaternion(new Quaternion()) };
}

describe("his gags while he's busy", () => {
  it("gives each thing he does two at least, at every place where he does it, or he'd run out", () => {
    const { mando: him, items } = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
    const few: string[] = [];
    for (const action of BUSY) {
      const places = new Map<SpotName, Set<string>>();
      for (const location of ["bedroom", "bathroom", "kitchen", "livingArea"] as const) {
        for (const at of [0.02, 0.1, 0.3, 0.55, 0.8]) {
          const look = mandoNow({ ...him, location, activity: { action, startedAt: 0, endsAt: 1000, boosts: { preppedMeal: false } } }, items, at * 1000, null, VISUALS);
          // In a room where he can't do it, he only stands about.
          if (look.target === "away" || look.target === VISUALS.characters.roomSpots[location].idle) continue;
          const fit = hisGagsFor({ action, look, items, clips: new Set(CLIP_NAMES) }, VISUALS);
          places.set(look.target, new Set([...(places.get(look.target) ?? []), ...fit]));
        }
      }
      // Where he only puts a box down, there's no time for one.
      for (const [place, fit] of places) if (fit.size < 2 && place !== "boxPile") few.push(`${action} at ${place}: ${[...fit].join()}`);
    }
    expect(few).toEqual([]);
  });

  it("starts and ends each in the first pose of the action's own clip", () => {
    const jumps: string[] = [];
    for (const [name, gag] of gags) {
      pose(usual(gag).clip, 0);
      const before = bones();
      for (const seconds of [0, gag.seconds]) {
        pose(gag.clip, seconds);
        for (const [bone, { at, turn }] of bones()) {
          const was = before.get(bone)!;
          if (at.distanceTo(was.at) > 0.01 || turn.angleTo(was.turn) > 0.04) jumps.push(`${name} at ${seconds} s: ${bone}`);
        }
      }
    }
    expect(jumps).toEqual([]);
  });

  it("lasts as long as its clip, and everything in it is over by then", () => {
    for (const [name, { clip, seconds, faces = [], things = {}, turns, off }] of gags) {
      expect(mando.clips.find((each) => each.name === clip)?.duration, name).toBeCloseTo(seconds, 1);
      for (const { at } of faces) expect(at, name).toBeLessThan(seconds);
      for (const { keys } of Object.values(things)) expect(keys.at(-1)!.at, name).toBeLessThanOrEqual(seconds);
      if (turns) expect(turns.keys.at(-1)![1], name).toBe(0);
      if (off) expect(off.to, name).toBeLessThan(seconds);
    }
  });

  it("takes the mop over exactly where he had it, and gives it back there", () => {
    for (const [name, gag] of gags.filter(([, { during }]) => during === "deepClean")) {
      const { clip, holds } = usual(gag);
      pose(clip, 0);
      const before = heldAt(holds);
      for (const seconds of [0, gag.seconds]) {
        pose(gag.clip, seconds);
        const now = heldAt(gag.holds!);
        expect(now.at.distanceTo(before.at), `${name} at ${seconds} s`).toBeLessThan(0.01);
        expect(now.turn.angleTo(before.turn), `${name} at ${seconds} s`).toBeLessThan(0.04);
      }
    }
  });

  it("starts and ends with the box in his arms as he carries it, and has nothing else of its own left", () => {
    const set = new Object3D();
    set.name = "set";
    const { gripRight, gripLeft, head } = mando.pieces;
    const mover = createThingMover({ set, right: gripRight!, left: gripLeft!, head: head! });
    for (const [name, gag] of gags) {
      for (const [what, { parts, keys }] of Object.entries(gag.things ?? {})) {
        const thing = buildThing(what, parts, VISUALS);
        set.add(thing);
        const isBox = gag.during === "movingOut" && what === "box";
        // The whole rug lies where the real one does, which is out of sight until the gag is over.
        const isRug = name === "rugSweep" && what === "rug";
        for (const seconds of isBox ? [0, gag.seconds] : [gag.seconds]) {
          pose(gag.clip, seconds);
          set.updateMatrixWorld(true);
          mover.look();
          mover.put(thing, keys, seconds);
          expect(thing.visible, `${what} in ${name} at ${seconds} s`).toBe(isBox || isRug);
          if (!isBox) continue;
          set.updateMatrixWorld(true);
          const { at, turn } = heldAt(usual(gag).holds);
          // The middle of the box he carries is a little in front of where he holds it.
          const middle = new Vector3(0, 0, 0.12).applyQuaternion(turn).add(at);
          expect(thing.getWorldPosition(new Vector3()).distanceTo(middle), `${name} at ${seconds} s`).toBeLessThan(0.01);
          expect(thing.getWorldQuaternion(new Quaternion()).angleTo(turn), `${name} at ${seconds} s`).toBeLessThan(0.04);
        }
        set.remove(thing);
      }
    }
  });

  it("keeps his claws out of his head", () => {
    const { headMiddle } = VISUALS.characters.mando;
    const inside: string[] = [];
    for (const [name, gag] of gags) {
      for (let seconds = 0; seconds < gag.seconds; seconds += 0.05) {
        pose(gag.clip, seconds);
        for (const side of ["Right", "Left"] as const) {
          const claws = mando.pieces.head!.worldToLocal(mando.pieces[`grip${side}`]!.getWorldPosition(new Vector3()));
          const deep = 0.25 - claws.distanceTo(new Vector3(0, headMiddle, 0));
          if (deep > 0.01) inside.push(`${name} at ${seconds.toFixed(2)} s: ${side}, ${(deep * 100).toFixed(1)} cm`);
        }
      }
    }
    expect(inside).toEqual([]);
  });
});
