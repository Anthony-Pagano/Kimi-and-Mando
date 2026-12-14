// Finds Kimi's way past what's solid: the furniture, the walls, the doors as
// they stand right now, and Mando. Each thing is a box reaching down to the
// floor (she never goes underneath). If one is in the way of the straight
// line to where she's going, she heads for a point just over it, or just past
// one of its corners, whichever makes the shorter way. That's worked out
// again every frame, so it's a rule of thumb, not a planned route. Should it
// ever get her nowhere, there's a plain way that can't fail: up, over
// everything, and down (`over`).

import { Box3, Vector3, type Object3D } from "three";
import type { Visuals } from "../config/visuals";
import type { Apartment } from "../scene/apartment";
import { placeBoxes } from "../scene/item-places";

export interface KimiSteering {
  /** Takes in where the doors and Mando are now (call every frame, before the others). `him` is null when he's out. */
  look(him: { readonly head: Vector3; readonly feet: Vector3 } | null): void;
  /** Where to head for right now, to get from one point to another: written into `out`. */
  headFor(from: Vector3, to: Vector3, out: Vector3): Vector3;
  /** The plain way that always gets there: straight up, across over everything in between, and down again. Where to head for right now, written into `out`. */
  over(from: Vector3, to: Vector3, out: Vector3): Vector3;
  /** Whether a point is clear of everything but Mando. */
  free(point: Vector3): boolean;
  /** How high the top of what's straight under a point is: where her feet would touch down. Infinity if that's Mando, or something as high as she is. */
  under(point: Vector3): number;
  /** Whether she may go to a point in a move of hers: with at least this share of her size round her there, or no nearer to anything (Mando too) than she is at `from`. */
  roomAt(point: Vector3, from: Vector3, share: number): boolean;
  /** Moves a point beside Mando clear of everything, and out from under a lamp she'd seem to wear: over his head, if what's in the way would push it into him. */
  clear(point: Vector3): void;
  /** Moves a point out of whatever has moved onto it: a door, or Mando. Returns whether anything had. */
  dodge(point: Vector3): boolean;
  /** She's at something new: whichever side of things she was on doesn't matter any more. */
  startAfresh(): void;
}

const AXES = ["x", "y", "z"] as const;

