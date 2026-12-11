// Checks the real Mando file (public/models/mando.glb, made by
// blender/build_mando.py) fits the viewer: his size, his pieces, his clips,
// his faces, and that sitting and lying put him where the seat and bed
// heights expect.

import { AnimationMixer, Box3, Mesh, Quaternion, Vector3, type Material, type Object3D } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CLIP_NAMES, degrees, faceName, MANDO_MOODS, VISUALS, type ClipName } from "../config/visuals";
import { createMandoFace } from "./mando-face";
import { loadMando, type MandoModel } from "./load-mando";
import { GRIPS } from "./props";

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

/** The box around every mesh pinned to one of these bones (faces left out), in the room's frame. */
function boxOf(model: MandoModel, bones: (bone: string) => boolean): Box3 {
  model.root.updateMatrixWorld(true);
  const box = new Box3();
  model.root.traverse((part) => {
    if (!(part instanceof Mesh) || !bones(boneOf(part))) return;
    for (let at: Object3D | null = part; at; at = at.parent) if (at.name.startsWith("face")) return;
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

  it("holds the controller in both claws while gaming", () => {
    for (const seconds of [0, 0.2, 0.4, 0.6]) {
      pose(model, "sitGaming", seconds);
      model.root.updateMatrixWorld(true);
      const controller = placeOf(model.pieces.gripFront!);
      // Its handles are 7 cm to each side of its middle.
      for (const [side, x] of [["Left", 0.07], ["Right", -0.07]] as const) {
        const handle = controller.clone().add(new Vector3(x, 0, 0));
        expect(placeOf(model.pieces[`grip${side}`]!).distanceTo(handle), `${side} at ${seconds} s`).toBeLessThan(0.05);
      }
    }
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
