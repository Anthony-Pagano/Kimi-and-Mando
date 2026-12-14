// Reading the models of his hobbies' things. The files here are put together
// by hand, so that each can have just one thing wrong with it.

import { Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { VISUALS, type Visuals } from "../config/visuals";
import { buildSampleModel, readItemModel, type ItemModel } from "./item-model";
import { glbOf, sheetFile, type File } from "./test-glb";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array<ArrayBuffer> };
const read = (file: File, numbers?: ArrayBuffer): ItemModel => readItemModel(glbOf(file, numbers), VISUALS);
/** The plain square sheet, changed a little. */
const changed = (change: (file: File) => void): File => {
  const file = sheetFile();
  change(file);
  return file;
};

describe("reading the model of a thing", () => {
  it("stands it on the floor, in the middle, with its size", () => {
    const { mesh, size } = read(changed((file) => (file.nodes[0].translation = [3, -2, 5])));
    expect(size.toArray()).toEqual([1, 2, 0]);
    const { min, max } = mesh.geometry.boundingBox!;
    expect([min.x, max.x, min.y, max.y]).toEqual([-0.5, 0.5, 0, 2]);
    expect([mesh.castShadow, mesh.receiveShadow]).toEqual([true, true]);
  });

  it("puts each part where its parents have it", () => {
    const { size } = read(changed((file) => {
      file.nodes = [{ children: [1, 2], scale: [2, 2, 2] }, { mesh: 0 }, { mesh: 0, translation: [4, 0, 0] }];
    }));
    expect(size.toArray()).toEqual([10, 4, 0]);
  });

  it("gives it the plain colour of its material, in the flat's own matte look", () => {
    const { mesh } = read(sheetFile());
    const color = mesh.geometry.getAttribute("color");
    expect([color.getX(0), color.getY(0), color.getZ(0)].map((each) => Math.round(each * 100) / 100)).toEqual([1, 0.5, 0]);
    expect(mesh.material.vertexColors).toBe(true);
    expect(mesh.material.map).toBeNull();
  });

  it("can be seen from both sides, and lit on both", () => {
    const { mesh } = read(sheetFile());
    const facing = trianglesFacing(mesh);
    expect(facing).toHaveLength(4);
    // Each triangle faces the way its points say: two to the front, two to the back.
    expect(facing.map(([turned]) => Math.round(turned)).sort()).toEqual([-1, -1, 1, 1]);
    for (const [turned, said] of facing) expect(turned * said).toBeGreaterThan(0);
  });

  it("is lit right too when it's mirrored, or doesn't say which way it faces", () => {
    const mirrored = read(changed((file) => (file.nodes[0].scale = [-1, 1, 1])));
    for (const [turned, said] of trianglesFacing(mirrored.mesh)) expect(turned * said).toBeGreaterThan(0);
    const silent = read(changed((file) => delete file.meshes[0].primitives[0].attributes.NORMAL));
    for (const [turned, said] of trianglesFacing(silent.mesh)) expect(turned * said).toBeGreaterThan(0);
  });

  it("never looks at pictures, links, lights or movements", () => {
    const fetched = vi.spyOn(globalThis, "fetch");
    const { mesh } = read(changed((file) => {
      Object.assign(file, {
        images: [{ uri: "https://elsewhere.example/spy.png" }],
        textures: [{ source: 0 }],
        animations: [{ channels: "nonsense" }],
        extensionsUsed: ["KHR_lights_punctual"],
        extensions: { KHR_lights_punctual: { lights: [{ type: "point" }] } },
      });
      file.materials[0].pbrMetallicRoughness.baseColorTexture = { index: 0 };
      file.nodes.push({ camera: 0 });
    }));
    expect(fetched).not.toHaveBeenCalled();
    expect(mesh.children).toHaveLength(0);
    fetched.mockRestore();
  });

  it.each<[string, (file: File) => void]>([
    ["numbers in another file", (file) => (file.buffers[0].uri = "https://elsewhere.example/numbers.bin")],
    ["parts that go round in a circle", (file) => (file.nodes[0].children = [0])],
    ["a triangle with a corner that isn't there", (file) => (file.accessors[0].count = 3)],
    ["more points than there are numbers", (file) => (file.accessors[0].count = 40)],
    ["too many points", (file) => (file.accessors[0].count = 1e9)],
    ["a count that isn't a number", (file) => (file.accessors[2].count = "lots")],
    ["too many triangles", (file) => (file.accessors[2].count = 3e9)],
    ["half a triangle", (file) => (file.accessors[2].count = 4)],
    ["numbers of another kind", (file) => (file.accessors[0].componentType = 5122)],
    ["numbers with gaps between", (file) => (file.bufferViews[0].byteStride = 24)],
    ["numbers that are filled in later", (file) => (file.accessors[0].sparse = { count: 1 })],
    ["lines instead of triangles", (file) => (file.meshes[0].primitives[0].mode = 1)],
    ["a shape that isn't there", (file) => (file.nodes[0].mesh = 7)],
    ["no size at all", (file) => (file.nodes[0].scale = [0, 0, 0])],
    ["a size that isn't a number", (file) => (file.nodes[0].scale = ["big", 1, 1])],
    ["nothing in it", (file) => (file.nodes = [{}])],
    ["no scene", (file) => delete file.scenes],
  ])("refuses one with %s", (_, change) => {
    expect(() => read(changed(change))).toThrow();
  });

  it("refuses what isn't a whole GLB file", () => {
    const whole = glbOf(sheetFile());
    expect(() => readItemModel(whole.slice(0, whole.byteLength - 4), VISUALS)).toThrow();
    expect(() => readItemModel(new ArrayBuffer(0), VISUALS)).toThrow();
    expect(() => readItemModel(new TextEncoder().encode("<html>not found, sorry</html>").buffer as ArrayBuffer, VISUALS)).toThrow();
  });

  it("reads what Blender really makes, but not one with too many triangles", () => {
    // Copied, since Node keeps small files together in one buffer.
    const file = new Uint8Array(fs.readFileSync(new URL("../../public/models/kimi.glb", import.meta.url))).buffer;
    expect(() => readItemModel(file, VISUALS)).toThrow(/triangles/);
    const roomy: Visuals = { ...VISUALS, items: { ...VISUALS.items, file: { ...VISUALS.items.file, mostTriangles: 1e6 } } };
    const { size } = readItemModel(file, roomy);
    expect(Math.min(...size.toArray())).toBeGreaterThan(0.05);
    expect(Math.max(...size.toArray())).toBeLessThan(3);
  });
});

