// Shapes three.js doesn't have, with nothing sharp on them: a bowl,
// hollow and open at the top (the sinks, the toilet, a pan); a pipe bent
// through a few points (a tap's neck, a handle); and a slab, flat with wide
// round corners (a rug, a table top); and a cushion, puffed up in the middle,
// with the cord round its edge.

import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, TubeGeometry, Vector3 } from "three";
import type { BowlPart, CushionPart, PipePart, PipingPart, Vec3, Visuals } from "../config/visuals";

/**
 * A skin over rings of points, each ring with as many points as the one
 * before it, closed at both ends by a point in the middle. Each ring's
 * points go round the same way.
 */
function skin(rings: readonly (readonly Vector3[])[], start: Vector3, end: Vector3): BufferGeometry {
  const around = rings[0]!.length;
  const points = [start, ...rings.flat(), end];
  const faces: number[] = [];
  for (let step = 0; step < around; step++) {
    const next = (step + 1) % around;
    faces.push(0, 1 + step, 1 + next);
    for (let ring = 0; ring < rings.length - 1; ring++) {
      const [here, there] = [1 + ring * around, 1 + (ring + 1) * around];
      faces.push(here + step, there + step, here + next, here + next, there + step, there + next);
    }
    const last = 1 + (rings.length - 1) * around;
    faces.push(points.length - 1, last + next, last + step);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points.flatMap((point) => point.toArray()), 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** A quarter turn in `steps` steps, both ends included, in radians. */
const quarter = (steps: number): number[] => Array.from({ length: steps + 1 }, (_, step) => (step / steps) * (Math.PI / 2));

/** A ring of points at a height: a rectangle with a quarter circle at each corner, `inwards` from its full size all round. */
function roundedRing([width, , depth]: Vec3, corner: number, inwards: number, up: number, visuals: Visuals): Vector3[] {
  const perCorner = visuals.rounding.curveSegments / 4;
  const round = Math.max(0, corner - inwards);
  const [x, z] = [width / 2 - Math.max(corner, inwards), depth / 2 - Math.max(corner, inwards)];
  // The straight sides come by themselves, from one corner's last point to the next one's first.
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([toX, toZ], which) =>
    Array.from({ length: perCorner + 1 }, (_, step) => {
      const turn = (which + step / perCorner) * (Math.PI / 2);
      return new Vector3(toX! * x + round * Math.cos(turn), up, toZ! * z + round * Math.sin(turn));
    }),
  );
}

/** A flat box with wide round corners seen from above: `round` rounds its edges, `corner` its corners. */
export function slabGeometry(size: Vec3, round: number, corner: number, visuals: Visuals): BufferGeometry {
  const half = size[1] / 2;
  const widest = Math.min(corner, size[0] / 2, size[2] / 2);
  const edge = quarter(visuals.rounding.boxSegments / 2);
  const rings = [
    ...edge.map((turn) => roundedRing(size, widest, round * (1 - Math.sin(turn)), -half + round * (1 - Math.cos(turn)), visuals)),
    ...edge.map((turn) => roundedRing(size, widest, round * (1 - Math.cos(turn)), half - round * (1 - Math.sin(turn)), visuals)),
  ];
  return skin(rings, new Vector3(0, -half, 0), new Vector3(0, half, 0));
}

/**
 * Drawn as an outline, from the middle of the foot, out and up the side,
 * over the rounded rim, down the inside and back in to the middle. Each
 * point of it is a ring: how far in from the widest edge, and how high.
 */
export function bowlGeometry(part: BowlPart, visuals: Visuals): BufferGeometry {
  const [width, height, depth] = part.size;
  const { wall, curve } = part;
  const { rimSegments } = visuals.rounding;
  const corner = Math.min(part.corner ?? Infinity, width / 2, depth / 2);
  const rim = wall / 2;
  const side = height - rim;
  const outline: [inwards: number, up: number][] = [
    ...quarter(rimSegments).map((turn): [number, number] => [curve * (1 - Math.sin(turn)), side * (1 - Math.cos(turn))]),
    // The rim: half a circle. Both its ends belong to the sides.
    ...quarter(rimSegments).slice(1, -1).map((turn): [number, number] => [rim * (1 - Math.cos(turn * 2)), side + rim * Math.sin(turn * 2)]),
    ...quarter(rimSegments).reverse().map((turn): [number, number] => [wall + curve * (1 - Math.sin(turn)), wall + (side - wall) * (1 - Math.cos(turn))]),
  ];
  const rings = outline.map(([inwards, up]) => roundedRing(part.size, corner, inwards, up - height / 2, visuals));
  return skin(rings, new Vector3(0, -height / 2, 0), new Vector3(0, wall - height / 2, 0));
}

/** Rings round a soft curve through the points, closing to a ball at each end. */
export function pipeGeometry(part: PipePart, visuals: Visuals): BufferGeometry {
  const { rimSegments, pipeSegments } = visuals.rounding;
  const { radius } = part;
  const curve = new CatmullRomCurve3(part.path.map((point) => new Vector3(...point)), false, "centripetal");
  const steps = pipeSegments * (part.path.length - 1);
  const { tangents, normals, binormals } = curve.computeFrenetFrames(steps);
  const ringAt = (step: number, size: number, along: number): Vector3[] =>
    Array.from({ length: rimSegments * 2 }, (_, point) => {
      // Backwards, so the skin faces out: `skin` goes round the other way from three.js's frames.
      const turn = (-point / (rimSegments * 2)) * 2 * Math.PI;
      return curve
        .getPointAt(step / steps)
        .addScaledVector(normals[step]!, size * Math.cos(turn))
        .addScaledVector(binormals[step]!, size * Math.sin(turn))
        .addScaledVector(tangents[step]!, along);
    });
  // The round ends: rings getting smaller, past the first and the last point.
  const ends = quarter(rimSegments / 2).slice(1, -1);
  const rings = [
    ...[...ends].reverse().map((turn) => ringAt(0, radius * Math.cos(turn), -radius * Math.sin(turn))),
    ...Array.from({ length: steps + 1 }, (_, step) => ringAt(step, radius, 0)),
    ...ends.map((turn) => ringAt(steps, radius * Math.cos(turn), radius * Math.sin(turn))),
  ];
  const tip = (step: number, along: number): Vector3 => curve.getPointAt(step / steps).addScaledVector(tangents[step]!, along);
  return skin(rings, tip(0, -radius), tip(steps, radius));
}

/** A number to a power, keeping its sign. */
const bend = (value: number, power: number): number => Math.sign(value) * Math.abs(value) ** power;

/** A ring of `points` points round a cushion, `share` of its full width and depth: between a circle (`corner` 1) and a square (towards 0). */
const cushionRing = ([width, , depth]: Vec3, corner: number, share: number, up: number, points: number): Vector3[] =>
  Array.from({ length: points }, (_, point) => {
    const turn = (point / points) * 2 * Math.PI;
    return new Vector3((width / 2) * share * bend(Math.cos(turn), corner), up, (depth / 2) * share * bend(Math.sin(turn), corner));
  });

/** Rings from the bottom to the top, widest half way up. */
export function cushionGeometry({ size, corner, puff }: CushionPart, visuals: Visuals): BufferGeometry {
  const { curveSegments } = visuals.rounding;
  const steps = curveSegments / 2;
  const half = size[1] / 2;
  const rings = Array.from({ length: steps - 1 }, (_, step) => {
    const rise = ((step + 1) / steps - 0.5) * Math.PI;
    return cushionRing(size, corner, Math.cos(rise) ** puff, half * bend(Math.sin(rise), puff), curveSegments);
  });
  return skin(rings, new Vector3(0, -half, 0), new Vector3(0, half, 0));
}

/** A cord all the way round. */
export function pipingGeometry({ size, corner, tube }: PipingPart, visuals: Visuals): BufferGeometry {
  const { curveSegments, rimSegments } = visuals.rounding;
  return new TubeGeometry(new CatmullRomCurve3(cushionRing(size, corner, 1, 0, curveSegments), true), curveSegments * 2, tube, rimSegments, true);
}
