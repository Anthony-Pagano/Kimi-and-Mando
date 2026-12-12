// A soft sheet with something under it: his blanket. It lies flat, with
// rounded edges and corners, and rises over each bump in the config, the way
// a blanket follows a belly and two feet. It can also breathe: the model
// keeps a second shape, breathed in, and the mesh can be moved between the two.

import { BufferGeometry, Float32BufferAttribute } from "three";
import type { ClothBump, ClothPart, Visuals } from "../config/visuals";

/** How high the bumps lift the sheet at a point, `breath` (0 to 1) of a breath in. */
function liftAt(x: number, z: number, bumps: readonly ClothBump[], breath: number, blend: number): number {
  // Where two bumps meet, the higher one wins, with a soft valley between
  // them instead of a crease (adding high powers does that).
  let total = 0;
  for (const bump of bumps) {
    const away = Math.hypot((x - bump.at[0]) / bump.reach[0], (z - bump.at[1]) / bump.reach[1]);
    if (away >= 1) continue;
    // Broad on top, then easing down to nothing at its reach.
    const high = (bump.height + (bump.breath ?? 0) * breath) * (1 - away ** 3) ** 2;
    total += high ** blend;
  }
  return total ** (1 / blend);
}

/** Places along one side, from edge to edge: close together where the edge rounds, evenly spread between. */
function placesAlong(length: number, rim: number, rimSteps: number, steps: number): number[] {
  const inner = length / 2 - rim;
  const edge = Array.from({ length: rimSteps }, (_, step) => inner + rim * Math.cos((step / rimSteps) * (Math.PI / 2)));
  const between = Array.from({ length: steps + 1 }, (_, step) => -inner + (step / steps) * inner * 2);
  return [...edge.map((place) => -place), ...between, ...edge.reverse()];
}

export function clothGeometry(part: ClothPart, visuals: Visuals): BufferGeometry {
  const [width, thick, depth] = part.size;
  const { rimSegments, clothSteps, clothBlend } = visuals.rounding;
  // The edge is a quarter circle, as high as the sheet is thick; corners round wider.
  const rim = Math.min(thick, width / 2, depth / 2);
  const corner = Math.min(part.corner, width / 2, depth / 2);
  const xs = placesAlong(width, rim, rimSegments, clothSteps);
  const zs = placesAlong(depth, rim, rimSegments, clothSteps);

  const shape = (breath: number): BufferGeometry => {
    const top: number[] = [];
    const bottom: number[] = [];
    for (const z of zs) {
      for (const x of xs) {
        // How far in from the nearest edge, which says how far up its rounding.
        const inside = Math.min(width / 2 - Math.abs(x), depth / 2 - Math.abs(z), rim);
        const high = thick * Math.sqrt(Math.max(0, 1 - (1 - inside / rim) ** 2));
        // In a corner, each square ring of points is drawn in to a quarter circle.
        const overX = Math.max(0, Math.abs(x) - (width / 2 - corner));
        const overZ = Math.max(0, Math.abs(z) - (depth / 2 - corner));
        const pull = overX > 0 && overZ > 0 ? Math.max(overX, overZ) / Math.hypot(overX, overZ) : 1;
        const [atX, atZ] = [x - Math.sign(x) * overX * (1 - pull), z - Math.sign(z) * overZ * (1 - pull)];
        // The bumps are measured from the piece it belongs to, not from the sheet.
        const lift = liftAt(atX + part.at[0], atZ + part.at[2], part.bumps, breath, clothBlend);
        top.push(atX, high + lift, atZ);
        bottom.push(atX, lift, atZ);
      }
    }
    // Two triangles between each four neighbours: facing up on top, down
    // underneath, so it's closed all round and casts a shadow.
    const faces: number[] = [];
    const [across, under] = [xs.length, xs.length * zs.length];
    for (let row = 0; row < zs.length - 1; row++) {
      for (let column = 0; column < across - 1; column++) {
        const a = row * across + column;
        const [b, c, d] = [a + 1, a + across, a + across + 1];
        faces.push(a, c, b, b, c, d);
        faces.push(under + a, under + b, under + c, under + b, under + d, under + c);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute([...top, ...bottom], 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    return geometry;
  };

  const cloth = shape(0);
  if (part.bumps.some((bump) => bump.breath)) {
    const full = shape(1);
    cloth.morphAttributes.position = [full.getAttribute("position")];
    cloth.morphAttributes.normal = [full.getAttribute("normal")];
  }
  return cloth;
}
