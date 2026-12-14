// A model and a picture that are as small as they can be: for scripted runs,
// which make nothing (scripted.ts), and for tests.

import { crc32, deflateSync } from "node:zlib";

const ascii = (text: string): Buffer => Buffer.from(text, "latin1");
const uint32 = (value: number, bigEnd = false): Buffer => {
  const bytes = Buffer.alloc(4);
  if (bigEnd) bytes.writeUInt32BE(value);
  else bytes.writeUInt32LE(value);
  return bytes;
};

/** A GLB file: a header, the description in JSON, and the numbers it's about. Each part's length is a multiple of 4. */
export function glbOf(description: unknown, numbers: Buffer): Buffer {
  const json = ascii(JSON.stringify(description));
  const text = Buffer.concat([json, Buffer.alloc(-json.length & 3, " ")]);
  const body = Buffer.concat([uint32(text.length), ascii("JSON"), text, uint32(numbers.length), ascii("BIN\0"), numbers]);
  return Buffer.concat([ascii("glTF"), uint32(2), uint32(12 + body.length), body]);
}

/** The 8 corners of a box of 30 cm that stands on the floor, and its 12 triangles, each as the numbers of 3 corners. */
const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => [n & 1 ? 0.15 : -0.15, n & 2 ? 0.3 : 0, n & 4 ? 0.15 : -0.15]);
const TRIANGLES = [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5];

/** The box's numbers, as they are in the file. */
export const BOX_NUMBERS = Buffer.concat([Buffer.from(new Float32Array(CORNERS).buffer), Buffer.from(new Uint16Array(TRIANGLES).buffer)]);

/** What the file says about them. */
export const boxDescription = () => ({
  asset: { version: "2.0" },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: "Item", children: [1] }, { name: "Box", mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
  materials: [{ name: "Butter yellow", pbrMetallicRoughness: { baseColorFactor: [0.95, 0.83, 0.43, 1], metallicFactor: 0, roughnessFactor: 0.8 } }],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-0.15, 0, -0.15], max: [0.15, 0.3, 0.15] },
    { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" },
  ],
  bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96 }, { buffer: 0, byteOffset: 96, byteLength: 72 }],
  buffers: [{ byteLength: 168 }],
});

/** A plain yellow box. */
export const smallModel = (): Buffer => glbOf(boxDescription(), BOX_NUMBERS);

/** One part of a PNG file: its length, its name, what's in it, and a sum over it that shows if it's damaged. */
export function pngPart(name: string, content: Buffer = Buffer.alloc(0)): Buffer {
  const named = Buffer.concat([ascii(name), content]);
  return Buffer.concat([uint32(content.length, true), named, uint32(crc32(named), true)]);
}

/** The 8 bytes every PNG file starts with. */
export const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A grey square picture. */
export function smallPicture(side = 8): Buffer {
  const about = Buffer.concat([uint32(side, true), uint32(side, true), Buffer.from([8, 0, 0, 0, 0])]); // 8 bits for each dot, only grey
  const rows = Buffer.alloc(side * (side + 1), 180);
  for (let row = 0; row < side; row++) rows[row * (side + 1)] = 0; // each row starts with how it's packed: not at all
  return Buffer.concat([PNG_START, pngPart("IHDR", about), pngPart("IDAT", deflateSync(rows)), pngPart("IEND")]);
}
