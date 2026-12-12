import type { Room } from "@kimi-mando/shared";
import { Box3, Color, Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, type FurnitureSpec } from "../config/visuals";
import { createApartment } from "./apartment";

const apartment = createApartment(VISUALS);
apartment.group.updateMatrixWorld(true);
const { rooms, walls, floorThickness } = VISUALS.apartment;
const roomNames = Object.keys(rooms) as Room[];

/** The box an object fills in the world, from its actual meshes. */
const boundsOf = (object: Parameters<Box3["setFromObject"]>[0]): Box3 => new Box3().setFromObject(object);

/** The same for a piece of furniture, leaving out what's only there while it's switched on (a laptop on the desk), unless that's all there is (his moving boxes, a heap of mess). */
function boundsOfAlways(spec: FurnitureSpec): Box3 {
  const sometimes = new Set((spec.pieces ?? []).filter((each) => each.on === "show" || each.on === "grow").map((each) => each.name));
  const box = new Box3();
  for (const child of apartment.furniture[spec.name]!.children) if (spec.parts.length === 0 || !sometimes.has(child.name)) box.expandByObject(child);
  return box;
}
const specOf = (name: string): FurnitureSpec => VISUALS.apartment.furniture.find((each) => each.name === name)!;

describe("createApartment", () => {
  it("lays a floor for each room, inside the room's bounds, at floor height", () => {
    for (const room of roomNames) {
      const floor = apartment.rooms[room].getObjectByName("floor");
      expect(floor, room).toBeInstanceOf(Mesh);
      const box = boundsOf(floor!);
      const { x, z } = rooms[room];
      expect(box.min.x).toBeGreaterThanOrEqual(x[0]);
      expect(box.max.x).toBeLessThanOrEqual(x[1]);
      expect(box.min.z).toBeGreaterThanOrEqual(z[0]);
      expect(box.max.z).toBeLessThanOrEqual(z[1]);
      expect(box.max.y).toBeCloseTo(floorThickness);
    }
  });

  it("has every piece of furniture the brief asks for", () => {
    for (const name of ["couch", "tv", "bed", "fridge", "desk", "camera", "ringLight"]) {
      expect(apartment.furniture[name], name).toBeDefined();
    }
  });

  it("keeps every piece of furniture inside its own room", () => {
    for (const spec of VISUALS.apartment.furniture.filter((each) => !each.onWall)) {
      const box = boundsOf(apartment.furniture[spec.name]!);
      const { x, z } = rooms[spec.room];
      const where = `${spec.name} in ${spec.room}`;
      expect(box.min.x, where).toBeGreaterThanOrEqual(x[0]);
      expect(box.max.x, where).toBeLessThanOrEqual(x[1]);
      expect(box.min.z, where).toBeGreaterThanOrEqual(z[0]);
      expect(box.max.z, where).toBeLessThanOrEqual(z[1]);
    }
  });

  it("stands each piece on the floor, or on the piece it rests on: never floating or sunk", () => {
    // Within a centimetre: a sink sits slightly into the counter top.
    const touching = 0.01;
    for (const spec of VISUALS.apartment.furniture.filter((each) => !each.onWall)) {
      const bottom = boundsOfAlways(spec).min.y;
      const support = spec.restsOn
        ? boundsOfAlways(specOf(spec.restsOn)).max.y
        : floorThickness;
      expect(Math.abs(bottom - support), `${spec.name} on ${spec.restsOn ?? "the floor"}`).toBeLessThanOrEqual(
        touching,
      );
    }
  });

  it("hangs what's on a wall right on one, or stands it on top", () => {
    const stretches = apartment.walls.children.flatMap((wall) => wall.children).map(boundsOf);
    const onWalls = VISUALS.apartment.furniture.filter((each) => each.onWall);
    expect(onWalls.map(({ name }) => name)).toEqual(["couchLamp", "neonSign", "window", "bedroomPictures", "shelf", "towelRail"]);
    for (const spec of onWalls) {
      const [part] = apartment.furniture[spec.name]!.children;
      expect(stretches.some((wall) => wall.expandByScalar(0.001).intersectsBox(boundsOf(part!))), spec.name).toBe(true);
    }
  });

  it("hangs the neon sign on the bare wall over the island: clear of the window, under the wall's top, over the low wall beside it", () => {
    const sign = boundsOf(apartment.furniture.neonSign!);
    const window = boundsOf(apartment.furniture.window!);
    expect(window.min.x - sign.max.x).toBeGreaterThan(0.1);
    expect(sign.min.x).toBeGreaterThan(rooms.kitchen.x[0]);
    expect(sign.max.y).toBeLessThan(walls[0]!.height - 0.05);
    expect(sign.min.y).toBeGreaterThan(1);
    // Flat on the wall: no more in Kimi's way than the window is.
    expect(sign.max.z).toBeLessThanOrEqual(window.max.z);
  });

  it("lights the kitchen from the neon sign at least as brightly as the wall lamp it took the place of, from the same height and as far out", () => {
    const light = apartment.lights["neonSign.light"]!;
    const spec = specOf("neonSign").pieces![0]!.light!;
    /** How bright a light looks: its strength, with green counting most and blue least, as for the eye. */
    const bright = (color: string, intensity: number): number => {
      const { r, g, b } = new Color(color);
      return intensity * (0.2126 * r + 0.7152 * g + 0.0722 * b);
    };
    expect(bright(spec.color, spec.intensity)).toBeGreaterThanOrEqual(bright("#FFD9A0", 1.8));
    expect(spec.reach).toBeGreaterThanOrEqual(4.5);
    expect(light.getWorldPosition(new Vector3()).distanceTo(new Vector3(0.95, 1.62, -3.45))).toBeLessThan(0.5);
  });

  it("runs the kitchen tap's water from its mouth down into the tub, with the foam inside the rim", () => {
    const { sink } = apartment.furniture;
    const tub = boundsOf(sink!.children[specOf("sink").parts.findIndex(({ shape }) => shape === "bowl")]!);
    const tap = boundsOf(sink!.children[specOf("sink").parts.findIndex(({ shape }) => shape === "pipe")]!);
    const [water, stream, ...foam] = apartment.pieces["sink.water"]!.children.map(boundsOf);
    const middle = stream!.getCenter(new Vector3());
    // It starts inside the tap's neck, over the tub, and ends in the water.
    expect(stream!.max.y).toBeGreaterThan(tap.max.y - 0.15);
    expect(tap.containsPoint(new Vector3(middle.x, stream!.max.y, middle.z))).toBe(true);
    expect(stream!.min.y).toBeLessThan(water!.max.y);
    expect(water!.max.y).toBeLessThan(tub.max.y);
    for (const each of [water!, stream!, ...foam]) {
      expect(each.min.x).toBeGreaterThan(tub.min.x);
      expect(each.max.x).toBeLessThan(tub.max.x);
      expect(each.min.z).toBeGreaterThan(tub.min.z);
      expect(each.max.z).toBeLessThan(tub.max.z);
    }
  });

  it("puts each piece of furniture in its room's group", () => {
    for (const spec of VISUALS.apartment.furniture) {
      expect(apartment.furniture[spec.name]!.parent).toBe(apartment.rooms[spec.room]);
    }
  });

  /** Points along a wall's centre line, `distance` from its start, at `height` above the ground. */
  const alongWall = (wall: (typeof walls)[number], distance: number, height: number): Vector3 => {
    const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
    return new Vector3(
      wall.from[0] + ((wall.to[0] - wall.from[0]) / length) * distance,
      height,
      wall.from[1] + ((wall.to[1] - wall.from[1]) / length) * distance,
    );
  };
  const inWall = (wallIndex: number, point: Vector3): boolean =>
    apartment.walls.children[wallIndex]!.children.some((piece) => boundsOf(piece).containsPoint(point));

  it("leaves each doorway open across its whole width, with wall right up to its edges", () => {
    const nudge = 0.02;
    walls.forEach((wall, index) => {
      for (const door of wall.doors ?? []) {
        const low = floorThickness + 0.1;
        const edges = [door.at - door.width / 2, door.at + door.width / 2];
        // Open: the middle and just inside both edges.
        for (const distance of [door.at, edges[0]! + nudge, edges[1]! - nudge]) {
          expect(inWall(index, alongWall(wall, distance, low)), `door at ${door.at}`).toBe(false);
        }
        // Wall: just outside both edges.
        for (const distance of [edges[0]! - nudge, edges[1]! + nudge]) {
          expect(inWall(index, alongWall(wall, distance, low)), `beside door at ${door.at}`).toBe(true);
        }
      }
    });
  });

  it("builds each wall along its own line, at its own height, with one piece per stretch", () => {
    const { thickness } = VISUALS.apartment.wall;
    walls.forEach((wall, index) => {
      const pieces = apartment.walls.children[index]!.children;
      expect(pieces).toHaveLength((wall.doors?.length ?? 0) + 1);
      const along = { minX: Math.min(wall.from[0], wall.to[0]), maxX: Math.max(wall.from[0], wall.to[0]) };
      const alongZ = { minZ: Math.min(wall.from[1], wall.to[1]), maxZ: Math.max(wall.from[1], wall.to[1]) };
      for (const piece of pieces) {
        const box = boundsOf(piece);
        // Inside the wall's strip: its line, widened by half a thickness all round.
        expect(box.min.x).toBeGreaterThanOrEqual(along.minX - thickness / 2 - 1e-6);
        expect(box.max.x).toBeLessThanOrEqual(along.maxX + thickness / 2 + 1e-6);
        expect(box.min.z).toBeGreaterThanOrEqual(alongZ.minZ - thickness / 2 - 1e-6);
        expect(box.max.z).toBeLessThanOrEqual(alongZ.maxZ + thickness / 2 + 1e-6);
        expect(box.min.y).toBeCloseTo(0);
        expect(box.max.y).toBeCloseTo(wall.height);
      }
      // The wall reaches both of its ends (and half a thickness beyond, to close corners).
      expect(inWall(index, alongWall(wall, 0, 0.05))).toBe(true);
      const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
      expect(inWall(index, alongWall(wall, length, 0.05))).toBe(true);
    });
  });
});
