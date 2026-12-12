// Turns one rounded part from the config into a three.js mesh. Every model
// (furniture now, placeholder characters later) is a list of these parts.
// Only rounded shapes exist here, so nothing can have a sharp edge
// (art-style.md: "no sharp edges anywhere").

import {
  BufferAttribute,
  CapsuleGeometry,
  ExtrudeGeometry,
  FrontSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { degrees, type Part, type PartGroup, type Visuals } from "../config/visuals";
import { clothGeometry } from "./cloth";
import { bowlGeometry, cushionGeometry, pipeGeometry, pipingGeometry, slabGeometry } from "./soft-shapes";

/**
 * A cylinder with rounded rims. three.js's own cylinder has sharp edges, so
 * this one is drawn as an outline (from the centre of the bottom, out and up
 * the side, back in across the top, with a quarter circle at each rim) and
 * spun around the upright axis, like a pot on a potter's wheel.
 */
function roundedCylinder(radius: number, height: number, visuals: Visuals): BufferGeometry {
  const { cylinderRim, rimSegments, curveSegments } = visuals.rounding;
  // The rim can't curve further than half the height or the whole radius.
  const rim = Math.min(radius * cylinderRim, height / 2);
  const half = height / 2;
  const outline: Vector2[] = [new Vector2(0, -half)];
  // Bottom rim: a quarter circle from the base up onto the side.
  for (let i = 0; i <= rimSegments; i++) {
    const angle = -Math.PI / 2 + (i / rimSegments) * (Math.PI / 2);
    outline.push(new Vector2(radius - rim + rim * Math.cos(angle), -half + rim + rim * Math.sin(angle)));
  }
  // Top rim: a quarter circle from the side over onto the top.
  for (let i = 0; i <= rimSegments; i++) {
    const angle = (i / rimSegments) * (Math.PI / 2);
    outline.push(new Vector2(radius - rim + rim * Math.cos(angle), half - rim + rim * Math.sin(angle)));
  }
  outline.push(new Vector2(0, half));
  return new LatheGeometry(outline, curveSegments);
}

/**
 * A slice lying flat, its point at the middle of everything: drawn from above
 * as a point and an arc, then given its thickness and its rounded edges. The
 * rounding adds to it on all sides, so the drawing starts that much smaller.
 */
function slice({ radius, height, angle, round }: Extract<Part, { shape: "slice" }>, visuals: Visuals): BufferGeometry {
  const { boxSegments, rimSegments } = visuals.rounding;
  const half = degrees(angle) / 2;
  const reach = radius - round;
  const side = half - Math.asin(round / reach);
  const outline = new Shape().moveTo(round / Math.sin(half), 0).lineTo(reach * Math.cos(side), -reach * Math.sin(side)).absarc(0, 0, reach, -side, side, false).closePath();
  const thick = Math.max(0, height - 2 * round);
  const geometry = new ExtrudeGeometry(outline, { depth: thick, bevelThickness: Math.min(round, height / 2), bevelSize: round, bevelSegments: boxSegments, curveSegments: rimSegments });
  return geometry.translate(0, 0, -thick / 2).rotateX(-Math.PI / 2);
}

/** How far it is from a part's middle to its farthest side. */
function reachOf(part: Part): number {
  switch (part.shape) {
    case "cylinder":
      return Math.max(part.radius, part.height / 2);
    case "sphere":
      return part.radius * Math.max(...(part.stretch ?? [1]));
    case "capsule":
      return part.radius + part.length / 2;
    case "torus":
      return part.radius + part.tube;
    case "slice":
      return part.radius;
    case "pipe":
      return part.radius + Math.max(...part.path.map((point) => Math.hypot(...point)));
    case "joined":
      return Math.max(...part.parts.map((each) => Math.hypot(...each.at) + reachOf(each)));
    default:
      return Math.max(...part.size) / 2;
  }
}

/**
 * How finely a part is drawn: a thin one (a table's leg, a knob) with fewer
 * points, as nobody gets near enough to see the difference, and there are
 * many. Not a pipe, whose bends show.
 */
function detailFor(part: Part, visuals: Visuals): Visuals {
  const { thin, curveSegments } = visuals.rounding;
  const across = "size" in part ? Math.max(...part.size) / 2 : part.shape === "pipe" || part.shape === "joined" ? Infinity : part.radius;
  // Particles are drawn with fewer points already.
  if (across >= thin.under || curveSegments <= thin.curveSegments) return visuals;
  return { ...visuals, rounding: { ...visuals.rounding, ...thin } };
}

function makeGeometry(part: Part, visuals: Visuals): BufferGeometry {
  const { rounding } = visuals;
  switch (part.shape) {
    case "box": {
      const [width, height, depth] = part.size;
      // The corners can't be rounder than half the thinnest side.
      const round = Math.min(part.round ?? rounding.box, Math.min(width, height, depth) / 2);
      if (part.corner !== undefined) return slabGeometry(part.size, round, part.corner, visuals);
      return new RoundedBoxGeometry(width, height, depth, rounding.boxSegments, round);
    }
    case "cylinder":
      return roundedCylinder(part.radius, part.height, visuals);
    case "sphere":
      // Top to bottom is half of the way around, so half as many rings as segments.
      return new SphereGeometry(part.radius, rounding.curveSegments, rounding.curveSegments / 2);
    case "capsule":
      return new CapsuleGeometry(part.radius, part.length, rounding.rimSegments, rounding.curveSegments);
    case "torus":
      // The tube is a full circle, so twice the points of a quarter-circle rim.
      return new TorusGeometry(part.radius, part.tube, rounding.rimSegments * 2, rounding.curveSegments);
    case "slice":
      return slice(part, visuals);
    case "bowl":
      return bowlGeometry(part, visuals);
    case "pipe":
      return pipeGeometry(part, visuals);
    case "cloth":
      return clothGeometry(part, visuals);
    case "cushion":
      return cushionGeometry(part, visuals);
    case "piping":
      return pipingGeometry(part, visuals);
    case "joined": {
      const group = new Group();
      for (const each of part.parts) group.add(makePart(each, visuals));
      return (asOne(group, visuals).children[0] as Mesh).geometry;
    }
  }
}

/** Every shape made so far, by its measurements (for each set of rounding numbers). */
const made = new WeakMap<Visuals["rounding"], Map<string, BufferGeometry>>();
/** What says where a part is and what it looks like, not what shape it is. */
const NOT_SHAPE = ["at", "turn", "stretch", "color", "glow"];

/**
 * The shape of a part. Parts with the same measurements share one, as making
 * one is slow and there are hundreds (each thing he holds is built for every
 * grip). So nobody may change a part's geometry: clone it first. A cloth has
 * measurements of its own inside, and there's only one, so it isn't shared;
 * nor are joined parts, which have their places and colours inside.
 */
function geometryFor(part: Part, visuals: Visuals): BufferGeometry {
  if (part.shape === "cloth" || part.shape === "joined") return makeGeometry(part, visuals);
  const shapes = made.get(visuals.rounding) ?? new Map<string, BufferGeometry>();
  made.set(visuals.rounding, shapes);
  const key = JSON.stringify(part, (name, value: unknown) => (NOT_SHAPE.includes(name) ? undefined : value));
  const geometry = shapes.get(key) ?? makeGeometry(part, detailFor(part, visuals));
  shapes.set(key, geometry);
  return geometry;
}

/** The matte look of everything in the home. It shades what's behind its lit side, not its far one, or there'd be a line of light along the foot of every wall. */
function matte(visuals: Visuals, look: MeshStandardMaterialParameters): MeshStandardMaterial {
  return new MeshStandardMaterial({ ...visuals.matte, shadowSide: FrontSide, ...look });
}

/** Builds one part as a matte mesh that casts and catches shadows (a knob or a pea only catches them: its own would be a speck, and cost as much to draw as the part). */
export function makePart(part: Part, visuals: Visuals): Mesh {
  const material = matte(visuals, { color: part.color, vertexColors: part.shape === "joined" });
  if (part.glow !== undefined) {
    material.emissive.set(part.glow);
    material.emissiveIntensity = visuals.glowIntensity;
  }
  const mesh = new Mesh(geometryFor(part, visuals), material);
  mesh.position.set(...part.at);
  if (part.shape === "sphere" && part.stretch) mesh.scale.set(...part.stretch);
  if (part.shape !== "sphere" && part.turn) {
    mesh.rotation.set(degrees(part.turn[0]), degrees(part.turn[1]), degrees(part.turn[2]));
  }
  mesh.castShadow = reachOf(part) >= visuals.rounding.shadowFrom;
  mesh.receiveShadow = true;
  return mesh;
}

/** Builds a part group (and its smaller ones) as three.js groups, keeping each by name in `pieces`. */
export function buildGroup(spec: PartGroup, pieces: Record<string, Object3D>, visuals: Visuals): Group {
  const group = new Group();
  group.name = spec.name;
  group.position.set(...spec.pivot);
  if (spec.turn) group.rotation.set(degrees(spec.turn[0]), degrees(spec.turn[1]), degrees(spec.turn[2]));
  for (const part of spec.parts) group.add(makePart(part, visuals));
  for (const child of spec.children ?? []) group.add(buildGroup(child, pieces, visuals));
  pieces[spec.name] = group;
  return group;
}

/** The list of corners each triangle of a shape uses: its own, or (for a shape without) each corner once. */
function cornersOf(shape: BufferGeometry): BufferAttribute {
  return shape.index ?? new BufferAttribute(Uint32Array.from({ length: shape.getAttribute("position").count }, (_, index) => index), 1);
}

/** Parts made into one, each still in its own colour, measured from `frame` (everything's place in the room has to be up to date). They're taken out of what they were in. */
export function joinParts(parts: readonly Mesh[], frame: Object3D, visuals: Visuals, material?: MeshStandardMaterial): Mesh {
  const toFrame = frame.matrixWorld.clone().invert();
  const pieces = parts.map((part) => {
    // A copy: shapes are shared.
    const shape = part.geometry.clone().setIndex(cornersOf(part.geometry));
    for (const name of Object.keys(shape.attributes)) if (name !== "position" && name !== "normal" && name !== "color") shape.deleteAttribute(name);
    // Only whole shapes can be joined, not shapes with parts of their own.
    shape.clearGroups();
    shape.applyMatrix4(toFrame.clone().multiply(part.matrixWorld));
    const { r, g, b } = (part.material as MeshStandardMaterial).color;
    // What was joined before has its colours already. The rest gets its one colour in every corner.
    if (!shape.hasAttribute("color")) {
      const colours = new Float32Array(shape.getAttribute("position").count * 3);
      for (let at = 0; at < colours.length; at += 3) [colours[at], colours[at + 1], colours[at + 2]] = [r, g, b];
      shape.setAttribute("color", new BufferAttribute(colours, 3));
    }
    part.removeFromParent();
    return shape;
  });
  return new Mesh(mergeGeometries(pieces), material ?? matte(visuals, { vertexColors: true }));
}

/**
 * Makes a group's parts into one shape, each still in its own colour, so the
 * graphics card has one thing to draw in place of many. For things whose
 * parts never move apart. What glows stays as it is. With `material`, all of
 * it is made of that.
 */
export function asOne<Holder extends Object3D>(group: Holder, visuals: Visuals, material?: MeshStandardMaterial): Holder {
  group.updateMatrixWorld(true);
  const parts: Mesh[] = [];
  group.traverse((part) => {
    if (part instanceof Mesh && (part.material as MeshStandardMaterial).emissive.getHex() === 0) parts.push(part);
  });
  if (parts.length > 0) group.add(joinParts(parts, group, visuals, material));
  return group;
}
