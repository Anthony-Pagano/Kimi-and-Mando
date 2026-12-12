// Joins what never moves in the home (the floors, the walls and all that
// stands still of the furniture) into a few big shapes, once everything that
// measures the furniture has done so. It looks the same, but the graphics card
// is asked to draw a few things each frame instead of well over a hundred,
// and as many again for the shadows.

import { Group, Mesh, type MeshStandardMaterial, type Object3D } from "three";
import type { Visuals } from "../config/visuals";
import type { Apartment } from "./apartment";
import { joinParts } from "./shapes";

/** Whether a part can be one with others: not if it lights up, or is a cloth that rises and sinks. */
const joins = (part: Object3D): part is Mesh =>
  part instanceof Mesh && (part.material as MeshStandardMaterial).emissive.getHex() === 0 && Object.keys(part.geometry.morphAttributes).length === 0;

/** Joins these parts into `frame`: those that cast a shadow, and those too small to. They `stay` if they'll never move from where they are now. */
function join(parts: readonly Object3D[], frame: Object3D, visuals: Visuals, stay = false): void {
  for (const casts of [true, false]) {
    const these = parts.filter(joins).filter(({ castShadow }) => castShadow === casts);
    if (these.length < 2) continue;
    const whole = joinParts(these, frame, visuals);
    whole.castShadow = casts;
    whole.receiveShadow = true;
    // Whether the pointer is on it is asked of the parts: most are out of its way at a glance, while the whole would be gone through triangle by triangle.
    if (stay) whole.raycast = (ray, hits) => these.forEach((part) => part.raycast(ray, hits));
    frame.add(whole);
  }
}

/** Call it last: after this the furniture's own groups hold only what moves, comes and goes or lights up, and the doors are as they were. */
export function joinStill(apartment: Apartment, visuals: Visuals): void {
  const { group, rooms, furniture, pieces, walls } = apartment;
  group.updateMatrixWorld(true);
  // What moves is joined within itself, unless its parts come one by one, or it's a door: Kimi keeps clear of those as they swing, and measures them part by part.
  for (const { name, pieces: specs = [] } of visuals.apartment.furniture) {
    for (const spec of specs) if (spec.on !== "grow" && spec.on !== "hinge") join([...pieces[`${name}.${spec.name}`]!.children], pieces[`${name}.${spec.name}`]!, visuals);
  }
  const { frontDoor: _, ...still } = furniture;
  const whole = new Group();
  whole.name = "still";
  group.add(whole);
  whole.updateMatrixWorld(true);
  join([group, walls, ...walls.children, ...Object.values(rooms), ...Object.values(still)].flatMap((holder) => [...holder.children]), whole, visuals, true);
}
