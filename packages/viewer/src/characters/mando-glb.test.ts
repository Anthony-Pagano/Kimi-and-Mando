// Checks the real Mando file (public/models/mando.glb, made by
// blender/build_mando.py) fits the viewer: his size, his pieces, his clips,
// his faces, and that sitting and lying put him where the seat and bed
// heights expect.

import { AnimationMixer, Box3, Line3, Mesh, Quaternion, Vector3, type Material, type Object3D } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CLIP_NAMES, degrees, faceName, MANDO_MOODS, VISUALS, type ClipName, type PropHold, type PropName } from "../config/visuals";
import { createMandoFace } from "./mando-face";
import { loadMando, type MandoModel } from "./load-mando";
import { createHeldProps, GRIPS, type HeldProps } from "./props";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array };
const mando = VISUALS.characters.mando;

/** The file's bytes as their own ArrayBuffer. */
function fileBytes(): ArrayBuffer {
  const bytes = fs.readFileSync(new URL("../../public/models/mando.glb", import.meta.url));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** The bone a mesh is pinned to (its nearest "mixamorig…" ancestor), without the prefix. */
function boneOf(mesh: Object3D): string {
  for (let at: Object3D | null = mesh.parent; at; at = at.parent) if (at.name.startsWith("mixamorig")) return at.name.slice("mixamorig".length);
  return "";
}

/** The box around every mesh pinned to one of these bones (faces and what he holds left out), in the room's frame. */
function boxOf(model: MandoModel, bones: (bone: string) => boolean): Box3 {
  model.root.updateMatrixWorld(true);
  const box = new Box3();
  model.root.traverse((part) => {
    if (!(part instanceof Mesh) || !bones(boneOf(part))) return;
    for (let at: Object3D | null = part; at; at = at.parent) if (at.name.startsWith("face") || at.name.startsWith("prop:")) return;
    // Exactly, point by point: a turned piece's own box would stick out past it.
    box.expandByObject(part, true);
  });
  return box;
}

/** Plays a clip alone, `seconds` in. */
function pose(model: MandoModel, clip: ClipName, seconds: number): void {
  const mixer = new AnimationMixer(model.root);
  mixer.clipAction(model.clips.find((each) => each.name === clip)!).play();
  mixer.update(seconds);
}

let model: MandoModel;
let held: HeldProps;
beforeAll(async () => {
  // Loading in Node: the face pictures can't be decoded here (no browser
  // images), which three reports and carries on from. Shapes are all that's measured.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    // three reaches for the browser's `self` before trying to decode a picture.
    (globalThis as Record<string, unknown>).self ??= globalThis;
    model = await loadMando(fileBytes(), VISUALS);
  } finally {
    vi.restoreAllMocks();
  }
  held = createHeldProps(model, VISUALS);
});

