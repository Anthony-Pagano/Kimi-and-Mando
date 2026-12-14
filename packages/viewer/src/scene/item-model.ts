// Reads the model of one of the things that go with his hobbies. The file was
// made by a program an AI wrote, so nothing in it is taken on trust. This
// reads only what a plain thing is made of: shapes, where they are, and one
// plain colour each. Whatever else there may be (pictures, links to other
// files, lights, movements) is never even looked at, so it can't do anything.
// And it counts before it builds: a file that asks for too much is refused.
// Anything that isn't right throws, and the thing isn't shown.
//
// A GLB file is a piece of text saying what's in it (its "description"), and
// after that a long row of numbers: the points of the shapes.

import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from "three";
import type { Part, Visuals } from "../config/visuals";
import { buildThing } from "./moving-things";
import { asOne, joinParts } from "./shapes";

/** A thing, made into one shape in the flat's own matte material: standing on y 0, its middle over x 0, z 0, its front to +z. */
export interface ItemModel {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  /** Its width, height and depth, in metres. */
  readonly size: Vector3;
}

/** "glTF", and the names of its two parts, as the numbers their letters make. */
const GLTF = 0x46546c67;
const TEXT_PART = 0x4e4f534a;
const NUMBERS_PART = 0x004e4942;
/** The kind of piece that's a list of triangles (the others are lines and dots). */
const TRIANGLES = 4;

/** The parts of the description that are read, each a list whose entries point to each other by their place in it. Any of it may be missing, or be something else. */
interface Description {
  readonly scene?: number;
  readonly scenes?: readonly { readonly nodes?: readonly number[] }[];
  readonly nodes?: readonly {
    readonly mesh?: number;
    readonly children?: readonly number[];
    readonly matrix?: readonly number[];
    readonly translation?: readonly [number, number, number];
    readonly rotation?: readonly [number, number, number, number];
    readonly scale?: readonly [number, number, number];
  }[];
  readonly meshes?: readonly { readonly primitives: readonly { readonly mode?: number; readonly indices?: number; readonly material?: number; readonly attributes: { readonly POSITION: number; readonly NORMAL?: number } }[] }[];
  readonly materials?: readonly { readonly pbrMetallicRoughness?: { readonly baseColorFactor?: readonly number[] } }[];
  readonly accessors?: readonly { readonly bufferView: number; readonly byteOffset?: number; readonly componentType: number; readonly count: number; readonly type: string; readonly sparse?: unknown }[];
  readonly bufferViews?: readonly { readonly buffer: number; readonly byteOffset?: number; readonly byteStride?: number }[];
  readonly buffers?: readonly { readonly uri?: unknown }[];
}

/** The entry at a place in one of the lists. */
function at<Entry>(list: readonly Entry[] | undefined, index: number): Entry {
  const entry = Array.isArray(list) && Number.isInteger(index) ? (list as readonly Entry[])[index] : undefined;
  if (entry === undefined || entry === null) throw new Error("it points to something that isn't there");
  return entry;
}

/** The two parts of the file. */
function open(bytes: ArrayBuffer): { readonly description: Description; readonly numbers: ArrayBuffer } {
  const view = new DataView(bytes);
  // Reading past the end throws by itself.
  const number = (place: number): number => view.getUint32(place, true);
  if (number(0) !== GLTF || number(4) !== 2 || number(8) !== bytes.byteLength || number(16) !== TEXT_PART) throw new Error("it isn't a whole GLB file");
  const end = 20 + number(12);
  const description = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, number(12)))) as Description;
  if (end === bytes.byteLength) return { description, numbers: new ArrayBuffer(0) };
  if (number(end + 4) !== NUMBERS_PART) throw new Error("it isn't a whole GLB file");
  return { description, numbers: bytes.slice(end + 8, end + 8 + number(end)) };
}

/** The kinds of number a list may be made of: points are in fractions, and the corners of triangles count up. */
const FRACTIONS = { 5126: Float32Array } as const;
const COUNTS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array } as const;

