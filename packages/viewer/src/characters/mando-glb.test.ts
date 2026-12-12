// Checks the real Mando file (public/models/mando.glb, made by
// blender/build_mando.py) fits the viewer: his size, his pieces, his clips,
// his faces, and that sitting and lying put him where the seat and bed
// heights expect.

import type { KimiActionName, MandoActionName } from "@kimi-mando/shared";
import { AnimationMixer, Box3, DoubleSide, Line3, Mesh, MeshBasicMaterial, Quaternion, Raycaster, Vector3, type Material, type MeshStandardMaterial, type Object3D } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CLIP_NAMES, degrees, faceName, MANDO_FACE_NAMES, VISUALS, type ClipName, type PropHold, type PropName, type SpotName } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { mockStartState } from "../data/mock-script";
import { createDirector, type Director } from "./director";
import { createMandoClothes } from "./mando-clothes";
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
    if (!(part instanceof Mesh) || !part.visible || !bones(boneOf(part))) return;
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
  it("loads with every piece, clip and face the viewer uses", () => {
    for (const piece of ["head"]) expect(model.pieces[piece], piece).toBeDefined();
    expect(model.clips.map((clip) => clip.name).sort()).toEqual([...CLIP_NAMES].sort());
    for (const mood of MANDO_FACE_NAMES) expect(model.pieces[faceName(mood)], mood).toBeDefined();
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
    for (const mood of MANDO_FACE_NAMES) {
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

  /** Every mesh of his body showing as he's dressed or not (his faces and what he holds left out). */
  function bodyShowing(dressed: boolean): Mesh[] {
    createMandoClothes(model.root).wear(dressed);
    const parts: Mesh[] = [];
    model.root.traverseVisible((part) => {
      if (!(part instanceof Mesh)) return;
      for (let at: Object3D | null = part; at; at = at.parent) if (at.name.startsWith("face") || at.name.startsWith("prop:")) return;
      parts.push(part);
    });
    createMandoClothes(model.root).wear(true);
    return parts;
  }
  const colourOf = (part: Mesh): string => (part.material as MeshStandardMaterial).color.getHexString();

  it("comes dressed, and is plain fur all over without his clothes", () => {
    const furry = (part: Mesh): boolean => /fur|foreArm|bare/.test(part.name);
    const fur = colourOf(bodyShowing(true).find((part) => part.name.includes("foreArm"))!);
    const body = (dressed: boolean): Mesh[] => bodyShowing(dressed).filter((part) => boneOf(part) !== "Head" && !/claw/i.test(part.name));
    expect(new Set(body(true).map(colourOf)).size).toBeGreaterThan(4);
    expect(new Set(body(false).map(colourOf))).toEqual(new Set([fur]));
    expect(body(false).some((part) => furry(part))).toBe(true);
    // As he comes out of the file.
    const names: string[] = [];
    model.root.traverseVisible((part) => names.push(part.name));
    expect(names.filter((name) => /(^|_)bare/.test(name))).toEqual([]);
  });

  it("has no gap under his clothes: fur all the way from his head to every claw and foot, whatever he's doing in the shower", () => {
    const ray = new Raycaster();
    for (const clip of ["wash", "idle", "walk"] as const) {
      const { duration } = model.clips.find(({ name }) => name === clip)!;
      for (const seconds of [0, 1, 2, 3, 4, 5, 6, 7].map((step) => (step / 8) * duration)) {
        pose(model, clip, seconds);
        model.root.updateMatrixWorld(true);
        const parts = bodyShowing(false);
        // Inside a round shape, looking any way, its far side is ahead and (drawn from outside only) its near side isn't.
        const sides = parts.map((part) => (part.material as Material).side);
        for (const part of parts) (part.material as Material).side = 2;
        const inside = (point: Vector3): boolean => {
          ray.set(point, new Vector3(0.31, 0.83, 0.46).normalize());
          const hits = new Map<Object3D, number>();
          for (const { object } of ray.intersectObjects(parts, false)) hits.set(object, (hits.get(object) ?? 0) + 1);
          return [...hits.values()].some((count) => count % 2 === 1);
        };
        const at = (name: string): Vector3 => model.root.getObjectByName(`mixamorig${name}`)!.getWorldPosition(new Vector3());
        const chains = ["Left", "Right"].flatMap((side) => [
          ["Head", "Spine2", `${side}Arm`, `${side}ForeArm`, `${side}Hand`],
          ["Spine1", "Hips", `${side}UpLeg`, `${side}Leg`, `${side}Foot`],
        ]);
        for (const chain of chains) {
          for (let link = 1; link < chain.length; link++) {
            for (let share = 0; share <= 1; share += 0.1) {
              const point = at(chain[link - 1]!).lerp(at(chain[link]!), share);
              expect(inside(point), `${clip} at ${seconds}: ${share.toFixed(1)} of the way from ${chain[link - 1]} to ${chain[link]}`).toBe(true);
            }
          }
        }
        parts.forEach((part, index) => ((part.material as Material).side = sides[index]!));
      }
    }
  }, 300_000);

  it("shows one face at a time, starting bored", () => {
    const face = createMandoFace(model);
    const shown = () => MANDO_FACE_NAMES.filter((mood) => model.pieces[faceName(mood)]!.visible);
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
    expect(Math.abs(hips().z - start.z)).toBeLessThan(0.01);
    // He sways a little over each foot.
    expect(Math.abs(hips().x - start.x)).toBeLessThan(0.05);
  });

  it.each(["walk", "walkCarry"] as const)("%s: there's always a foot on the floor, going back as fast as he goes forward", (clip) => {
    const { clipSpeed } = VISUALS.characters.walking;
    const { duration } = model.clips.find((each) => each.name === clip)!;
    /** Each shoe's points, `seconds` in. */
    const shoes = (seconds: number): Vector3[][] => {
      pose(model, clip, seconds);
      model.root.updateMatrixWorld(true);
      return ["LeftFoot", "RightFoot"].map((bone) => {
        const points: Vector3[] = [];
        model.root.traverse((part) => {
          if (!(part instanceof Mesh) || !part.visible || boneOf(part) !== bone) return;
          const at = part.geometry.getAttribute("position");
          for (let index = 0; index < at.count; index++) points.push(part.localToWorld(new Vector3().fromBufferAttribute(at, index)));
        });
        return points;
      });
    };
    const lowest = (points: readonly Vector3[]): number => Math.min(...points.map((point) => point.y));
    const highestToe = (points: readonly Vector3[]): number => Math.max(...points.map((point) => point.y)) - lowest(points);
    const FRAMES = 48;
    const STEP = duration / FRAMES;
    const flat = [0, 0];
    for (let frame = 0; frame < FRAMES; frame++) {
      const [now, next] = [shoes(frame * STEP), shoes((frame + 1) * STEP - 1e-6)];
      const feet = now.map(lowest);
      // Never hanging in the air, never sunk in.
      expect(Math.min(...feet), `frame ${frame}`).toBeGreaterThan(-0.01);
      expect(Math.min(...feet), `frame ${frame}`).toBeLessThan(0.01);
      now.forEach((points, foot) => {
        // Flat on the floor now and at the next frame: the whole shoe is no higher than the shoe is thick.
        const isFlat = [points, next[foot]!].every((each) => lowest(each) < 0.004 && highestToe(each) < 0.054);
        if (!isFlat) return;
        flat[foot]!++;
        const back = (points[0]!.z - next[foot]![0]!.z) / STEP;
        expect(back / clipSpeed, `frame ${frame}`).toBeGreaterThan(0.85);
        expect(back / clipSpeed, `frame ${frame}`).toBeLessThan(1.15);
      });
    }
    // A good third of the loop each.
    expect(Math.min(...flat)).toBeGreaterThan(FRAMES * 0.3);
  });

  it("sits with the underside of his shorts at sitBottom, so he rests on the seat", () => {
    // What rests on the seat: his hips and thighs (shins and feet hang over the edge).
    for (const clip of CLIP_NAMES.filter((name) => mando.clips.poses[name] === "sit")) {
      // Cheering, he bounces on his seat: he's down on it at the start.
      pose(model, clip, clip === "cheer" ? 0 : 0.3);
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

describe("his legs where he sits", () => {
  const { looks } = mando;
  it("hang in front of every seat, not through it, in every seated clip", () => {
    const apartment = createApartment(VISUALS);
    apartment.group.updateMatrixWorld(true);
    const furniture: Mesh[] = [];
    for (const piece of Object.values(apartment.furniture)) piece.traverse((part) => part instanceof Mesh && furniture.push(part));
    for (const part of furniture) part.geometry.computeBoundingBox();
    /** Touching, or his calves pressed a little into a soft seat, is fine. */
    const FINE = 0.055;
    /** How deep a point is inside the block a part fits in, in metres (0 or less: outside it). */
    const depthIn = (point: Vector3, part: Mesh): number => {
      const { min, max } = part.geometry.boundingBox!;
      const at = part.worldToLocal(point.clone());
      const deep = Math.min(at.x - min.x, max.x - at.x, at.y - min.y, max.y - at.y, at.z - min.z, max.z - at.z);
      // Many parts drawn as one (a stool) have room between them, so there it's their real shape that counts.
      return deep > FINE && part.geometry.hasAttribute("color") ? depthInShape(point, part) : deep;
    };
    const WAYS = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => new Vector3(x, y, z));
    /** The same for the real shape: the shortest way out of it, up, down or to a side. Going out through more faces than in, it started inside. */
    const depthInShape = (point: Vector3, part: Mesh): number => {
      const bothSides = new Mesh(part.geometry, new MeshBasicMaterial({ side: DoubleSide }));
      bothSides.matrixWorld.copy(part.matrixWorld);
      let shortest = Infinity;
      for (const way of WAYS) {
        const faces = new Raycaster(point, way).intersectObject(bothSides).map(({ face, distance }) => ({ distance, out: Math.sign(face!.normal.clone().transformDirection(part.matrixWorld).dot(way)) }));
        // How many shapes it's in, and where it's out of the last of them.
        let isIn = faces.reduce((sum, { out }) => sum + out, 0);
        if (isIn <= 0) return 0;
        const last = faces.find(({ out }) => (isIn -= out) <= 0)!.distance;
        shortest = Math.min(shortest, last);
      }
      return shortest;
    };
    const clips = CLIP_NAMES.filter((name) => mando.clips.poses[name] === "sit");
    /** A clip of one of his gags is only for where he does that action (by the furniture: his phone he uses at every seat). */
    function playsAt(clip: ClipName, spot: SpotName): boolean {
      const gags = Object.values(VISUALS.gags.mandoHome).filter((gag) => (gag.seatedClip ?? gag.clip) === clip);
      return (
        gags.length === 0 ||
        gags.some(({ during, spots }) => {
          const { where } = looks[during];
          return spots?.includes(spot) ?? (typeof where !== "object" || !("spots" in where) || Object.values(where.spots).includes(spot));
        })
      );
    }
    const deepest: string[] = [];
    for (const [name, spot] of Object.entries(VISUALS.characters.spots)) {
      if (spot.pose !== "sit") continue;
      // Only what's around him: his legs are nowhere near the rest.
      const around = new Box3(new Vector3(spot.at[0] - 1, 0, spot.at[1] - 1), new Vector3(spot.at[0] + 1, 2, spot.at[1] + 1));
      const near = furniture.filter((part) => new Box3().setFromObject(part).intersectsBox(around));
      for (const clip of clips.filter((each) => playsAt(each, name as SpotName))) {
        pose(model, clip, 1);
        model.root.position.set(spot.at[0], VISUALS.apartment.floorThickness, spot.at[1]);
        model.root.rotation.y = degrees(spot.facing);
        model.pieces.body!.position.y = (spot.seat ?? 0) - mando.sitBottom;
        model.root.updateMatrixWorld(true);
        let most = 0;
        model.root.traverse((part) => {
          // His shins and shoes.
          if (!(part instanceof Mesh) || !/(Left|Right)(Leg|Foot|ToeBase)$/.test(boneOf(part))) return;
          const points = part.geometry.getAttribute("position");
          for (let index = 0; index < points.count; index += 7) {
            const point = part.localToWorld(new Vector3().fromBufferAttribute(points, index));
            for (const each of near) most = Math.max(most, depthIn(point, each));
          }
        });
        if (most > FINE) deepest.push(`${name} ${clip} ${most.toFixed(2)}`);
      }
    }
    model.root.position.set(0, 0, 0);
    model.root.rotation.y = 0;
    model.pieces.body!.position.y = 0;
    expect(deepest).toEqual([]);
  }, 300_000);
});

describe("him asleep", () => {
  const chest = (): Box3 => boxOf(model, (bone) => bone === "Spine1");
  const head = (): Vector3 => boxOf(model, (bone) => bone === "Head").getSize(new Vector3());

  it("breathes: his belly rises and sinks enough to see, once a loop, as long as the blanket's breath, and his head stays its size", () => {
    const { seconds } = VISUALS.reactionMotion.breath;
    expect(model.clips.find((clip) => clip.name === "lieDown")!.duration).toBeCloseTo(seconds);
    pose(model, "lieDown", 0);
    const [out, headOut] = [chest().getSize(new Vector3()), head()];
    pose(model, "lieDown", seconds / 2);
    const [full, headFull] = [chest().getSize(new Vector3()), head()];
    // Centimetres, not millimetres: he's small on the screen.
    expect(full.y - out.y).toBeGreaterThan(0.06);
    expect(full.y - out.y).toBeLessThan(0.2);
    // It turns a little on the pillow, which moves its outline by a few millimetres.
    expect(headFull.distanceTo(headOut)).toBeLessThan(0.02);
    // Every other clip leaves his chest alone.
    pose(model, "idle", 0);
    expect(chest().getSize(new Vector3()).x).toBeCloseTo(out.x, 2);
  });

  it("has his legs and belly under the blanket, and his face out of it, all through a breath", () => {
    const { bed } = VISUALS.characters.spots;
    const apartment = createApartment(VISUALS);
    apartment.group.updateMatrixWorld(true);
    const blanket = apartment.pieces["bed.blanket"]!;
    const covered = (point: Vector3): boolean => new Raycaster(new Vector3(point.x, 5, point.z), new Vector3(0, -1, 0)).intersectObject(blanket, true).some((hit) => hit.point.y > point.y - 0.005);
    /** The cloth breathed in as far as he is, the way the reactions move it. */
    const breatheIn = (full: number): void => blanket.traverse((part) => void (part instanceof Mesh && part.morphTargetInfluences?.fill(full)));
    for (const seconds of [0, 2.5]) {
      pose(model, "lieDown", seconds);
      breatheIn((1 - Math.cos((seconds / VISUALS.reactionMotion.breath.seconds) * 2 * Math.PI)) / 2);
      blanket.updateMatrixWorld(true);
      model.root.position.set(bed.at[0], VISUALS.apartment.floorThickness, bed.at[1]);
      model.pieces.body!.position.y = bed.seat! + mando.lieLift;
      model.root.updateMatrixWorld(true);
      // His highest point over each 5 cm of the bed: if that's covered, so is all below it.
      const highest = new Map<string, Vector3>();
      model.root.traverse((part) => {
        if (!(part instanceof Mesh) || !/(Leg|Foot|ToeBase)$/.test(boneOf(part))) return;
        const points = part.geometry.getAttribute("position");
        for (let index = 0; index < points.count; index++) {
          const point = part.localToWorld(new Vector3().fromBufferAttribute(points, index));
          const place = `${Math.round(point.x / 0.05)},${Math.round(point.z / 0.05)}`;
          if (point.y > (highest.get(place)?.y ?? 0)) highest.set(place, point);
        }
      });
      expect(highest.size).toBeGreaterThan(50);
      for (const [place, point] of highest) expect(covered(point), `${place} at ${seconds}`).toBe(true);
      expect(covered(model.pieces.head!.localToWorld(new Vector3(0, 0.115, 0.23))), `mouth at ${seconds}`).toBe(false);
      // The claws on his belly stay under it too.
      const claws = model.pieces.gripRight!.getWorldPosition(new Vector3());
      expect(covered(claws), `claws at ${seconds}`).toBe(true);
      // It lies close on him: no more than 15 cm over his belly.
      const belly = boxOf(model, (bone) => /^(Hips|Spine|Spine1)$/.test(bone)).max.y;
      expect(new Box3().setFromObject(blanket, true).max.y - belly, `height at ${seconds}`).toBeLessThan(0.15);
    }
    model.root.position.set(0, 0, 0);
    model.pieces.body!.position.y = 0;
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
    held.update(1);
    model.root.updateMatrixWorld(true);
  }
  const bone = (name: string): Vector3 => model.root.getObjectByName(`mixamorig${name}`)!.getWorldPosition(new Vector3());
  const grip = (side: "Right" | "Left"): Vector3 => model.pieces[`grip${side}`]!.getWorldPosition(new Vector3());
  /** The tips of a hand's three claws: each one's furthest point from the wrist. */
  const clawTips = (side: "Right" | "Left"): Vector3[] => {
    const wrist = bone(`${side}Hand`);
    const tips: Vector3[] = [];
    model.root.traverse((part) => {
      if (!(part instanceof Mesh) || !part.name.startsWith(`${side}Hand_claw`)) return;
      tips.push(cornersOf(part).reduce((best, point) => (point.distanceTo(wrist) > best.distanceTo(wrist) ? point : best)));
    });
    return tips;
  };
  /** The middle of those tips. */
  const claw = (side: "Right" | "Left"): Vector3 => {
    const tips = clawTips(side);
    return tips.reduce((sum, tip) => sum.add(tip), new Vector3()).divideScalar(tips.length);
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
      found?.traverseVisible((part) => part instanceof Mesh && parts.push(part));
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

  it("stirs his noodles with the chopsticks in the food, not through the pan", () => {
    const { where } = looks.eatInstantNoodles;
    if (typeof where !== "object" || !("route" in where)) throw new Error("he makes them first");
    for (const seconds of through("stir")) {
      act("stir", seconds, where.route[0]!.holds);
      const sticks = new Box3();
      for (const part of partsOf("chopsticks")) sticks.expandByObject(part, true);
      expect(sticks.min.y, `at ${seconds}`).toBeGreaterThan(0.76);
      expect(sticks.min.y, `at ${seconds}`).toBeLessThan(0.85);
    }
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

  it("talks from his seat in clearly different poses, each held a moment", () => {
    const poses = [0.6, 1.6, 2.6, 0].map((seconds) => {
      act("sitTalk", seconds);
      return [grip("Right"), grip("Left")] as const;
    });
    // Every two of them differ by 20 cm in at least one hand.
    poses.forEach((one, index) => {
      for (const other of poses.slice(index + 1)) expect(Math.max(one[0].distanceTo(other[0]), one[1].distanceTo(other[1]))).toBeGreaterThan(0.2);
    });
    // Held: nothing moves for the 0.3 s round each of the first three.
    for (const [from, to] of [[0.45, 0.75], [1.4, 1.8], [2.4, 2.8]] as const) {
      act("sitTalk", from);
      const before = grip("Right");
      act("sitTalk", to);
      expect(grip("Right").distanceTo(before), `from ${from}`).toBeLessThan(0.04);
    }
  });

  it("talks standing in clearly different poses, each held a moment, never reaching into Kimi's place", () => {
    const holds = [0.4, 1.4, 2.4].map((from) => {
      act("talk", from);
      const [right, left] = [grip("Right"), grip("Left")];
      act("talk", from + 0.5);
      expect(grip("Right").distanceTo(right), `held from ${from}`).toBeLessThan(0.06);
      expect(grip("Left").distanceTo(left), `held from ${from}`).toBeLessThan(0.06);
      return right;
    });
    expect(holds[0]!.distanceTo(holds[1]!)).toBeGreaterThan(0.3);
    expect(holds[1]!.distanceTo(holds[2]!)).toBeGreaterThan(0.3);
    expect(holds[2]!.distanceTo(holds[0]!)).toBeGreaterThan(0.3);
    // She hovers at his left, by his head.
    for (const seconds of through("talk", 18)) {
      act("talk", seconds);
      expect(grip("Left").x, `at ${seconds}`).toBeLessThan(0.45);
    }
  });

  it("shifts his weight while he stands about, his feet staying where they are, and scratches his belly", () => {
    const feet = (): Vector3[] => ["LeftFoot", "RightFoot"].map(bone);
    act("idle", 0);
    const [start, middle] = [feet(), bone("Hips").x];
    const swing = through("idle", 24).map((seconds) => {
      act("idle", seconds);
      feet().forEach((foot, index) => expect(foot.distanceTo(start[index]!), `at ${seconds}`).toBeLessThan(0.015));
      return bone("Hips").x - middle;
    });
    expect(Math.max(...swing)).toBeGreaterThan(0.03);
    expect(Math.min(...swing)).toBeLessThan(-0.03);
    act("idle", 3.1);
    expect(Math.abs(grip("Left").x)).toBeLessThan(0.25);
    expect(grip("Left").z).toBeGreaterThan(0.25);
  });

  it("films himself: the phone still, clear of his face, its screen turned to it, the other hand talking", () => {
    const [phones, hands]: [Vector3[], Vector3[]] = [[], []];
    for (const seconds of through("vlog")) {
      act("vlog", seconds, [looks.filmContent.inRoom!.livingArea!.phone!]);
      const [, screen] = partsOf("phone");
      phones.push(grip("Right"));
      hands.push(grip("Left"));
      expect(phones.at(-1)!.x, `at ${seconds}`).toBeLessThan(-0.35);
      // The screen faces backwards out of the phone; the way to his face from there is within 40 degrees of it.
      const out = new Vector3(0, 0, -1).transformDirection(screen!.matrixWorld);
      const toFace = mouth().sub(screen!.getWorldPosition(new Vector3()));
      expect(out.angleTo(toFace), `at ${seconds}`).toBeLessThan(degrees(40));
      expect(hands.at(-1)!.y, `at ${seconds}`).toBeLessThan(1.1);
    }
    expect(spanOf(phones)).toBeLessThan(0.05);
    expect(spanOf(hands)).toBeGreaterThan(0.3);
  });

  it("types: each claw down on the keys in turn, never through them", () => {
    // In his frame the laptop's keys are 0.66 up.
    const keys = 0.66;
    const down = { Right: [] as number[], Left: [] as number[] };
    for (const seconds of through("type", 16)) {
      act("type", seconds);
      for (const side of ["Right", "Left"] as const) {
        const lowest = Math.min(...clawTips(side).map((tip) => tip.y));
        expect(lowest, `${side} at ${seconds}`).toBeGreaterThan(keys - 0.01);
        if (lowest < keys + 0.02) down[side].push(seconds);
      }
    }
    expect(down.Right.length).toBeGreaterThan(0);
    expect(down.Left.length).toBeGreaterThan(0);
    // Never both at once.
    expect(down.Right.filter((seconds) => down.Left.includes(seconds))).toEqual([]);
  });

  it("searches: bent over rummaging, then upright for a slow look each way, claws on his hips", () => {
    const lean = (): number => bone("Neck").z - bone("Hips").z;
    const looking = (): number => new Vector3(0, 0, 1).transformDirection(model.pieces.head!.matrixWorld).x;
    act("search", 0.5);
    expect(lean()).toBeGreaterThan(0.2);
    expect(grip("Right").distanceTo(grip("Left"))).toBeGreaterThan(0.4);
    act("search", 2.8);
    expect(lean()).toBeLessThan(0.05);
    expect(looking()).toBeLessThan(-0.4);
    const onHips = (): void => {
      for (const side of ["Right", "Left"] as const) {
        expect(Math.abs(grip(side).y - bone("Hips").y), side).toBeLessThan(0.25);
        expect(Math.abs(grip(side).x), side).toBeGreaterThan(0.2);
        // Elbows out.
        expect(Math.abs(bone(`${side}ForeArm`).x), side).toBeGreaterThan(Math.abs(grip(side).x) + 0.1);
      }
    };
    onHips();
    act("search", 4.5);
    expect(looking()).toBeGreaterThan(0.4);
    onHips();
  });

  it("scrolls low and slumped, holds his posts and his chart out low before him, away from his face, and only holds the phone to his ear to call", () => {
    const phone = (prop: PropName = "phone"): Vector3 => partsOf(prop)[0]!.getWorldPosition(new Vector3());
    act("sitPhone", 0.3, [looks.scrollPhone.phone!]);
    const [scroll, scrollLeft] = [phone(), grip("Left")];
    act("phoneClose", 1.1, [looks.checkFollowerStats.phone!]);
    const [stats, statsRight] = [phone("phoneChart"), grip("Right")];
    expect(scroll.y).toBeLessThan(1.1);
    expect(scrollLeft.y).toBeLessThan(0.65);
    expect(stats.y).toBeLessThan(1);
    // At his right ear, clear of his head.
    act("phoneCall", 2, [looks.orderTakeout.phases![0]!.phone!]);
    const head = model.pieces.head!.localToWorld(new Vector3(0, mando.headMiddle, 0));
    expect(phone().x).toBeLessThan(head.x - 0.2);
    expect(phone().distanceTo(head)).toBeLessThan(0.36);
    // In his right claws.
    expect(statsRight.distanceTo(stats)).toBeLessThan(0.15);
    // However far he leans in, his face stays well clear of it.
    for (const [clip, { phone }] of [["phoneClose", looks.checkFollowerStats], ["phoneUp", looks.postContent]] as const) {
      for (const seconds of through(clip)) {
        act(clip, seconds, [phone!]);
        expect(gapTo(mouth(), partsOf(phone!.prop)), `${clip} at ${seconds}`).toBeGreaterThan(0.12);
        expect(gapTo(skull(), partsOf(phone!.prop)), `${clip} at ${seconds}`).toBeGreaterThan(0.3);
      }
    }
  });

  /** How much a thing's front (towards +z) faces the audience, as they are to him on the couch, 59 degrees round to his right and 30 up: 1 straight at them, 0 side on, below 0 turned away. */
  const facesAudience = (part: Mesh): number => new Vector3(0, 0, 1).transformDirection(part.matrixWorld).dot(new Vector3(-0.742, 0.5, 0.446));

  it("counts along the bars on his phone, one after another, its screen turned up and to his right, where the audience is", () => {
    const phone = looks.checkFollowerStats.phone!;
    /** Where his claws are along the chart, from its left end to its right, each time they touch it. */
    const along = [0.3, 0.8, 1.3, 1.8].map((seconds) => {
      act("phoneClose", seconds, [phone]);
      const [, screen, ...bars] = partsOf("phoneChart");
      expect(facesAudience(screen!), `at ${seconds}`).toBeGreaterThan(0.7);
      expect(gapTo(claw("Left"), bars), `at ${seconds}`).toBeLessThan(0.08);
      return screen!.worldToLocal(claw("Left")).x;
    });
    for (const step of [1, 2, 3]) expect(along[step], `bar ${step + 1}`).toBeGreaterThan(along[step - 1]! + 0.03);
  });

  it("sends his video off with a swipe: his claws go up the screen with the card, and then he holds the phone in both", () => {
    const hold = looks.postContent.phone!;
    const { away, back } = hold.sends!;
    /** Him, and the screen, at a moment of the clip. */
    const at = (seconds: number): { card: Object3D; gap: number; up: number } => {
      act("phoneUp", seconds, [hold]);
      held.update(0, { playing: "phoneUp", seconds });
      model.root.updateMatrixWorld(true);
      const phone = partsOf("phonePost");
      const card = model.pieces.gripRight!.getObjectByName("prop:phonePost")!.getObjectByName("card")!;
      return { card, gap: gapTo(claw("Left"), phone), up: card.parent!.worldToLocal(claw("Left")).y };
    };
    // Over the card as it begins, and at the top of the screen or past it as it ends.
    const [begins, ends] = [at(away[0]), at(away[1])];
    expect(begins.gap).toBeLessThan(0.06);
    expect(begins.up).toBeLessThan(0.03);
    expect(ends.up).toBeGreaterThan(0.15);
    expect(ends.card.visible).toBe(false);
    for (const seconds of [3.1, 3.6, back[0] - 0.45]) {
      const { gap } = at(seconds);
      expect(gap, `left at ${seconds}`).toBeLessThan(0.07);
      expect(gapTo(grip("Right"), partsOf("phonePost")), `right at ${seconds}`).toBeLessThan(0.05);
    }
  });

  it("makes his call with the phone flat against his head, touching it but never cutting in, and the menu where he and the audience can read it", () => {
    const { phone, holds } = looks.orderTakeout.phases![0]!;
    for (const seconds of through("phoneCall", 8)) {
      act("phoneCall", seconds, [...holds!, phone!]);
      const skin: Vector3[] = [];
      model.pieces.head!.traverse((part) => part instanceof Mesh && part.parent === model.pieces.head && skin.push(...cornersOf(part)));
      // How far each point of his head is from the phone, or (below 0) how deep in it.
      const gaps = partsOf("phone").flatMap((part) => {
        part.geometry.computeBoundingBox();
        const { min, max } = part.geometry.boundingBox!;
        return skin.map((point) => {
          const at = part.worldToLocal(point.clone());
          const outside = [min.x - at.x, at.x - max.x, min.y - at.y, at.y - max.y, min.z - at.z, at.z - max.z];
          const most = Math.max(...outside);
          return most <= 0 ? most : Math.hypot(...outside.map((each) => Math.max(0, each)));
        });
      });
      const nearest = Math.min(...gaps);
      expect(nearest, `at ${seconds}`).toBeGreaterThan(-0.004);
      expect(nearest, `at ${seconds}`).toBeLessThan(0.02);
      // Near enough to read, and not on his nose.
      expect(gapTo(mouth(), partsOf("menu")), `at ${seconds}`).toBeGreaterThan(0.1);
      expect(gapTo(mouth(), partsOf("menu")), `at ${seconds}`).toBeLessThan(0.4);
      // Its two halves, its first part and its fifth.
      const [leftHalf, , , , rightHalf] = partsOf("menu");
      for (const half of [leftHalf!, rightHalf!]) expect(facesAudience(half), `at ${seconds}`).toBeGreaterThan(0.6);
    }
  }, 300_000);

  it("holds up what he found beside his head, not before his face as the audience sees it, then puts it down", () => {
    for (const hold of Object.values(VISUALS.found.holds)) {
      for (const seconds of [0.4, 1, 1.7, 2.4]) {
        act("found", seconds, [hold]);
        const at = partsOf(hold.prop)[0]!.getWorldPosition(new Vector3());
        expect(at.y, `${hold.prop} at ${seconds}`).toBeGreaterThan(1.2);
        // Out at his right and behind his shoulder.
        expect(at.x, `${hold.prop} at ${seconds}`).toBeLessThan(-0.45);
        expect(at.z, `${hold.prop} at ${seconds}`).toBeLessThan(0);
      }
      act("found", 3, [hold]);
      expect(grip("Right").y).toBeLessThan(0.8);
    }
  });

  it("cheers with his phone punched up and his chin high, and slumps with it in his lap and his head down, shaking it", () => {
    const held = [looks.postContent.phone!];
    const phone = (): Vector3 => partsOf("phonePost")[0]!.getWorldPosition(new Vector3());
    // Up three times, and down between.
    const [up, down] = [[0.42, 0.9, 1.34], [0.2, 0.68, 1.14]].map((times) =>
      times.map((seconds) => {
        act("cheer", seconds, held);
        return { phone: phone(), mouth: mouth().y };
      }),
    );
    for (const high of up!) {
      for (const low of down!) expect(high.phone.y).toBeGreaterThan(low.phone.y + 0.12);
      // Out at his right, so it isn't in front of his face.
      expect(high.phone.x).toBeLessThan(-0.4);
    }
    // Low by the time the reaction's short stop is half over, and still low at the end of it.
    for (const seconds of [0.85, 1.6, 2.5]) {
      act("slump", seconds, held);
      expect(phone().y, `at ${seconds}`).toBeLessThan(0.75);
      expect(grip("Left").y, `at ${seconds}`).toBeLessThan(0.65);
      expect(mouth().y, `at ${seconds}`).toBeLessThan(up![0]!.mouth - 0.1);
    }
    const turns = [1.25, 1.65, 2.05].map((seconds) => {
      act("slump", seconds, held);
      return mouth().x;
    });
    expect(turns[1]! - turns[0]!).toBeGreaterThan(0.05);
    expect(turns[1]! - turns[2]!).toBeGreaterThan(0.05);
  });
});

describe("the real Mando in the home", () => {
  const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
  const { time } = start;
  const HOUR = 3_600_000;
  const ends = { startedAt: time, endsAt: time + HOUR };
  /** A page opened with him at something, and Kimi too, this far through it. */
  async function opened(action: MandoActionName, hers: KimiActionName, done: number): Promise<Director> {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const loaded = await loadMando(fileBytes(), VISUALS);
    vi.restoreAllMocks();
    // Without gags: those have their own tests, and in some of them she puts her list away for a moment.
    const noGags = { ...VISUALS, gags: { ...VISUALS.gags, kimi: {}, mandoHome: {}, kimiHome: {} } };
    const director = createDirector(createApartment(VISUALS), noGags, { random: () => 0.5, mando: loaded });
    const mando = { ...start.mando, location: "livingArea" as const, activity: { action, ...ends } };
    const kimi = { ...start.kimi, activity: { action: hers, words: "", ...ends } };
    director.apply({ state: { ...start, time: time + done * HOUR, items: { phone: "withMando", controller: "livingArea" }, mando, kimi }, log: [], pace: 0 });
    return director;
  }

  it("keeps Kimi's list of his failures out while he searches beside her, however his head sways", async () => {
    // In each of the places he searches.
    for (const done of [0.1, 0.5, 0.9]) {
      const director = await opened("searchForItem", "bringUpPastFailures", done);
      const list = director.kimi.root.getObjectByName("failureList")!;
      let changes = 0;
      let out = false;
      for (let frame = 0; frame < 25 * 30; frame++) {
        director.tick(1 / 30);
        if (list.visible !== out) changes += 1;
        out = list.visible;
      }
      expect([changes, out], `${done} through`).toEqual([1, true]);
    }
  }, 300_000);

  it("swipes the video card off his screen in time with the clip he's in", async () => {
    const { away, fills } = mando.looks.postContent.phone!.sends!;
    const director = await opened("postContent", "wait", 0.1);
    const card = director.mando.pieces.gripRight!.getObjectByName("prop:phonePost")!.getObjectByName("card")!;
    /** When it goes off the screen, in seconds since he began. */
    let gone = Infinity;
    for (let frame = 1; frame < fills[1] * 30; frame++) {
      director.tick(1 / 30);
      if (!card.visible) gone = Math.min(gone, frame / 30);
    }
    expect(gone).toBeGreaterThan(away[0]);
    expect(gone).toBeLessThan(away[1] + 0.1);
  }, 300_000);
});