describe("the Blender Mando file", () => {
  it("loads with every piece, clip and mood face the viewer uses", () => {
    for (const piece of ["head", "phone"]) expect(model.pieces[piece], piece).toBeDefined();
    expect(model.clips.map((clip) => clip.name).sort()).toEqual([...CLIP_NAMES].sort());
    for (const mood of MANDO_MOODS) expect(model.pieces[faceName(mood)], mood).toBeDefined();
  });

  it("has grips in both hands and in front of him, lined up with his body at rest", () => {
    // At rest (no clip playing), each grip's axes are his body's: a prop made upright and facing forward is held that way.
    model.root.updateMatrixWorld(true);
    const body = model.root.getWorldQuaternion(new Quaternion());
    for (const grip of GRIPS) {
      const piece = model.pieces[grip];
      expect(piece, grip).toBeDefined();
      expect(piece!.getWorldQuaternion(new Quaternion()).angleTo(body), grip).toBeLessThan(degrees(5));
    }
  });

  /** Where a piece is, in the room. */
  const placeOf = (piece: Object3D): Vector3 => piece.getWorldPosition(new Vector3());
  /** How far a hand's grip is from the middle of its claws. */
  function gripToClaws(side: "Right" | "Left"): number {
    model.root.updateMatrixWorld(true);
    const claws = new Box3();
    model.root.traverse((part) => {
      if (part instanceof Mesh && part.name.startsWith(`${side}Hand_claw`)) claws.expandByObject(part, true);
    });
    expect(claws.isEmpty()).toBe(false);
    return placeOf(model.pieces[`grip${side}`]!).distanceTo(claws.getCenter(new Vector3()));
  }

  it("keeps each hand's grip at its claws, whatever he's doing, and the front one before his belly", () => {
    for (const clip of CLIP_NAMES) {
      pose(model, clip, 0.4);
      for (const side of ["Right", "Left"] as const) expect(gripToClaws(side), `${clip} ${side}`).toBeLessThan(0.06);
    }
    pose(model, "idle", 0);
    model.root.updateMatrixWorld(true);
    const front = placeOf(model.pieces.gripFront!);
    expect(Math.abs(front.x)).toBeLessThan(0.03);
    expect(front.y).toBeCloseTo(0.78, 1);
    expect(front.z).toBeGreaterThan(0.28); // clear of his belly, which reaches 0.22
  });

  it("has the middle of his head where Kimi's place is measured from, lying down too", () => {
    for (const clip of ["idle", "sit", "lieDown"] as const) {
      pose(model, clip, 0);
      const middle = boxOf(model, (bone) => bone === "Head").getCenter(new Vector3());
      const marked = model.pieces.head!.localToWorld(new Vector3(0, VISUALS.characters.mando.headMiddle, 0));
      expect(marked.distanceTo(middle), clip).toBeLessThan(0.06);
    }
  });

  it("was made at his height, so the loader doesn't scale him", () => {
    const fileModel = model.pieces.body!.children[0]!;
    expect(fileModel.scale.x).toBeCloseTo(1, 3);
  });

  it("faces forward (+z): his face is in front of his head", () => {
    pose(model, "idle", 0);
    const head = model.pieces.head!.getWorldPosition(new Vector3());
    const body = boxOf(model, () => true);
    model.pieces.faceBored!.updateMatrixWorld(true);
    const faceBox = new Box3().setFromObject(model.pieces.faceBored!);
    expect(faceBox.max.z).toBeGreaterThan(head.z + 0.15);
    // Standing on the floor.
    expect(body.min.y).toBeCloseTo(0, 2);
  });

  it("has see-through face shells, so only the painted face shows over his head", () => {
    for (const mood of MANDO_MOODS) {
      let shells = 0;
      model.pieces[faceName(mood)]!.traverse((part) => {
        if (!(part instanceof Mesh) || !part.name.startsWith("face")) return;
        shells++;
        expect((part.material as Material).transparent, mood).toBe(true);
      });
      expect(shells, mood).toBe(1);
    }
  });

  it("loops every clip without a jump: each track ends where it starts", () => {
    for (const clip of model.clips) {
      for (const track of clip.tracks) {
        const size = track.getValueSize();
        const first = Array.from(track.values.slice(0, size));
        const last = Array.from(track.values.slice(-size));
        // A turn and its opposite sign are the same turn.
        const same = first.every((value, index) => Math.abs(value - last[index]!) < 1e-4) || first.every((value, index) => Math.abs(value + last[index]!) < 1e-4);
        expect(same, `${clip.name} ${track.name}`).toBe(true);
      }
      // The loop is as long as its keys: no hold at the start.
      expect(clip.tracks[0]!.times[0], clip.name).toBeCloseTo(0, 5);
    }
  });

  it("shows one face at a time, starting bored", () => {
    const face = createMandoFace(model);
    const shown = () => MANDO_MOODS.filter((mood) => model.pieces[faceName(mood)]!.visible);
    expect(shown()).toEqual(["bored"]);
    face.show("guilty");
    expect(shown()).toEqual(["guilty"]);
    face.show("bored");
  });

  it("walks in place: the director moves him, not the clip", () => {
    const hips = () => model.pieces.body!.getObjectByName("mixamorigHips")!.getWorldPosition(new Vector3());
    pose(model, "walk", 0.1);
    model.root.updateMatrixWorld(true);
    const start = hips();
    pose(model, "walk", 0.7);
    model.root.updateMatrixWorld(true);
    expect(Math.hypot(hips().x - start.x, hips().z - start.z)).toBeLessThan(0.02);
  });

  it("sits with the underside of his shorts at sitBottom, so he rests on the seat", () => {
    // What rests on the seat: his hips and thighs (shins and feet hang over the edge).
    for (const clip of ["sit", "sitPhone", "sitGaming", "eat"] as const) {
      pose(model, clip, 0.3);
      const seated = boxOf(model, (bone) => bone === "Hips" || bone.endsWith("UpLeg"));
      expect(seated.min.y, clip).toBeCloseTo(mando.sitBottom, 2);
    }
  });

  it("lies on his back with his back lieLift below his middle, so it rests on the bed", () => {
    pose(model, "lieDown", 0.3);
    const all = boxOf(model, () => true);
    const torso = boxOf(model, (bone) => bone === "Hips" || bone.startsWith("Spine"));
    // The placeholder's convention: tipped back about his feet, his back at −lieLift.
    expect(torso.min.y).toBeCloseTo(-mando.lieLift, 2);
    // Nothing hangs more than a little below his back (arms and head lie on the bed too).
    expect(all.min.y).toBeGreaterThan(-mando.lieLift - 0.03);
  });
});

