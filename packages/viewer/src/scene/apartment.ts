// Builds the apartment from VISUALS.apartment: a floor for each room, the
// walls with their doorways, and the furniture. Everything here is assembly;
// where things go and what colour they are is all in the config.

import type { Room } from "@kimi-mando/shared";
import { Group } from "three";
import type { FurnitureSpec, Visuals, WallSpec } from "../config/visuals";
import { makePart } from "./shapes";

export interface Apartment {
  /** Everything: add this to the scene. */
  readonly group: Group;
  /** One group per room, holding its floor (named "floor") and its furniture. */
  readonly rooms: Readonly<Record<Room, Group>>;
  /** Each piece of furniture by its config name, for later steps to find (the couch, the bed…). */
  readonly furniture: Readonly<Record<string, Group>>;
  /** The wall pieces. */
  readonly walls: Group;
}

const degrees = (deg: number): number => (deg * Math.PI) / 180;

/** A room's floor: a thin rounded slab on the ground, a hair smaller than the room so neighbours show a seam. */
function makeFloor(room: Room, visuals: Visuals): Group["children"][number] {
  const { rooms, floorThickness, floorRound, floorSeam } = visuals.apartment;
  const { x, z, floorColor } = rooms[room];
  const floor = makePart(
    {
      shape: "box",
      size: [x[1] - x[0] - floorSeam, floorThickness, z[1] - z[0] - floorSeam],
      round: floorRound,
      at: [(x[0] + x[1]) / 2, floorThickness / 2, (z[0] + z[1]) / 2],
      color: floorColor,
    },
    visuals,
  );
  floor.name = "floor";
  return floor;
}

/**
 * The pieces of one wall: the stretches between its doorways. Each piece is
 * a rounded box standing on the ground, as long as the stretch.
 */
function makeWallPieces(wall: WallSpec, visuals: Visuals): Group["children"] {
  const { thickness, color, round } = visuals.apartment.wall;
  const dx = wall.to[0] - wall.from[0];
  const dz = wall.to[1] - wall.from[1];
  const length = Math.hypot(dx, dz);
  const alongX = dz === 0;

  // The stretches of wall, as [start, end] distances from `from`.
  const stretches: [number, number][] = [];
  let start = 0;
  const doors = [...(wall.doors ?? [])].sort((a, b) => a.at - b.at);
  for (const door of doors) {
    stretches.push([start, door.at - door.width / 2]);
    start = door.at + door.width / 2;
  }
  stretches.push([start, length]);

  return stretches.map(([from, to]) => {
    const middle = (from + to) / 2;
    const stretch = to - from;
    return makePart(
      {
        shape: "box",
        size: alongX ? [stretch, wall.height, thickness] : [thickness, wall.height, stretch],
        round,
        at: [
          wall.from[0] + (dx / length) * middle,
          wall.height / 2,
          wall.from[1] + (dz / length) * middle,
        ],
        color,
      },
      visuals,
    );
  });
}

/** One piece of furniture: its parts, placed on the room's floor and turned. */
function makeFurniture(spec: FurnitureSpec, visuals: Visuals): Group {
  const piece = new Group();
  piece.name = spec.name;
  for (const part of spec.parts) piece.add(makePart(part, visuals));
  piece.position.set(spec.at[0], visuals.apartment.floorThickness, spec.at[1]);
  piece.rotation.y = degrees(spec.turn ?? 0);
  return piece;
}

export function createApartment(visuals: Visuals): Apartment {
  const group = new Group();
  group.name = "apartment";

  const rooms = {} as Record<Room, Group>;
  for (const room of Object.keys(visuals.apartment.rooms) as Room[]) {
    const roomGroup = new Group();
    roomGroup.name = room;
    roomGroup.add(makeFloor(room, visuals));
    rooms[room] = roomGroup;
    group.add(roomGroup);
  }

  const furniture: Record<string, Group> = {};
  for (const spec of visuals.apartment.furniture) {
    const piece = makeFurniture(spec, visuals);
    furniture[spec.name] = piece;
    rooms[spec.room].add(piece);
  }

  const walls = new Group();
  walls.name = "walls";
  for (const wall of visuals.apartment.walls) walls.add(...makeWallPieces(wall, visuals));
  group.add(walls);

  return { group, rooms, furniture, walls };
}
