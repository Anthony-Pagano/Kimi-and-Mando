// Builds the apartment from VISUALS.apartment: a floor for each room, the
// walls with their doorways, and the furniture. Everything here is assembly;
// where things go and what colour they are is all in the config.

import type { Room } from "@kimi-mando/shared";
import { Group, PointLight, type Object3D } from "three";
import { degrees, type FurnitureSpec, type Visuals, type WallSpec } from "../config/visuals";
import { buildGroup, makePart } from "./shapes";

export interface Apartment {
  /** Everything: add this to the scene. */
  readonly group: Group;
  /** One group per room, holding its floor (named "floor") and its furniture. */
  readonly rooms: Readonly<Record<Room, Group>>;
  /** Each piece of furniture by its config name, for later steps to find (the couch, the bed…). */
  readonly furniture: Readonly<Record<string, Group>>;
  /** The furniture's switchable pieces, by "furniture.piece" ("tv.screen"); reactions.ts switches them. */
  readonly pieces: Readonly<Record<string, Object3D>>;
  /** The light each piece throws, for those that have one, by the same names. */
  readonly lights: Readonly<Record<string, PointLight>>;
  /** One group per wall in the config (same order), holding its pieces between doorways. */
  readonly walls: Group;
}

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

/** The slab under the whole home, from its first room's edge to its last one's. */
function makeBase(visuals: Visuals): Group["children"][number] {
  const { rooms, floorBase } = visuals.apartment;
  const { color, thickness, round } = floorBase;
  const all = Object.values(rooms);
  const [left, right] = [Math.min(...all.map(({ x }) => x[0])), Math.max(...all.map(({ x }) => x[1]))];
  const [back, front] = [Math.min(...all.map(({ z }) => z[0])), Math.max(...all.map(({ z }) => z[1]))];
  const base = makePart({ shape: "box", size: [right - left, thickness, front - back], round, at: [(left + right) / 2, thickness / 2, (back + front) / 2], color }, visuals);
  base.name = "base";
  return base;
}

/**
 * One wall: the stretches between its doorways, each a rounded box standing
 * on the ground. The wall runs half a thickness past each end, so walls that
 * meet at a corner overlap instead of leaving a notch.
 */
function makeWall(wall: WallSpec, visuals: Visuals): Group {
  const { thickness, color, round } = visuals.apartment.wall;
  const dx = wall.to[0] - wall.from[0];
  const dz = wall.to[1] - wall.from[1];
  const length = Math.hypot(dx, dz);
  const alongX = dz === 0;

  // The stretches of wall, as [start, end] distances from `from`.
  const stretches: [number, number][] = [];
  let start = -thickness / 2;
  const doors = [...(wall.doors ?? [])].sort((a, b) => a.at - b.at);
  for (const door of doors) {
    stretches.push([start, door.at - door.width / 2]);
    start = door.at + door.width / 2;
  }
  stretches.push([start, length + thickness / 2]);

  const group = new Group();
  for (const [from, to] of stretches) {
    const middle = (from + to) / 2;
    const stretch = to - from;
    const piece = makePart(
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
    group.add(piece);
  }
  return group;
}

/**
 * One piece of furniture: its parts, placed on the room's floor and turned.
 * Its switchable pieces are added to `pieces`, and the light of each that has
 * one to `lights`. A light hangs beside its piece, not inside it: a piece
 * that's hidden until it's on would hide its light too, and whether a light
 * counts is for reactions.ts alone to say.
 */
function makeFurniture(spec: FurnitureSpec, pieces: Record<string, Object3D>, lights: Record<string, PointLight>, visuals: Visuals): Group {
  const piece = new Group();
  piece.name = spec.name;
  for (const part of spec.parts) piece.add(makePart(part, visuals));
  for (const each of spec.pieces ?? []) {
    const built = buildGroup(each, {}, visuals);
    const name = `${spec.name}.${each.name}`;
    piece.add(built);
    pieces[name] = built;
    if (each.light) {
      const light = new PointLight(each.light.color, 0, each.light.reach);
      // `at` is measured from the piece, like its parts.
      built.updateMatrix();
      light.position.set(...each.light.at).applyMatrix4(built.matrix);
      piece.add(light);
      lights[name] = light;
    }
  }
  piece.position.set(spec.at[0], visuals.apartment.floorThickness, spec.at[1]);
  piece.rotation.y = degrees(spec.turn ?? 0);
  return piece;
}

export function createApartment(visuals: Visuals): Apartment {
  const group = new Group();
  group.name = "apartment";

  group.add(makeBase(visuals));
  const rooms = {} as Record<Room, Group>;
  for (const room of Object.keys(visuals.apartment.rooms) as Room[]) {
    const roomGroup = new Group();
    roomGroup.name = room;
    roomGroup.add(makeFloor(room, visuals));
    rooms[room] = roomGroup;
    group.add(roomGroup);
  }

  const furniture: Record<string, Group> = {};
  const pieces: Record<string, Object3D> = {};
  const lights: Record<string, PointLight> = {};
  for (const spec of visuals.apartment.furniture) {
    const piece = makeFurniture(spec, pieces, lights, visuals);
    furniture[spec.name] = piece;
    rooms[spec.room].add(piece);
  }

  const walls = new Group();
  walls.name = "walls";
  for (const wall of visuals.apartment.walls) walls.add(makeWall(wall, visuals));
  group.add(walls);

  return { group, rooms, furniture, pieces, lights, walls };
}
