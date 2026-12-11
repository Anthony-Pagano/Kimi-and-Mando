import { Box3, Mesh, MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimi, createMando } from "./models";

const boundsOf = (object: Object3D): Box3 => {
  object.updateWorldMatrix(true, true);
  return new Box3().setFromObject(object);
};
const heightOf = (object: Object3D): number => {
  const box = boundsOf(object);
  return box.max.y - box.min.y;
};
const colorsOf = (object: Object3D): Set<string> => {
  const colors = new Set<string>();
  object.traverse((child) => {
    if (child instanceof Mesh) colors.add(`#${(child.material as MeshStandardMaterial).color.getHexString().toUpperCase()}`);
  });
  return colors;
};

describe("placeholder Mando", () => {
  const mando = createMando(VISUALS);

  it("is about 1.5 m tall, with a head about a third of his height (head to body about 1:2)", () => {
    const height = heightOf(mando.root);
    expect(height).toBeGreaterThan(1.45);
    expect(height).toBeLessThan(1.65);
    const headShare = heightOf(mando.pieces.head!) / height;
    expect(headShare).toBeGreaterThan(0.3);
    expect(headShare).toBeLessThan(0.4);
  });

  it("stands on the ground at his origin", () => {
    expect(boundsOf(mando.root).min.y).toBeCloseTo(0, 2);
  });

  it("wears his palette from the art style", () => {
    const colors = colorsOf(mando.root);
    for (const color of ["#8A7766", "#7A6757", "#EADFCB", "#4B3A2F", "#3A2C24", "#F28C5B", "#FFE3D3", "#F2C14E", "#4FA37A", "#D9C7A0", "#3E8E9B"]) {
      expect(colors.has(color), color).toBe(true);
    }
  });

  it("has the pieces the clips move: legs (both and each), arms, head, phone, and a shoulder for Kimi", () => {
    for (const name of ["body", "legs", "legLeft", "legRight", "head", "armLeft", "armRight", "phone", "shoulder"]) {
      expect(mando.pieces[name], name).toBeDefined();
    }
  });
});

describe("placeholder Kimi", () => {
  const kimi = createKimi(VISUALS);
  const mandoHead = heightOf(createMando(VISUALS).pieces.head!);

  it("is about three quarters the height of Mando's head", () => {
    const share = heightOf(kimi.root) / mandoHead;
    expect(share).toBeGreaterThan(0.65);
    expect(share).toBeLessThan(0.85);
  });

  it("wears her palette from the art style", () => {
    const colors = colorsOf(kimi.root);
    for (const color of ["#5C7FE8", "#C9B8F5", "#7E9BF0", "#8B6BDA", "#B29CEB", "#7B5CCB", "#F4A6C6"]) {
      expect(colors.has(color), color).toBe(true);
    }
  });

  it("has wings, tail and head as separate pieces for animation", () => {
    for (const name of ["wingLeft", "wingRight", "tail", "head"]) {
      expect(kimi.pieces[name]?.children.length, name).toBeGreaterThan(0);
    }
  });
});