export function createKimiSteering(apartment: Apartment, visuals: Visuals): KimiSteering {
  const { size, margin, tries, clearance, himself, hats, swingRoom, sticksTo } = visuals.characters.kimi.steering;
  const floor = visuals.apartment.floorThickness;

  // --- What's solid ------------------------------------------------------------
  /** The box round something, down to the floor. */
  const measure = (object: Object3D, box = new Box3()): Box3 => {
    box.setFromObject(object);
    box.min.y = 0;
    return box;
  };
  const frontDoor = apartment.furniture.frontDoor!;
  /** Cupboards with a door: the fridge. */
  const cupboards = visuals.apartment.furniture.flatMap(({ name, pieces = [] }) =>
    pieces.filter((piece) => piece.on === "hinge").map((piece) => ({ body: apartment.furniture[name]!, door: apartment.pieces[`${name}.${piece.name}`]! })),
  );
  const doors = [frontDoor, ...cupboards.map(({ door }) => door)];
  // What comes and goes isn't in her way; what only lights up (a lamp's shade) is.
  const comesAndGoes = new Set(
    visuals.apartment.furniture.flatMap(({ name, pieces = [] }) => pieces.filter((piece) => piece.on !== "glow").map((piece) => apartment.pieces[`${name}.${piece.name}`]!)),
  );
  const lights = new Set<Object3D>(Object.values(apartment.lights));
  apartment.group.updateMatrixWorld(true);
  // A cupboard is one box, its door shut: as two that touch, each would send her round into the other.
  const shut = cupboards.map(({ body, door }) => {
    const angle = door.rotation.y;
    door.rotation.y = 0;
    const box = measure(body);
    door.rotation.y = angle;
    door.updateWorldMatrix(true, true);
    return box;
  });
  // These never move, so they're measured once. A flat thing (the rug) is in nobody's way.
  const parts = [
    ...Object.values(apartment.furniture).filter((piece) => piece !== frontDoor).flatMap((piece) => piece.children),
    ...apartment.walls.children.flatMap((wall) => wall.children),
  ].filter((part) => !comesAndGoes.has(part) && !lights.has(part));
  const still = [...shut, ...parts.map((part) => measure(part)), ...placeBoxes(visuals)]
    .filter((box) => box.max.y > floor + margin)
    // What's all inside something bigger (a table's legs, once its top reaches the floor) changes nothing.
    .filter((box, index, all) => !all.some((other, at) => at !== index && other.containsBox(box) && !(box.containsBox(other) && index < at)));
  const doorBoxes = doors.map((door) => measure(door));
  const doorAngles = doors.map((door) => door.rotation.y);
  const swinging = doors.map(() => false);
  const him = new Box3();
  /** He's standing or sitting, not lying down. */
  let upright = true;
  const moving: Box3[] = [...doorBoxes];
  const solid: Box3[] = [...still, ...moving];

  // --- Her size ------------------------------------------------------------------
  // She's a box too, measured from her feet. Instead of moving a box about,
  // every solid thing is made bigger by her size, and she's a point.
  const grow = { min: new Vector3(size.side, size.up, size.side), max: new Vector3(size.side, size.down, size.side) };

  /**
   * How much room a point has from a box, as a share of her size: 1 or more,
   * she doesn't touch it there; 0 or less, the point itself is inside it.
   */
  function room(point: Vector3, box: Box3): number {
    let most = -Infinity;
    for (const axis of AXES) most = Math.max(most, (box.min[axis] - point[axis]) / grow.min[axis], (point[axis] - box.max[axis]) / grow.max[axis]);
    return most;
  }

  /** The first and last share of the line between two points that's inside a box made bigger by `share` of her size, or null if it misses. */
  const span = { enter: 0, leave: 1 };
  function crosses(from: Vector3, to: Vector3, box: Box3, share: number, axes: readonly (typeof AXES)[number][] = AXES): typeof span | null {
    span.enter = 0;
    span.leave = 1;
    for (const axis of axes) {
      const [low, high] = [box.min[axis] - grow.min[axis] * share, box.max[axis] + grow.max[axis] * share];
      const run = to[axis] - from[axis];
      if (Math.abs(run) < 1e-9) {
        if (from[axis] <= low || from[axis] >= high) return null;
        continue;
      }
      const [a, b] = [(low - from[axis]) / run, (high - from[axis]) / run];
      span.enter = Math.max(span.enter, Math.min(a, b));
      span.leave = Math.min(span.leave, Math.max(a, b));
    }
    return span.enter < span.leave ? span : null;
  }

  /** The share of her size to keep from a box on this way: all of it, unless she sets off from, or is going to, somewhere nearer it than that. */
  const shareFor = (from: Vector3, to: Vector3, box: Box3): number => Math.min(1, room(from, box), room(to, box)) - 1e-3;

  /** The first box in the way between two points, or null. */
  function inTheWay(from: Vector3, to: Vector3, goal: Vector3): Box3 | null {
    let first: Box3 | null = null;
    let soonest = Infinity;
    for (const box of solid) {
      // Most are nowhere near, even with all the room she'd like.
      if (!crosses(from, to, box, 1)) continue;
      const share = shareFor(from, goal, box);
      const hit = share > 0 && crosses(from, to, box, share);
      // Of two that start at the same place, the first: a cupboard, rather than its shut door.
      if (hit && hit.enter < soonest - 1e-6) [first, soonest] = [box, hit.enter];
    }
    return first;
  }

  /** The four corners of the box in the way, a little outside it, and how far it is from each to where she's going. */
  const corners = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const onwards = [0, 0, 0, 0];
  /** Whether something else stands at each. */
  const blocked = [false, false, false, false];

  /** The best way past one box: over it, or round by its corners. Written into `out`. */
  function past(from: Vector3, to: Vector3, box: Box3, out: Vector3): void {
    // Over it: up to its near edge, then (once she's up there) across to its far edge.
    const top = box.max.y + grow.max.y + margin;
    const level = crosses(from, to, box, 1, ["x", "z"]);
    const up = from.y < top - margin / 2;
    out.lerpVectors(from, to, level ? (up ? level.enter : level.leave) : 0);
    out.y = top;
    let best = from.distanceTo(out) + out.distanceTo(to);

    const share = shareFor(from, to, box);
    corners.forEach((corner, index) => {
      const { min, max } = grow;
      corner.x = index === 0 || index === 3 ? box.min.x - min.x - margin : box.max.x + max.x + margin;
      corner.z = index < 2 ? box.min.z - min.z - margin : box.max.z + max.z + margin;
      // As high as she'd be at that point of the way.
      const [before, after] = [Math.hypot(corner.x - from.x, corner.z - from.z), Math.hypot(to.x - corner.x, to.z - corner.z)];
      corner.y = from.y + (to.y - from.y) * (before / (before + after || 1));
      // No way leads on through a corner where something else stands.
      blocked[index] = solid.some((other) => other !== box && room(corner, other) < 1);
      onwards[index] = blocked[index] || crosses(corner, to, box, share) ? Infinity : corner.distanceTo(to);
    });
    corners.forEach((corner, index) => {
      // Straight on from this corner, or else by way of the next one round, either way.
      const byWayOf = (next: number): number => corner.distanceTo(corners[next]!) + onwards[next]!;
      const rest = Math.min(onwards[index]!, byWayOf((index + 1) % 4), byWayOf((index + 3) % 4));
      const length = from.distanceTo(corner) + rest;
      if (blocked[index] || length >= best || crosses(from, corner, box, share)) return;
      out.copy(corner);
      best = length;
    });
  }

  /** The room she keeps from something that's come near her, as a share of her size. Doors get all of it, as they swing, and so does Mando on his feet or sitting, as he walks off; lying down, he stays put. */
  const keeps = (box: Box3): number => (doorBoxes.includes(box) || (box === him && upright) ? 1 : clearance);

  /**
   * Which side of each box she went to last. It stays the one unless another is
   * clearly shorter: beside him as his head sways, she'd fly from one side of
   * the TV to the other and back. Once she's at something new, `startAfresh`
   * forgets them.
   */
  const sides = new Map<Box3, number>();

  /**
   * Moves a point out of a box, sideways or up: the shortest way that isn't
   * into something else, as when he stands at the fridge and its door opens
   * with her between them. If there's none, the shortest way.
   */
  function leave(at: Vector3, box: Box3): boolean {
    const share = keeps(box);
    // Right at the edge of it, give or take rounding, is out of it: or she'd be moved there again every frame, and hang there for good.
    if (room(at, box) >= share - 1e-6) return false;
    const ways = ([
      ["x", box.min.x - grow.min.x * share],
      ["x", box.max.x + grow.max.x * share],
      ["z", box.min.z - grow.min.z * share],
      ["z", box.max.z + grow.max.z * share],
      ["y", box.max.y + grow.max.y * share],
    ] as const).map(([axis, to], side) => [axis, to, side, Math.abs(to - at[axis]) - (sides.get(box) === side ? sticksTo : 0)] as const).toSorted((one, other) => one[3] - other[3]);
    const free = ([axis, to]: (typeof ways)[number]): boolean => {
      point.copy(at)[axis] = to;
      return solid.every((other) => other === box || room(point, other) >= keeps(other) - 1e-6);
    };
    const [axis, to, side] = ways.find(free) ?? ways[0]!;
    sides.set(box, side);
    at[axis] = to;
    return true;
  }

  // --- What she'd seem to wear -----------------------------------------------------
  // Each from the camera's first place: where it is, the way to it, and the way to the right and up in the picture.
  const eye = new Vector3(...visuals.camera.position);
  const worn = hats.things.map((name) => {
    const way = new Box3().setFromObject(apartment.pieces[name]!).getCenter(new Vector3()).sub(eye);
    const right = new Vector3(-way.z, 0, way.x).normalize();
    return { way, right, up: new Vector3().crossVectors(right, way).normalize() };
  });
  const head = new Vector3();
  /** The way out from under it: to the right in the picture, as when she comes round to talk. */
  const off = new Vector3(...visuals.characters.kimi.beside.talking.direction).normalize();

  /** Moves a point beside Mando further from him, if one of those would be right over her head there. */
  function takeOff(at: Vector3): void {
    for (const { way, right, up } of worn) {
      head.copy(at).sub(eye).y += hats.head;
      const near = head.dot(way) / way.lengthSq();
      // It's in front of her, not behind.
      if (near >= 1) continue;
      head.addScaledVector(way, -near);
      const [aside, under] = [head.dot(right), -head.dot(up)];
      const share = Math.min(1, aside / hats.eases + 1, (hats.over + hats.eases - Math.abs(under)) / hats.eases);
      if (share > 0 && aside < hats.aside) at.addScaledVector(off, ((hats.aside - aside) / off.dot(right)) * share);
    }
  }

  const point = new Vector3();
  const aim = new Vector3();

  return {
    look(mando) {
      doors.forEach((door, index) => {
        // Most of the time a door stands still. One that's swinging gets more room, as it'll be further on by the time she has moved.
        const swings = door.rotation.y !== doorAngles[index];
        if (!swings && !swinging[index]) return;
        [doorAngles[index], swinging[index]] = [door.rotation.y, swings];
        door.updateWorldMatrix(true, true);
        const box = measure(door, doorBoxes[index]);
        if (swings) box.expandByScalar(swingRoom);
      });
      const known = moving.includes(him);
      if (mando) {
        him.setFromPoints([mando.head, mando.feet]).expandByScalar(himself);
        upright = mando.head.y - mando.feet.y > 2 * himself;
        if (!known) [moving, solid].forEach((list) => list.push(him));
      } else if (known) [moving, solid].forEach((list) => list.splice(list.indexOf(him), 1));
    },
    startAfresh: () => sides.clear(),
    headFor(from, to, out) {
      out.copy(to);
      for (let attempt = 0; attempt < tries; attempt++) {
        const box = inTheWay(from, out, to);
        if (!box) break;
        past(from, aim.copy(out), box, out);
      }
      return out;
    },
    over(from, to, out) {
      // As high as the tallest thing still ahead of her. Everything reaches down to the floor, so there's nothing above her on the way up, nor above her place on the way down.
      let top = -Infinity;
      for (const box of solid) {
        const share = shareFor(from, to, box);
        if (share > 0 && crosses(from, to, box, share, ["x", "z"])) top = Math.max(top, box.max.y + grow.max.y * share);
      }
      if (from.y < top) return out.copy(from).setY(top + margin);
      return out.copy(to).setY(Math.max(to.y, top));
    },
    free(at) {
      return solid.every((box) => box === him || room(at, box) >= keeps(box));
    },
    under(at) {
      let top = floor;
      for (const box of solid) {
        const beside = Math.max(box.min.x - at.x, at.x - box.max.x, box.min.z - at.z, at.z - box.max.z);
        // Beside it, with nearly all the room she needs.
        if (beside >= size.side * clearance) continue;
        if (box === him || box.max.y > at.y) return Infinity;
        top = Math.max(top, box.max.y);
      }
      return top;
    },
    roomAt: (at, from, share) => solid.every((box) => room(at, box) >= share || room(at, box) >= room(from, box) - 1e-3),
    clear(at) {
      takeOff(at);
      let moved = false;
      for (const box of solid) if (box !== him && leave(at, box)) moved = true;
      // Only over him if that's what put her place in him, not if he just leans towards her: she'd bob up and down with him.
      if (!moved || !moving.includes(him) || !upright || room(at, him) >= keeps(him)) return;
      at.y = him.max.y + grow.max.y;
      // And over whatever reaches higher than he does there (an open door).
      for (const box of solid) if (room(at, box) < keeps(box)) at.y = Math.max(at.y, box.max.y + grow.max.y);
    },
    dodge(at) {
      let moved = false;
      for (const box of moving) if (leave(at, box)) moved = true;
      return moved;
    },
  };
}
