import { Box3, Mesh, Raycaster, Vector3, type MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createApartment } from "./apartment";
import { joinStill } from "./join-still";

const meshesOf = (object: Object3D): Mesh[] => {
  const found: Mesh[] = [];
  object.traverse((each) => {
    if (each instanceof Mesh) found.push(each);
  });
  return found;
};
/** Every triangle's middle in the room with its colour and whether it casts a shadow, as one sum each: the same parts in the same places give the same. */
function sumOf(object: Object3D): number[] {
  object.updateMatrixWorld(true);
  const sum = [0, 0, 0, 0, 0, 0, 0, 0];
  const at = new Vector3();
  for (const mesh of meshesOf(object)) {
    const { index, attributes } = mesh.geometry;
    const { color, vertexColors } = mesh.material as MeshStandardMaterial;
    for (let corner = 0; corner < (index ?? attributes.position!).count; corner++) {
      const point = index ? index.getX(corner) : corner;
      at.fromBufferAttribute(attributes.position as never, point).applyMatrix4(mesh.matrixWorld);
      const { r, g, b } = vertexColors ? { r: attributes.color!.getX(point), g: attributes.color!.getY(point), b: attributes.color!.getZ(point) } : color;
      // Each place with its own colour, or two parts could have swapped theirs.
      [at.x, at.y, at.z, r * at.x, g * at.y, b * at.z, Number(mesh.castShadow) * at.y, 1].forEach((value, which) => (sum[which]! += value));
    }
  }
  return sum;
}

describe("the home's still parts, joined", () => {
  const [before, after] = [createApartment(VISUALS), createApartment(VISUALS)];
  joinStill(after, VISUALS);

  it("are all there, where they were, in their own colours, with the same shadows", () => {
    const [wanted, sum] = [sumOf(before.group), sumOf(after.group)];
    sum.forEach((value, index) => expect(Math.abs(value - wanted[index]!) / wanted.at(-1)!).toBeLessThan(1e-5));
    const [box, joined] = [before, after].map(({ group }) => new Box3().setFromObject(group));
    expect(joined!.min.distanceTo(box!.min) + joined!.max.distanceTo(box!.max)).toBeLessThan(1e-4);
  });

  it("are a few things to draw in place of many", () => {
    expect(meshesOf(after.group).length).toBeLessThan(meshesOf(before.group).length / 2);
  });

  it("are still found by the pointer, where they were", () => {
    const ray = new Raycaster();
    const eye = new Vector3(...VISUALS.camera.position);
    const way = new Vector3();
    const first = (home: Object3D): number | undefined => ray.intersectObject(home, true)[0]?.distance;
    let hits = 0;
    for (let x = -1; x < 9; x += 1.3) {
      for (let z = -1; z < 8; z += 1.1) {
        ray.set(eye, way.set(x, 0.4, z).sub(eye).normalize());
        const [was, is] = [first(before.group), first(after.group)];
        expect(is === undefined).toBe(was === undefined);
        if (was === undefined) continue;
        hits++;
        expect(is).toBeCloseTo(was, 4);
      }
    }
    expect(hits).toBeGreaterThan(20);
  });

  it("leave what moves, lights up or comes a part at a time as it was", () => {
    for (const { name, pieces = [] } of VISUALS.apartment.furniture) {
      for (const spec of pieces) {
        const [was, is] = [before, after].map(({ pieces }) => pieces[`${name}.${spec.name}`]!) as [Object3D, Object3D];
        expect(is.parent, spec.name).toBe(after.furniture[name]);
        expect(is.position.toArray()).toEqual(was.position.toArray());
        const glowing = (piece: Object3D): number => meshesOf(piece).filter(({ material }) => (material as MeshStandardMaterial).emissive.getHex() !== 0).length;
        expect(glowing(is), spec.name).toBe(glowing(was));
        // (Kimi measures the doors part by part, as they swing.)
        if (spec.on === "grow" || spec.on === "hinge") expect(is.children.length, spec.name).toBe(was.children.length);
      }
    }
    expect(after.furniture.frontDoor!.children.length).toBe(before.furniture.frontDoor!.children.length);
  });
});
