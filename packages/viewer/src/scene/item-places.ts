// The places in the flat for the things that go with his hobbies: how much
// room each takes up, and how a thing is made to fit its place. Just sums; the
// things themselves are in items.ts.

import { Box3, Vector3 } from "three";
import { degrees, type ItemPlace, type Vec3, type Visuals } from "../config/visuals";

/** How a thing of some size goes in a place. */
export interface Fit {
  /** How many times bigger (or smaller) it's made. */
  readonly scale: number;
  /** The small stand it's on, [width, height, depth], or null: it's on the floor. */
  readonly stand: Vec3 | null;
  /** How far behind the middle of the place it goes, in metres, so that its back (or its stand's) is at the place's back. */
  readonly back: number;
}

/** Makes a thing fit: as big as the place lets it be, but never much bigger than it is. A low one gets a stand. */
export function fitItem(size: Vector3, { most: [width, height, depth] }: ItemPlace, { items: { mostBigger, stand } }: Visuals): Fit {
  const fitsIn = (wide: number, high: number, deep: number): number => Math.min(mostBigger, wide / size.x, high / size.y, deep / size.z);
  const scale = fitsIn(width, height, depth);
  if (size.y * scale >= stand.under) return { scale, stand: null, back: (depth - size.z * scale) / 2 };
  // On a stand there's less room over it, and its top has to fit too.
  const on = fitsIn(width - 2 * stand.beyond, height - stand.height, depth - 2 * stand.beyond);
  /** How long a side of the top is: in whole steps, but never more than there's room for. */
  const side = (length: number, room: number): number => Math.min(room, Math.max(stand.least, Math.ceil((length + 2 * stand.beyond) / stand.step - 1e-6) * stand.step));
  const top: Vec3 = [side(size.x * on, width), stand.height, side(size.z * on, depth)];
  return { scale: on, stand: top, back: (depth - top[2]) / 2 };
}

/** The box a place takes up in the flat, from the ground up, with the biggest thing there may be in it. */
export function placeBox({ at: [x, z], facing, most: [width, height, depth] }: ItemPlace, { apartment: { floorThickness } }: Visuals): Box3 {
  const [along, across] = [Math.abs(Math.cos(degrees(facing))), Math.abs(Math.sin(degrees(facing)))];
  const halfX = (width * along + depth * across) / 2;
  const halfZ = (width * across + depth * along) / 2;
  return new Box3(new Vector3(x - halfX, 0, z - halfZ), new Vector3(x + halfX, floorThickness + height, z + halfZ));
}

/** All of them. They're kept clear all the time, so nobody stands in one just as something turns up there. */
export const placeBoxes = (visuals: Visuals): Box3[] => visuals.items.places.map((place) => placeBox(place, visuals));
