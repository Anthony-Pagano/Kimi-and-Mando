import { describe, expect, it } from "vitest";
import { checkModel, checkPicture } from "./check-files";
import { BOX_NUMBERS, boxDescription, glbOf, PNG_START, pngPart, smallModel, smallPicture } from "./small-files";

const LIMITS = { maxModelBytes: 10_000, maxTriangles: 100, maxParts: 3, maxPictureBytes: 10_000, maxPictureSide: 64 };
const check = (file: Buffer, limits = LIMITS) => checkModel(file, limits);
/** The box, with something else in its description. */
const changed = (change: object) => glbOf({ ...boxDescription(), ...change }, BOX_NUMBERS);

describe("checking a model", () => {
  it("accepts a plain one, and counts its triangles", () => {
    expect(check(smallModel())).toEqual({ triangles: 12 });
    expect(check(changed({ extensionsUsed: ["KHR_materials_specular"], materials: [{ extensions: { KHR_materials_specular: {} } }] }))).toEqual({ triangles: 12 });
  });

  it("counts a shape once for every time it's shown", () => {
    const twice = changed({ nodes: [{ name: "Item", children: [1, 2] }, { mesh: 0 }, { mesh: 0 }] });
    expect(check(twice)).toEqual({ triangles: 24 });
    expect(() => check(twice, { ...LIMITS, maxTriangles: 23 })).toThrow("24 triangles");
  });

  it("refuses one in a great many parts, as each is drawn by itself", () => {
    const parts = (many: number) => changed({ nodes: [{ name: "Item", children: Array.from({ length: many }, (_, i) => i + 1) }, ...Array.from({ length: many }, () => ({ mesh: 0 }))] });
    expect(() => check(parts(3))).not.toThrow();
    expect(() => check(parts(4))).toThrow("4 separate parts");
  });

  it("refuses what's too big, isn't a GLB, or isn't all there", () => {
    const model = smallModel();
    expect(() => check(model, { ...LIMITS, maxModelBytes: model.length - 1 })).toThrow("too big");
    const broken = [Buffer.alloc(0), Buffer.from("<html>"), model.subarray(0, 100), Buffer.concat([model, Buffer.from("more")]), Buffer.concat([model.subarray(0, 4), Buffer.from([1]), model.subarray(5)])];
    for (const file of broken) expect(() => check(file)).toThrow("isn't a whole GLB");
    expect(() => check(glbOf("[[[", BOX_NUMBERS))).toThrow("description is broken");
  });

  it("refuses anything that points outside the file, wherever it is", () => {
    const { buffers, materials } = boxDescription();
    const pointing = [
      { buffers: [{ ...buffers[0], uri: "https://example.org/more.bin" }] },
      { buffers: [{ ...buffers[0], uri: "data:application/octet-stream;base64,AAAA" }] },
      { images: [{ uri: "https://example.org/you-are-seen.png" }] },
      { materials: [{ ...materials[0], extras: { deep: [{ URI: "//example.org" }] } }] },
    ];
    for (const change of pointing) expect(() => check(changed(change))).toThrow("points to something outside");
  });

  it("refuses pictures, moving parts, and extras the page may not know", () => {
    for (const change of [{ images: [{ bufferView: 0, mimeType: "image/png" }] }, { textures: [{}] }, { animations: [{}] }, { skins: [{}] }, { cameras: [{}] }]) expect(() => check(changed(change))).toThrow("only plain shapes");
    const box = { name: "Item", mesh: 0 };
    for (const change of [{ extensionsUsed: ["KHR_lights_punctual"] }, { extensionsRequired: ["KHR_draco_mesh_compression"] }, { nodes: [{ ...box, extensions: { EXT_mesh_gpu_instancing: {} } }, {}] }]) expect(() => check(changed(change))).toThrow("uses an extra");
  });

  it("refuses numbers that would make the page reserve far more than there is, or go round for ever", () => {
    const { accessors, nodes } = boxDescription();
    const broken = [
      { accessors: [{ ...accessors[0], count: 1_000_000_000 }, accessors[1]] },
      { accessors: [{ componentType: 5126, count: 1_000_000_000, type: "VEC3" }, accessors[1]] }, // without a place in the file it means "all zeros"
      { bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96 }, { buffer: 0, byteOffset: 120, byteLength: 72 }] },
      { buffers: [{ byteLength: 100_000 }] },
      { nodes: [nodes[0], { mesh: 0, children: [0] }] }, // a part that's inside itself
      { nodes: [{ children: [1, 1] }, { mesh: 0 }] },
      { nodes: [{ children: [7] }, { mesh: 0 }] },
      { meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode: 1 }] }] }, // lines
      { meshes: [{ primitives: [{ attributes: {} }] }] },
    ];
    for (const change of broken) expect(() => check(changed(change)), JSON.stringify(change)).toThrow("description is broken");
    expect(() => check(changed({ nodes: [{ name: "Item" }], meshes: [] }))).toThrow("0 triangles");
  });
});

describe("checking a picture", () => {
  it("accepts a PNG", () => {
    expect(() => checkPicture(smallPicture(), LIMITS)).not.toThrow();
  });

  it("refuses what's too big, too wide, damaged, or has something behind it", () => {
    const picture = smallPicture();
    expect(() => checkPicture(picture, { ...LIMITS, maxPictureBytes: 20 })).toThrow("too big");
    expect(() => checkPicture(smallPicture(65), LIMITS)).toThrow("at most 64");
    const damaged = Buffer.from(picture);
    damaged[20] = 255;
    const broken = [Buffer.alloc(0), Buffer.from("<svg onload=alert(1)>"), picture.subarray(0, -1), damaged, Buffer.concat([picture, Buffer.from("<html>")]), Buffer.concat([PNG_START, pngPart("IEND")]), Buffer.concat([picture.subarray(0, 33), pngPart("IEND")])];
    for (const file of broken) expect(() => checkPicture(file, LIMITS)).toThrow("isn't a whole PNG");
  });
});
