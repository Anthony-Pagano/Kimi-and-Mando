import { Box3, Mesh, MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimi, createMando, poseMando } from "./models";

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

  it("has the pieces later steps move: legs, arms, head, phone, and a shoulder for Kimi", () => {
    for (const name of ["body", "legs", "head", "armLeft", "armRight", "phone", "shoulder"]) {
      expect(mando.pieces[name], name).toBeDefined();
    }
  });

  it("sits with the seat of his shorts on the seat and his legs forward", () => {
    const sitting = createMando(VISUALS);
    poseMando(sitting, "sit", 0.5, VISUALS);
    const box = boundsOf(sitting.root);
    // The lowest point is now his legs and slides, just under the seat height.
    expect(box.min.y).toBeGreaterThan(0.5 - 0.15);
    expect(boundsOf(sitting.pieces.legs!).max.z).toBeGreaterThan(0.35);
  });

  it("lies on his back on the surface, head the opposite way to his facing (he tips backwards)", () => {
    const lying = createMando(VISUALS);
    poseMando(lying, "lie", 0.5, VISUALS);
    const box = boundsOf(lying.root);
    expect(box.min.y).toBeGreaterThan(0.5 - 0.05);
    expect(box.max.y - box.min.y).toBeLessThan(0.7);
    expect(boundsOf(lying.pieces.head!).min.z).toBeLessThan(-1.2);
  });

  it("stands back up", () => {
    const model = createMando(VISUALS);
    poseMando(model, "lie", 0.5, VISUALS);
    poseMando(model, "stand", 0, VISUALS);
    expect(heightOf(model.root)).toBeGreaterThan(1.45);
    expect(boundsOf(model.root).min.y).toBeCloseTo(0, 2);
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
