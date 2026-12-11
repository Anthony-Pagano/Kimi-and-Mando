// Checks the real Kimi file (public/models/kimi.glb, made by
// blender/build_kimi.py) fits the viewer: her pieces, her size and where
// they turn about (both as the placeholder's), her face, and that her
// motion moves her.

import { Box3, Mesh, Vector3, type Material, type Object3D } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimiAnimator } from "./kimi-motion";
import { loadKimi } from "./load-kimi";
import { createKimi, type CharacterModel } from "./models";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array };

function fileBytes(): ArrayBuffer {
  const bytes = fs.readFileSync(new URL("../../public/models/kimi.glb", import.meta.url));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** The box around a model, exactly (point by point), in the room's frame. */
function boxOf(model: CharacterModel): Box3 {
  model.root.updateMatrixWorld(true);
  return new Box3().setFromObject(model.root, true);
}

const placeholder = createKimi(VISUALS);
let kimi: CharacterModel;
beforeAll(async () => {
  // Loading in Node: her face picture can't be decoded here (no browser
  // images), which three reports and carries on from.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    (globalThis as Record<string, unknown>).self ??= globalThis;
    kimi = await loadKimi(fileBytes(), VISUALS);
  } finally {
    vi.restoreAllMocks();
  }
});

describe("the Blender Kimi file", () => {
  it("has every piece her motion turns, and her face", () => {
    for (const piece of VISUALS.characters.kimi.glb.pieces) expect(kimi.pieces[piece], piece).toBeDefined();
    expect(kimi.root.getObjectByName("face")).toBeDefined();
  });

  it("is the placeholder's size, standing on the floor", () => {
    const real = boxOf(kimi).getSize(new Vector3());
    const stand = boxOf(placeholder).getSize(new Vector3());
    // Within 15%: the real one adds spines and a curled tail.
    for (const axis of ["x", "y", "z"] as const) expect(Math.abs(real[axis] / stand[axis] - 1), axis).toBeLessThan(0.15);
    expect(boxOf(kimi).min.y).toBeCloseTo(0, 2);
  });

  it("turns each piece about the same point as the placeholder, at the same resting angle", () => {
    for (const name of VISUALS.characters.kimi.glb.pieces) {
      const real = kimi.pieces[name]!;
      const stand = placeholder.pieces[name]!;
      expect(real.position.distanceTo(stand.position), name).toBeLessThan(1e-4);
      expect(real.quaternion.angleTo(stand.quaternion), name).toBeLessThan(1e-3);
      // Hung from her body, as on the placeholder, so it follows her bob and squash.
      if (name !== "body") {
        expect(stand.parent, name).toBe(placeholder.pieces.body);
        expect(real.parent, name).toBe(kimi.pieces.body);
      }
    }
  });

  it("rests her body and head unturned and full size: her motion sets those outright", () => {
    for (const name of ["body", "head"]) {
      const piece = kimi.pieces[name]!;
      expect(piece.quaternion.angleTo(placeholder.pieces[name]!.quaternion), name).toBeLessThan(1e-6);
      expect(piece.scale.toArray(), name).toEqual([1, 1, 1]);
    }
  });

  it("has her snout where her smoke and flame come from", () => {
    // The snout point (head frame) is just in front of the snout: the nearest of her surface is close by.
    kimi.root.updateMatrixWorld(true);
    const snout = kimi.pieces.head!.localToWorld(new Vector3(...VISUALS.characters.kimi.moods.snout));
    let nearest = Infinity;
    kimi.pieces.head!.traverse((part: Object3D) => {
      if (!(part instanceof Mesh) || part.name.startsWith("face")) return;
      nearest = Math.min(nearest, new Box3().setFromObject(part, true).distanceToPoint(snout));
    });
    expect(nearest).toBeLessThan(0.02);
    // And in front of her snout, not inside it: the puffs come out of it.
    // (At rest she faces +z with her head unturned, so the room's z is her head's.)
    const snoutPart = kimi.pieces.head!.getObjectByName("snout")!;
    expect(snout.z).toBeGreaterThan(new Box3().setFromObject(snoutPart, true).max.z);
  });

  it("wears her face on a see-through shell", () => {
    const face = kimi.root.getObjectByName("face") as Mesh;
    expect((face.material as Material).transparent).toBe(true);
  });

  it("moves with her motion: wings flap, tail sways, body bobs", () => {
    const animator = createKimiAnimator(kimi, VISUALS);
    const before = {
      wing: kimi.pieces.wingLeft!.rotation.z,
      tail: kimi.pieces.tail!.rotation.y,
      body: kimi.pieces.body!.position.y,
    };
    animator.update(0.13, { speed: 0, lookAt: null, speaker: null });
    expect(kimi.pieces.wingLeft!.rotation.z).not.toBeCloseTo(before.wing, 3);
    expect(kimi.pieces.tail!.rotation.y).not.toBeCloseTo(before.tail, 3);
    expect(kimi.pieces.body!.position.y).not.toBeCloseTo(before.body, 4);
  });
});
