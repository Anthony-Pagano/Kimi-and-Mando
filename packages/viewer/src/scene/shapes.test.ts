import { Box3, Color, MeshStandardMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, type Part } from "../config/visuals";
import { makePart } from "./shapes";

/** The size of a mesh's own shape (before it's moved or turned). */
function shapeSize(part: Part): Vector3 {
  const mesh = makePart(part, VISUALS);
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.getSize(new Vector3());
}

describe("makePart", () => {
  const box: Part = { shape: "box", size: [1, 0.5, 2], at: [1, 2, 3], color: "#F28C5B" };

  it("puts the part at its position in its colour", () => {
    const mesh = makePart(box, VISUALS);
    expect(mesh.position.toArray()).toEqual([1, 2, 3]);
    expect((mesh.material as MeshStandardMaterial).color).toEqual(new Color("#F28C5B"));
  });

  it("makes every part matte, casting and catching shadows", () => {
    const mesh = makePart(box, VISUALS);
    const material = mesh.material as MeshStandardMaterial;
    expect(material.roughness).toBe(VISUALS.matte.roughness);
    expect(material.metalness).toBe(VISUALS.matte.metalness);
    expect(mesh.castShadow).toBe(true);
    expect(mesh.receiveShadow).toBe(true);
  });

  it("doesn't glow unless asked, and glows in its glow colour when asked", () => {
    const plain = makePart(box, VISUALS).material as MeshStandardMaterial;
    expect(plain.emissive).toEqual(new Color("#000000"));
    const lit = makePart({ ...box, glow: "#FFF1DA" }, VISUALS).material as MeshStandardMaterial;
    expect(lit.emissive).toEqual(new Color("#FFF1DA"));
    expect(lit.emissiveIntensity).toBe(VISUALS.glowIntensity);
  });

  it("turns the part by the given degrees", () => {
    const mesh = makePart({ ...box, turn: [0, 90, 0] }, VISUALS);
    expect(mesh.rotation.y).toBeCloseTo(Math.PI / 2);
  });

  it("builds each shape at its configured size", () => {
    expect(shapeSize(box).toArray().map((n) => +n.toFixed(3))).toEqual([1, 0.5, 2]);
    const cylinder = shapeSize({ shape: "cylinder", radius: 0.3, height: 1, at: [0, 0, 0], color: "#fff" });
    expect(cylinder.x).toBeCloseTo(0.6, 2);
    expect(cylinder.y).toBeCloseTo(1, 3);
    const sphere = shapeSize({ shape: "sphere", radius: 0.5, at: [0, 0, 0], color: "#fff" });
    expect(sphere.y).toBeCloseTo(1, 3);
    const capsule = shapeSize({ shape: "capsule", radius: 0.1, length: 0.6, at: [0, 0, 0], color: "#fff" });
    expect(capsule.y).toBeCloseTo(0.8, 3);
    const torus = shapeSize({ shape: "torus", radius: 0.4, tube: 0.05, at: [0, 0, 0], color: "#fff" });
    expect(torus.x).toBeCloseTo(0.9, 2);
  });

  it("stretches a sphere into a blob", () => {
    const mesh = makePart(
      { shape: "sphere", radius: 0.5, stretch: [2, 1, 0.5], at: [0, 0, 0], color: "#fff" },
      VISUALS,
    );
    const size = new Box3().setFromObject(mesh).getSize(new Vector3());
    expect(size.x).toBeCloseTo(2, 2);
    expect(size.z).toBeCloseTo(0.5, 2);
  });

  it("rounds a cylinder's rims instead of leaving sharp edges", () => {
    // A sharp cylinder is full width right up to its top. A rounded one is
    // narrower at the very top, where the rim curves in.
    const mesh = makePart({ shape: "cylinder", radius: 0.5, height: 1, at: [0, 0, 0], color: "#fff" }, VISUALS);
    const position = mesh.geometry.getAttribute("position");
    let widestAtTop = 0;
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getY(i) - 0.5) < 1e-6) {
        widestAtTop = Math.max(widestAtTop, Math.hypot(position.getX(i), position.getZ(i)));
      }
    }
    expect(widestAtTop).toBeLessThan(0.5 * (1 - VISUALS.rounding.cylinderRim) + 1e-6);
  });
});