export function readItemModel(bytes: ArrayBuffer, visuals: Visuals): ItemModel {
  const { mostTriangles } = visuals.items.file;
  const { description: file, numbers } = open(bytes);

  /** A list of numbers out of the file: `across` of them belong together. */
  function list(index: number, across: 1 | 3): Float32Array | Uint8Array | Uint16Array | Uint32Array {
    const { bufferView, byteOffset = 0, componentType, count, type, sparse } = at(file.accessors, index);
    const { buffer, byteOffset: start = 0, byteStride } = at(file.bufferViews, bufferView);
    const Kind = (across === 3 ? FRACTIONS : COUNTS)[componentType as never] as typeof Float32Array | undefined;
    // Only numbers that are right here in the file, one after the other.
    const here = buffer === 0 && at(file.buffers, 0).uri === undefined && sparse === undefined;
    if (!Kind || !here || type !== (across === 3 ? "VEC3" : "SCALAR") || (byteStride ?? Kind.BYTES_PER_ELEMENT * across) !== Kind.BYTES_PER_ELEMENT * across) throw new Error("its numbers are in a form we don't read");
    // Past the end of the file, or at an odd place, this throws.
    return new Kind(numbers, start + byteOffset, count * across);
  }

  /** The corners of the triangles over the points: which point each is. */
  function cornersOf(index: number | undefined, points: number): ArrayLike<number> {
    const corners = index === undefined ? Uint32Array.from({ length: points }, (_, corner) => corner) : list(index, 1);
    if (corners.length % 3 !== 0 || corners.some((corner) => corner >= points)) throw new Error("its triangles are broken");
    return corners;
  }

  /** The one plain colour of a material. */
  function colorOf(index: number | undefined): Color {
    const [red = 1, green = 1, blue = 1] = index === undefined ? [] : (at(file.materials, index).pbrMetallicRoughness?.baseColorFactor ?? []);
    const share = (value: number): number => Math.min(1, Math.max(0, value));
    return new Color().setRGB(share(red), share(green), share(blue));
  }

  // Every part that's in the scene, with where it is. Each once: one that comes up again is inside itself, or in two places.
  const seen = new Set<number>();
  const pieces: Mesh[] = [];
  let triangles = 0;
  let points = 0;
  const toDo = (at(file.scenes, file.scene ?? 0).nodes ?? []).map((node) => ({ node, within: new Matrix4() }));
  for (let next = toDo.pop(); next; next = toDo.pop()) {
    if (seen.has(next.node)) throw new Error("its parts go round in a circle");
    seen.add(next.node);
    const { mesh, children = [], matrix, translation = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1] } = at(file.nodes, next.node);
    const own = matrix ? new Matrix4().fromArray(matrix as number[]) : new Matrix4().compose(new Vector3(...translation), new Quaternion(...rotation), new Vector3(...scale));
    const place = next.within.clone().multiply(own);
    for (const child of children) toDo.push({ node: child, within: place });
    if (mesh === undefined) continue;
    for (const { mode = TRIANGLES, indices, material, attributes } of at(file.meshes, mesh).primitives) {
      if (mode !== TRIANGLES) throw new Error("it has more than plain shapes in it");
      const count = at(file.accessors, attributes.POSITION).count;
      points += count;
      triangles += (indices === undefined ? count : at(file.accessors, indices).count) / 3;
      // Asked this way round, something that isn't a number is too many as well.
      if (!(triangles <= mostTriangles && points <= mostTriangles * 3)) throw new Error(`it has over ${mostTriangles} triangles`);
      const position = list(attributes.POSITION, 3) as Float32Array;
      const normal = attributes.NORMAL === undefined ? null : (list(attributes.NORMAL, 3) as Float32Array);
      const shape = bothSides(position, normal, cornersOf(indices, count), place.determinant() < 0);
      const piece = new Mesh(shape, new MeshStandardMaterial({ color: colorOf(material) }));
      piece.matrixWorld.copy(place);
      pieces.push(piece);
    }
  }
  if (triangles === 0) throw new Error("there's nothing in it");
  return standing(joinParts(pieces, new Object3D(), visuals) as ItemModel["mesh"]);
}

/**
 * A shape that can be seen from both sides: every triangle is in it twice, once
 * facing each way. Everything in the flat is only drawn from its front, and
 * the AI's scripts don't mind which way a triangle faces: a sheet of paper
 * would be gone from behind, and a bowl might be inside out. `mirrored`: its place
 * in the model turns it into its mirror image, and all its triangles round.
 */
function bothSides(position: Float32Array, normal: Float32Array | null, corners: ArrayLike<number>, mirrored: boolean): BufferGeometry {
  const points = position.length / 3;
  const shape = new BufferGeometry().setAttribute("position", new BufferAttribute(position, 3)).setIndex(Array.from(corners));
  if (normal) shape.setAttribute("normal", new BufferAttribute(normal, 3));
  // Which way the surface faces at each point, if the file doesn't say.
  else shape.computeVertexNormals();
  const facing = shape.getAttribute("normal").array;
  if (facing.length !== position.length) throw new Error("its points don't say which way they face");

  const index: number[] = [];
  for (let first = 0; first < corners.length; first += 3) {
    const [a, b, c] = [corners[first]!, corners[first + 1]!, corners[first + 2]!];
    const [one, other] = mirrored ? [[a, c, b], [a, b, c]] : [[a, b, c], [a, c, b]];
    index.push(...one, ...other.map((corner) => corner + points));
  }
  const whole = new BufferGeometry().setIndex(index);
  whole.setAttribute("position", new BufferAttribute(Float32Array.from({ length: position.length * 2 }, (_, at) => position[at % position.length]!), 3));
  whole.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: position.length * 2 }, (_, at) => (at < facing.length ? facing[at]! : -facing[at - facing.length]!)), 3));
  return whole;
}

/** Moves a shape so that it stands on y 0, in the middle. */
function standing(mesh: ItemModel["mesh"]): ItemModel {
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox!;
  const size = max.clone().sub(min);
  // Points that aren't numbers, or all in one place.
  if (!(size.length() > 0 && Number.isFinite(size.length()))) throw new Error("it has no size");
  mesh.geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, size };
}

/** One of the made-up day's things, from its shapes in the config. */
export function buildSampleModel(parts: readonly Part[], visuals: Visuals): ItemModel {
  return standing(asOne(buildThing("sample", parts, visuals), visuals).children[0] as ItemModel["mesh"]);
}