describe("the made-up day's things", () => {
  it("are all built from the shapes in the config, and stand on the floor", () => {
    for (const [name, { parts }] of Object.entries(VISUALS.items.samples)) {
      const { mesh, size } = buildSampleModel(parts, VISUALS);
      expect(mesh.geometry.boundingBox!.min.y, name).toBeCloseTo(0);
      expect(Math.max(...size.toArray()), name).toBeLessThanOrEqual(2.5);
      expect(mesh.geometry.getIndex()!.count / 3, name).toBeLessThanOrEqual(VISUALS.items.file.mostTriangles);
    }
  });
});

/** For each triangle of the sheet, which way it's turned (to the front 1, to the back -1) and which way its points say it faces. */
function trianglesFacing({ geometry }: ItemModel["mesh"]): [number, number][] {
  const [position, normal, index] = [geometry.getAttribute("position"), geometry.getAttribute("normal"), geometry.getIndex()!];
  return Array.from({ length: index.count / 3 }, (_, triangle) => {
    const [a, b, c] = [0, 1, 2].map((corner) => new Vector3().fromBufferAttribute(position, index.getX(triangle * 3 + corner)));
    return [b!.sub(a!).cross(c!.sub(a!)).normalize().z, normal.getZ(index.getX(triangle * 3))];
  });
}