// What each clip is for: his claws on the things he holds and at the places
// they work, and big enough movements to see from the audience's camera.
describe("what his clips do", () => {
  const { looks } = mando;
  const clipOf = (name: ClipName) => model.clips.find((each) => each.name === name)!;
  /** Times through a clip, `steps` of them. */
  const through = (clip: ClipName, steps = 12): number[] => Array.from({ length: steps }, (_, step) => (step / steps) * clipOf(clip).duration);
  /** Puts him `seconds` into a clip, holding these things the way the viewer hangs them. */
  function act(clip: ClipName, seconds: number, holds: readonly PropHold[] = []): void {
    pose(model, clip, seconds);
    held.show(holds);
    model.root.updateMatrixWorld(true);
    held.update();
    model.root.updateMatrixWorld(true);
  }
  const bone = (name: string): Vector3 => model.root.getObjectByName(`mixamorig${name}`)!.getWorldPosition(new Vector3());
  const grip = (side: "Right" | "Left"): Vector3 => model.pieces[`grip${side}`]!.getWorldPosition(new Vector3());
  /** The tip of his middle claw (13 cm from the wrist, as the script builds it). */
  const claw = (side: "Right" | "Left"): Vector3 => {
    const points: Vector3[] = [];
    model.root.traverse((part) => {
      if (part instanceof Mesh && part.name.startsWith(`${side}Hand_claw`)) points.push(...cornersOf(part));
    });
    const wrist = bone(`${side}Hand`);
    const far = points.reduce((best, point) => (point.distanceTo(wrist) > best.distanceTo(wrist) ? point : best));
    return far;
  };
  /** Every point of a shape, in the room. */
  function cornersOf(part: Mesh): Vector3[] {
    const at = part.geometry.getAttribute("position");
    return Array.from({ length: at.count }, (_, index) => part.localToWorld(new Vector3().fromBufferAttribute(at, index)));
  }
  /** The shown prop's parts. */
  function partsOf(prop: PropName): Mesh[] {
    const parts: Mesh[] = [];
    for (const name of GRIPS) {
      const found = model.pieces[name]!.children.find((each) => each.name === `prop:${prop}` && each.visible);
      found?.traverse((part) => part instanceof Mesh && parts.push(part));
    }
    expect(parts.length, prop).toBeGreaterThan(0);
    return parts;
  }
  /** How near a point is to the nearest of these parts (to the block each fits in; 0 inside it). */
  const gapTo = (point: Vector3, parts: readonly Mesh[]): number =>
    Math.min(
      ...parts.map((part) => {
        part.geometry.computeBoundingBox();
        const nearest = part.geometry.boundingBox!.clampPoint(part.worldToLocal(point.clone()), new Vector3());
        return part.localToWorld(nearest).distanceTo(point);
      }),
    );
  /** How far apart the furthest two of these points are. */
  const spanOf = (points: readonly Vector3[]): number => Math.max(...points.flatMap((a) => points.map((b) => a.distanceTo(b))));
  const mouth = (): Vector3 => model.pieces.head!.localToWorld(new Vector3(0.01, 0.115, 0.23));
  const skull = (): Vector3 => model.pieces.head!.localToWorld(new Vector3(0, mando.headMiddle, 0));

  it("stirs: wide circles over the pan, the blade down in it, the other claws on the counter", () => {
    const hands: Vector3[] = [];
    for (const seconds of through("stir")) {
      act("stir", seconds, looks.cookMeal.holds);
      hands.push(grip("Right"));
      const blade = new Box3();
      for (const part of partsOf("spatula")) blade.expandByObject(part, true);
      // The food's top is 0.84 up, the pan's bottom 0.76; the pan's middle is 0.2 to his right and 0.42 ahead.
      expect(blade.min.y, `at ${seconds}`).toBeGreaterThan(0.76);
      expect(blade.min.y, `at ${seconds}`).toBeLessThan(0.85);
      expect(Math.hypot(grip("Right").x + 0.2, grip("Right").z - 0.4), `at ${seconds}`).toBeLessThan(0.13);
      expect(claw("Left").y).toBeLessThan(0.82);
    }
    expect(spanOf(hands)).toBeGreaterThan(0.16);
  });

  it("scrubs: the sponge stays on the plate, both hands together, quicker than stirring", () => {
    const hands: Vector3[] = [];
    for (const seconds of through("scrub")) {
      act("scrub", seconds, looks.doDishes.holds);
      hands.push(grip("Right"));
      const plate = partsOf("plate");
      const sponge = new Vector3();
      partsOf("sponge")[0]!.getWorldPosition(sponge);
      expect(gapTo(sponge, plate), `sponge at ${seconds}`).toBeLessThan(0.07);
      expect(gapTo(grip("Left"), plate), `left at ${seconds}`).toBeLessThan(0.05);
    }
    expect(spanOf(hands)).toBeGreaterThan(0.14);
    expect(clipOf("scrub").duration).toBeLessThan(clipOf("stir").duration * 0.7);
  });

  it("washes: elbows up either side of his head, no claw inside it, then his belly", () => {
    for (const seconds of through("wash", 24)) {
      act("wash", seconds);
      for (const side of ["Right", "Left"] as const) {
        expect(claw(side).distanceTo(skull()), `${side} at ${seconds}`).toBeGreaterThan(0.25);
        if (seconds < 1.5) expect(bone(`${side}ForeArm`).y, `${side} elbow at ${seconds}`).toBeGreaterThan(bone(`${side}Arm`).y + 0.05);
      }
    }
    act("wash", 2.5);
    expect(claw("Right").y).toBeLessThan(0.75);
  });

  it("mops: the mop's head on the floor all the way along a wide sweep, both claws on the handle", () => {
    const heads: Vector3[] = [];
    for (const seconds of through("mop")) {
      act("mop", seconds, looks.deepClean.holds);
      const [handle, head] = partsOf("mop");
      const box = new Box3().expandByObject(head!, true);
      expect(box.min.y, `at ${seconds}`).toBeGreaterThan(-0.02);
      expect(box.min.y, `at ${seconds}`).toBeLessThan(0.03);
      heads.push(box.getCenter(new Vector3()));
      // The handle is 1.1 m between the middles of its round ends.
      const [low, high] = [-0.55, 0.55].map((y) => handle!.localToWorld(new Vector3(0, y, 0)));
      const along = new Line3(low, high);
      for (const side of ["Right", "Left"] as const) {
        const near = along.closestPointToPoint(grip(side), true, new Vector3());
        expect(near.distanceTo(grip(side)), `${side} at ${seconds}`).toBeLessThan(0.04);
      }
    }
    expect(spanOf(heads)).toBeGreaterThan(0.5);
  });

  it.each(["carry", "walkCarry"] as const)("%s: both claws at the box, leaning back from it", (clip) => {
    for (const seconds of through(clip)) {
      act(clip, seconds, looks.movingOut.holds);
      const box = partsOf("box");
      for (const side of ["Right", "Left"] as const) expect(gapTo(claw(side), box), `${side} at ${seconds}`).toBeLessThan(0.07);
      expect(bone("Neck").z, `at ${seconds}`).toBeLessThan(bone("Spine").z);
    }
  });

  it.each([
    ["fork", looks.eatFromFridge.holds],
    ["chopsticks", looks.eatInstantNoodles.holds],
  ] as const)("eats: the %s dips to the food, then is at his mouth while he chews", (tool, holds) => {
    const food = holds!.find((hold) => hold.hand === "left")!.prop;
    for (const seconds of [0.9, 1.1, 1.3]) {
      act("eat", seconds, holds);
      expect(gapTo(mouth(), partsOf(tool)), `at ${seconds}`).toBeLessThan(0.04);
    }
    act("eat", 0.1, holds);
    const tip = partsOf(tool).at(-1)!.localToWorld(new Vector3(0, 0.02, 0));
    expect(gapTo(tip, partsOf(food))).toBeLessThan(0.12);
    expect(tip.distanceTo(mouth())).toBeGreaterThan(0.1);
  });

  it("holds the controller in both claws while gaming, swinging with it", () => {
    const middles: Vector3[] = [];
    for (const seconds of through("sitGaming")) {
      act("sitGaming", seconds, looks.gamingMarathon.holds);
      const controller = partsOf("controller");
      for (const side of ["Right", "Left"] as const) expect(gapTo(grip(side), controller), `${side} at ${seconds}`).toBeLessThan(0.05);
      middles.push(controller[0]!.getWorldPosition(new Vector3()));
    }
    expect(spanOf(middles)).toBeGreaterThan(0.08);
  });
});
