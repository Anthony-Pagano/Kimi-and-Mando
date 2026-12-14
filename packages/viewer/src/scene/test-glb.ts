// Puts GLB files together by hand, for the tests of reading them.

/** What's in a file, loosely: the tests write all sorts of wrong things in it. */
export type File = any;

/** A square sheet, 1 by 2 metres, facing the front: four points, two triangles, orange. */
export function sheetFile(): File {
  return {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0.5, 0, 1] }, doubleSided: true }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: "VEC3" },
      { bufferView: 1, componentType: 5126, count: 4, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: 6, type: "SCALAR" },
    ],
    bufferViews: [{ buffer: 0, byteLength: 48 }, { buffer: 0, byteOffset: 48, byteLength: 48 }, { buffer: 0, byteOffset: 96, byteLength: 12 }],
    buffers: [{ byteLength: 108 }],
  };
}

/** The sheet's numbers: where its points are, which way they face, and its triangles. */
function sheetNumbers(): ArrayBuffer {
  const numbers = new ArrayBuffer(108);
  new Float32Array(numbers, 0, 24).set([0, 0, 0, 1, 0, 0, 1, 2, 0, 0, 2, 0, ...[0, 1, 2, 3].flatMap(() => [0, 0, 1])]);
  new Uint16Array(numbers, 96, 6).set([0, 1, 2, 0, 2, 3]);
  return numbers;
}

/** The file itself: its description and its numbers, each with its length and kind before it. */
export function glbOf(file: File, numbers: ArrayBuffer = sheetNumbers()): ArrayBuffer {
  let text = JSON.stringify(file);
  // Its parts begin at every fourth byte.
  text += " ".repeat((4 - (text.length % 4)) % 4);
  const whole = new ArrayBuffer(12 + 8 + text.length + 8 + numbers.byteLength);
  const view = new DataView(whole);
  [0x46546c67, 2, whole.byteLength, text.length, 0x4e4f534a].forEach((each, index) => view.setUint32(index * 4, each, true));
  new Uint8Array(whole, 20).set(new TextEncoder().encode(text));
  view.setUint32(20 + text.length, numbers.byteLength, true);
  view.setUint32(24 + text.length, 0x004e4942, true);
  new Uint8Array(whole, 28 + text.length).set(new Uint8Array(numbers));
  return whole;
}
