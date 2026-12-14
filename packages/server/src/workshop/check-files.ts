// Looks at the model and the picture that come back from the item maker. They
// come from a box that ran a script nobody has read, and everyone who watches
// the site loads the model. So the item maker's own checks aren't taken on
// trust: this makes sure each file is whole, is what it says it is, asks for
// nothing outside itself, and can't keep a visitor's browser busy for ever.

import { crc32 } from "node:zlib";
import { z } from "zod";
import { PNG_START } from "./small-files";

export interface FileLimits {
  readonly maxModelBytes: number;
  readonly maxTriangles: number;
  /** Each separate part is drawn by itself, and a great many are slow on a phone. */
  readonly maxParts: number;
  readonly maxPictureBytes: number;
  /** The most dots wide and high. */
  readonly maxPictureSide: number;
}

/** A mistake in plain words, as the AI that wrote the script reads it too. */
class Problem extends Error {}

/** A place in one of the description's lists. */
const place = z.number().int().min(0);
const nothing = z.array(z.unknown()).max(0).optional();

/** The parts of a model's description that matter here. Anything else in it is ignored by this check. */
const descriptionSchema = z.object({
  asset: z.object({ version: z.literal("2.0") }),
  scenes: z.array(z.object({ nodes: z.array(place) })).min(1),
  nodes: z.array(z.object({ mesh: place.optional(), children: z.array(place).optional() })),
  /** The shapes. Each piece is a list of triangles (4), and nothing else, like lines. */
  meshes: z.array(z.object({ primitives: z.array(z.object({ mode: z.literal(4).optional(), indices: place.optional(), attributes: z.record(z.string(), place) })) })).default([]),
  /** Lists of numbers: which bytes they're in, how many there are, and of what kind. */
  accessors: z.array(z.object({ bufferView: place, byteOffset: place.default(0), componentType: z.number(), count: place, type: z.string(), sparse: z.never().optional() })).default([]),
  /** Pieces of the file's numbers. */
  bufferViews: z.array(z.object({ buffer: z.literal(0), byteOffset: place.default(0), byteLength: place, byteStride: place.optional() })).default([]),
  buffers: z.array(z.object({ byteLength: place })).max(1).default([]),
});
type Description = z.infer<typeof descriptionSchema>;

/** Only what a plain shape needs: a picture could show anything, and the rest would move or point the camera. */
const plainSchema = z.object({ images: nothing, textures: nothing, animations: nothing, skins: nothing, cameras: nothing });
/** How a matt or a shiny colour looks. Every other extra could do something the page doesn't expect. */
const isKnownExtra = (name: string): boolean => name.startsWith("KHR_materials_");

/** How many bytes one number takes, and how many numbers go together, by the names the GLB standard gives them. */
const BYTES: Readonly<Record<number, number>> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TOGETHER: Readonly<Record<string, number>> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

const brokenDescription = (): Problem => new Problem("The model's description is broken.");
/** What's at this place in a list. A description that points past the end of a list is broken. */
function at<T>(list: readonly T[], index: number): T {
  const found = list[index];
  if (found === undefined) throw brokenDescription();
  return found;
}

/** The two parts of a GLB: its description as text, and how many bytes of numbers there are. Null if it isn't a whole one. */
function openGlb(file: Buffer): { text: string; numbers: number } | null {
  // "glTF", the version and the whole length; then the description's length, "JSON" and the description.
  if (file.length < 20 || file.toString("latin1", 0, 4) !== "glTF" || file.readUInt32LE(4) !== 2 || file.readUInt32LE(8) !== file.length) return null;
  const end = 20 + file.readUInt32LE(12);
  if (file.toString("latin1", 16, 20) !== "JSON" || end > file.length) return null;
  const text = file.toString("utf8", 20, end);
  if (end === file.length) return { text, numbers: 0 };
  // Then the numbers, in the same way, up to the very end.
  if (end + 8 > file.length || file.toString("latin1", end + 4, end + 8) !== "BIN\0" || end + 8 + file.readUInt32LE(end) !== file.length) return null;
  return { text, numbers: file.length - end - 8 };
}

/** Reads the description, and looks at every name in it, however deep, for what may not be there. */
function readDescription(text: string): unknown {
  return JSON.parse(text, (name, value: unknown) => {
    if (name.toLowerCase() === "uri") throw new Problem("The model points to something outside its own file.");
    if (name === "extensions" && !Object.keys(Object(value)).every(isKnownExtra)) throw new Problem("The model uses an extra that the page may not know.");
    if ((name === "extensionsUsed" || name === "extensionsRequired") && !z.array(z.string().refine(isKnownExtra)).safeParse(value).success) throw new Problem("The model uses an extra that the page may not know.");
    return value;
  });
}

