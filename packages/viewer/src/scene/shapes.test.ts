import { Box3, Color, FrontSide, MeshStandardMaterial, Raycaster, Vector3, type BufferAttribute, type BufferGeometry, type Mesh } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, type Part } from "../config/visuals";
import { asOne, buildGroup, makePart } from "./shapes";

/** The sides of a shape's triangles that no other triangle shares: none, if it's closed all round. */
function openSides(geometry: BufferGeometry): string[] {
  const position = geometry.getAttribute("position");
  const name = (index: number): string => [position.getX(index), position.getY(index), position.getZ(index)].map((n) => (n + 0).toFixed(5).replace("-0.00000", "0.00000")).join();
  const corners = [...geometry.index!.array].map(name);
  const sides = new Map<string, number>();
  for (let i = 0; i < corners.length; i += 3) {
    for (const [from, to] of [[0, 1], [1, 2], [2, 0]] as const) {
      const side = [corners[i + from]!, corners[i + to]!].sort().join(" ");
      sides.set(side, (sides.get(side) ?? 0) + 1);
    }
  }
  return [...sides].filter(([, count]) => count < 2).map(([side]) => side);
}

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

  it("shades from its lit side, so no light comes out under a wall", () => {
    expect((makePart(box, VISUALS).material as MeshStandardMaterial).shadowSide).toBe(FrontSide);
  });

  it("doesn't glow unless asked, and glows in its glow colour when asked", () => {
    const plain = makePart(box, VISUALS).material as MeshStandardMaterial;
    expect(plain.emissive).toEqual(new Color("#000000"));
    const lit = makePart({ ...box, glow: "#FFF1DA" }, VISUALS).material as MeshStandardMaterial;
    expect(lit.emissive).toEqual(new Color("#FFF1DA"));
    expect(lit.emissiveIntensity).toBe(VISUALS.glowIntensity);
  });

  it("shares one geometry between parts of the same measurements, and only those", () => {
    const one = makePart(box, VISUALS).geometry;
    expect(makePart({ ...box, at: [0, 0, 0], turn: [0, 45, 0], color: "#FFFFFF", glow: "#FFF1DA" }, VISUALS).geometry).toBe(one);
    expect(makePart({ ...box, size: [1, 0.5, 2.1] }, VISUALS).geometry).not.toBe(one);
    expect(makePart({ ...box, round: 0.01 }, VISUALS).geometry).not.toBe(one);
    // Measurements that happen to be the same numbers, of another shape.
    const ball = makePart({ shape: "sphere", radius: 0.5, at: [0, 0, 0], color: "#FFFFFF" }, VISUALS).geometry;
    expect(makePart({ shape: "sphere", radius: 0.5, stretch: [1, 2, 1], at: [0, 0, 0], color: "#FFFFFF" }, VISUALS).geometry).toBe(ball);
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

  it("lays a cloth flat but for its bumps, round at the corners, closed underneath, and breathing only where asked", () => {
    const bump = { at: [0.2, 0], reach: [0.3, 0.3], height: 0.4 } as const;
    const cloth: Part = { shape: "cloth", size: [2, 0.1, 1], corner: 0.2, bumps: [bump], at: [0, 0, 0], color: "#fff" };
    const mesh = makePart(cloth, VISUALS);
    mesh.updateMatrixWorld(true);
    const heights = (x: number, z: number): number[] => new Raycaster(new Vector3(x, 5, z), new Vector3(0, -1, 0)).intersectObject(mesh).map((hit) => hit.point.y);
    expect(heights(0.201, 0.001)[0]).toBeCloseTo(0.5, 2);
    expect(heights(-0.601, 0.001)[0]).toBeCloseTo(0.1, 3);
    expect(heights(0.98, 0.48)).toEqual([]);
    expect(shapeSize(cloth).x).toBeCloseTo(2, 3);
    // No open edge: every side of every triangle is shared with another one.
    expect(openSides(mesh.geometry)).toEqual([]);
    expect(mesh.morphTargetInfluences).toBeUndefined();
    const breathing = makePart({ ...cloth, bumps: [{ ...bump, breath: 0.1 }] }, VISUALS);
    breathing.morphTargetInfluences!.fill(1);
    expect(new Box3().setFromObject(breathing, true).max.y).toBeCloseTo(0.6, 2);
  });

  it("makes a bowl as big as asked, hollow down to the thickness of its bottom, and closed all round", () => {
    const bowl: Part = { shape: "bowl", size: [0.6, 0.3, 0.4], corner: 0.1, wall: 0.05, curve: 0.08, at: [0, 0.15, 0], color: "#fff" };
    for (const part of [bowl, { ...bowl, corner: undefined }]) {
      expect(shapeSize(part).toArray().map((n) => +n.toFixed(3))).toEqual([0.6, 0.3, 0.4]);
      const mesh = makePart(part, VISUALS);
      mesh.updateMatrixWorld(true);
      // Looking straight down: the first thing met is its top there (its skin faces outwards, or the ray would go through).
      const topAt = (x: number, z: number): number | undefined => new Raycaster(new Vector3(x, 5, z), new Vector3(0, -1, 0)).intersectObject(mesh)[0]?.point.y;
      expect(topAt(0.001, 0.002)).toBeCloseTo(0.05, 3);
      expect(topAt(0.275, 0.002)).toBeCloseTo(0.3, 2);
      expect(topAt(0.299, 0.199)).toBeUndefined();
      expect(openSides(mesh.geometry)).toEqual([]);
    }
  });

  it("rounds a flat box's corners as wide as asked, seen from above, and keeps its size", () => {
    const rug: Part = { shape: "box", size: [3, 0.03, 2], round: 0.015, corner: 0.3, at: [0, 0, 0], color: "#fff" };
    expect(shapeSize(rug).toArray().map((n) => +n.toFixed(3))).toEqual([3, 0.03, 2]);
    const mesh = makePart(rug, VISUALS);
    const topAt = (x: number, z: number): number | undefined => new Raycaster(new Vector3(x, 5, z), new Vector3(0, -1, 0)).intersectObject(mesh)[0]?.point.y;
    expect(topAt(0.01, 0.02)).toBeCloseTo(0.015, 4);
    expect(topAt(1.48, 0.02)).toBeDefined();
    // The corner of a square one would be here.
    expect(topAt(1.45, 0.95)).toBeUndefined();
    expect(openSides(mesh.geometry)).toEqual([]);
  });

  it("draws thin parts with fewer points than thick ones, and leaves out the shadow only of what's small every way", () => {
    const { thin, shadowFrom } = VISUALS.rounding;
    const ball = (radius: number) => makePart({ shape: "sphere", radius, at: [0, 0, 0], color: "#fff" }, VISUALS);
    const points = (mesh: ReturnType<typeof ball>): number => mesh.geometry.getAttribute("position").count;
    expect(points(ball(thin.under * 0.9))).toBeLessThan(points(ball(thin.under * 1.1)) / 2);
    expect(ball(shadowFrom * 0.9).castShadow).toBe(false);
    expect(ball(shadowFrom * 1.1).castShadow).toBe(true);
    const leg = makePart({ shape: "cylinder", radius: shadowFrom / 2, height: shadowFrom * 4, at: [0, 0, 0], color: "#fff" }, VISUALS);
    expect(leg.castShadow).toBe(true);
  });

  it("bends a pipe through its points, round at both ends and closed all round", () => {
    const pipe: Part = { shape: "pipe", radius: 0.03, path: [[0, 0, 0], [0, 0.3, 0], [0, 0.3, 0.2]], at: [0, 0, 0], color: "#fff" };
    const mesh = makePart(pipe, VISUALS);
    const box = new Box3().setFromObject(mesh, true);
    // A radius past its first and last point, and as wide as it's thick.
    expect(box.min.y).toBeLessThan(-0.02);
    expect(box.max.z).toBeCloseTo(0.23, 2);
    expect(box.max.x - box.min.x).toBeCloseTo(0.06, 3);
    expect(openSides(mesh.geometry)).toEqual([]);
    mesh.updateMatrixWorld(true);
    expect(new Raycaster(new Vector3(5, 0.15, 0.001), new Vector3(-1, 0, 0)).intersectObject(mesh)[0]?.point.x).toBeCloseTo(0.03, 2);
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

  it("makes a slice that goes all the way from its point to its round edge, as thick as asked", () => {
    const mesh = makePart({ shape: "slice", radius: 0.24, height: 0.03, angle: 56, round: 0.01, at: [0, 0, 0], color: "#FFFFFF" }, VISUALS);
    const { min, max } = new Box3().setFromObject(mesh);
    expect(min.x).toBeGreaterThanOrEqual(0);
    expect(min.x).toBeLessThan(0.03);
    expect(max.x).toBeCloseTo(0.24, 2);
    expect(max.y - min.y).toBeCloseTo(0.03, 3);
    // As wide at its edge as an opening of 56 degrees makes it.
    expect(max.z - min.z).toBeGreaterThan(0.19);
    expect(max.z - min.z).toBeLessThan(0.24);
  });
});

describe("asOne", () => {
  it("makes one shape of a group's parts, in the same places and colours, and leaves what glows alone", () => {
    const build = () =>
      buildGroup(
        {
          name: "lamp",
          pivot: [1, 2, 3],
          turn: [0, 30, 0],
          parts: [
            { shape: "box", size: [1, 0.5, 2], at: [1, 2, 3], turn: [0, 0, 40], color: "#F28C5B" },
            { shape: "slice", radius: 0.5, height: 0.1, angle: 60, round: 0.02, at: [0, 1, 0], color: "#4FA37A" },
            { shape: "sphere", radius: 0.3, stretch: [1, 2, 1], at: [0, 0, 0], color: "#FFFFFF", glow: "#FF0000" },
          ],
        },
        {},
        VISUALS,
      );
    const [before, after] = [build(), asOne(build(), VISUALS)];
    expect(after.children).toHaveLength(2);
    const [was, is] = [before, after].map((group) => new Box3().setFromObject(group, true));
    for (const corner of ["min", "max"] as const) expect(is![corner].distanceTo(was![corner])).toBeLessThan(1e-5);
    const colours = (after.children[1] as Mesh).geometry.getAttribute("color");
    const seen = new Set(Array.from({ length: colours.count }, (_, index) => new Color().fromBufferAttribute(colours as BufferAttribute, index).getHexString().toUpperCase()));
    expect(seen).toEqual(new Set(["F28C5B", "4FA37A"]));
    // Or the joined walls would have a line of light along their foot.
    expect(((after.children[1] as Mesh).material as MeshStandardMaterial).shadowSide).toBe(FrontSide);
  });
});

describe("a cushion, and parts drawn as one", () => {
  const cushion: Part = { shape: "cushion", size: [1, 0.2, 0.7], corner: 0.3, puff: 0.4, at: [0.1, 0.5, 0], color: "#9CCBC4" };
  const cord: Part = { shape: "piping", size: [1, 0, 0.7], corner: 0.3, tube: 0.02, at: [0.1, 0.5, 0], color: "#FFFFFF" };

  it("puffs a cushion up to the size it's given, highest in the middle", () => {
    const mesh = makePart(cushion, VISUALS);
    mesh.updateMatrixWorld(true);
    const size = new Box3().setFromObject(mesh).getSize(new Vector3());
    [1, 0.2, 0.7].forEach((expected, axis) => expect(size.getComponent(axis)).toBeCloseTo(expected, 2));
    expect(new Box3().setFromObject(mesh).max.y).toBeCloseTo(0.6);
  });

  it("makes one shape of joined parts, each in its place and its own colour", () => {
    const mesh = makePart({ shape: "joined", parts: [cushion, cord], at: [2, 0, 0], color: "#FFFFFF" }, VISUALS);
    mesh.updateMatrixWorld(true);
    const box = new Box3().setFromObject(mesh);
    // The cord stands out from the cushion's edge by its own thickness.
    expect(box.max.x).toBeCloseTo(2.1 + 0.5 + 0.02, 2);
    const colours = mesh.geometry.getAttribute("color");
    const seen = new Set(Array.from({ length: colours.count }, (_, index) => colours.getX(index).toFixed(3)));
    expect(seen.size).toBe(2);
    // Joined once more with something else, each still has its own.
    const again = makePart({ shape: "joined", parts: [{ shape: "joined", parts: [cushion, cord], at: [0, 0, 0], color: "#FFFFFF" }, { ...cushion, color: "#F28C5B" }], at: [0, 0, 0], color: "#FFFFFF" }, VISUALS).geometry.getAttribute("color");
    expect(new Set(Array.from({ length: again.count }, (_, index) => again.getX(index).toFixed(3))).size).toBe(3);
  });
});