/** Every list of numbers has to be in the file. A page would reserve the room it's said to take, whether it's there or not. */
function checkNumbers({ accessors, bufferViews, buffers }: Description, bytes: number): void {
  const length = buffers[0]?.byteLength ?? 0;
  if (length > bytes) throw brokenDescription();
  for (const view of bufferViews) if (view.byteOffset + view.byteLength > length) throw brokenDescription();
  for (const { bufferView, byteOffset, componentType, count, type } of accessors) {
    const view = at(bufferViews, bufferView);
    const one = (BYTES[componentType] ?? NaN) * (TOGETHER[type] ?? NaN);
    const end = byteOffset + Math.max(0, count - 1) * (view.byteStride ?? one) + one;
    if (!(end <= view.byteLength) || (view.byteStride ?? one) < one) throw brokenDescription(); // "not at most", as NaN is never at most anything
  }
}

/** Counts the triangles and the parts of everything that's shown. A part that comes up twice is inside itself, or in two places. */
function count({ scenes, nodes, meshes, accessors }: Description): { triangles: number; parts: number } {
  const seen = new Set<number>();
  const toSee = scenes.flatMap((scene) => scene.nodes);
  let corners = 0;
  let parts = 0;
  for (let index = toSee.pop(); index !== undefined; index = toSee.pop()) {
    if (seen.has(index)) throw brokenDescription();
    seen.add(index);
    const { mesh, children = [] } = at(nodes, index);
    toSee.push(...children);
    if (mesh === undefined) continue;
    for (const { indices, attributes } of at(meshes, mesh).primitives) {
      if (attributes.POSITION === undefined) throw brokenDescription();
      const points = at(accessors, attributes.POSITION);
      parts++;
      corners += indices === undefined ? points.count : at(accessors, indices).count;
    }
  }
  return { triangles: Math.floor(corners / 3), parts };
}

/** Throws what's wrong with a model, in words. */
export function checkModel(file: Buffer, { maxModelBytes, maxTriangles, maxParts }: Pick<FileLimits, "maxModelBytes" | "maxTriangles" | "maxParts">): { readonly triangles: number } {
  if (file.length > maxModelBytes) throw new Problem(`The model is too big: ${file.length} bytes, and at most ${maxModelBytes} are allowed.`);
  const glb = openGlb(file);
  if (glb === null) throw new Problem("The model isn't a whole GLB file.");
  let counted: ReturnType<typeof count>;
  try {
    const described = readDescription(glb.text);
    const description = descriptionSchema.parse(described);
    if (!plainSchema.safeParse(described).success) throw new Problem("The model has pictures, moving parts or cameras in it, and only plain shapes are allowed.");
    checkNumbers(description, glb.numbers);
    counted = count(description);
  } catch (error) {
    throw error instanceof Problem ? error : brokenDescription();
  }
  const { triangles, parts } = counted;
  if (parts > maxParts) throw new Problem(`The model has ${parts} separate parts, and at most ${maxParts} are allowed. Use fewer, bigger parts.`);
  if (triangles === 0 || triangles > maxTriangles) throw new Problem(`The model has ${triangles} triangles, and it has to be 1 to ${maxTriangles}.`);
  return { triangles };
}

/** Throws what's wrong with a picture, in words. A PNG is a row of parts, each with its length, its name and a sum that shows if it's damaged. */
export function checkPicture(file: Buffer, { maxPictureBytes, maxPictureSide }: Pick<FileLimits, "maxPictureBytes" | "maxPictureSide">): void {
  if (file.length > maxPictureBytes) throw new Problem(`The picture is too big: ${file.length} bytes, and at most ${maxPictureBytes} are allowed.`);
  const broken = new Problem("The picture isn't a whole PNG file.");
  if (!file.subarray(0, PNG_START.length).equals(PNG_START)) throw broken;
  const names: string[] = [];
  let from = PNG_START.length;
  while (names.at(-1) !== "IEND") {
    if (from + 12 > file.length) throw broken;
    const end = from + 8 + file.readUInt32BE(from);
    if (end + 4 > file.length || crc32(file.subarray(from + 4, end)) !== file.readUInt32BE(end)) throw broken;
    names.push(file.toString("latin1", from + 4, from + 8));
    from = end + 4;
  }
  // The first part says how big the picture is, the last one that it's over, and nothing may come after that.
  if (names[0] !== "IHDR" || file.readUInt32BE(8) !== 13 || !names.includes("IDAT") || from !== file.length) throw broken;
  const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
  if (width === 0 || height === 0 || Math.max(width, height) > maxPictureSide) throw new Problem(`The picture is ${width} by ${height} dots, and at most ${maxPictureSide} is allowed.`);
}
