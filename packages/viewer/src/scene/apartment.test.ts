import type { Room } from "@kimi-mando/shared";
import { Box3, Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createApartment } from "./apartment";

const apartment = createApartment(VISUALS);
apartment.group.updateMatrixWorld(true);
const { rooms, walls, floorThickness } = VISUALS.apartment;
const roomNames = Object.keys(rooms) as Room[];

/** The box an object fills in the world, from its actual meshes. */
const boundsOf = (object: Parameters<Box3["setFromObject"]>[0]): Box3 => new Box3().setFromObject(object);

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

  it("keeps every piece of furniture inside its own room, standing on the floor", () => {
    for (const spec of VISUALS.apartment.furniture) {
      const box = boundsOf(apartment.furniture[spec.name]!);
      const { x, z } = rooms[spec.room];
      const where = `${spec.name} in ${spec.room}`;
      expect(box.min.x, where).toBeGreaterThanOrEqual(x[0]);
      expect(box.max.x, where).toBeLessThanOrEqual(x[1]);
      expect(box.min.z, where).toBeGreaterThanOrEqual(z[0]);
      expect(box.max.z, where).toBeLessThanOrEqual(z[1]);
      // Nothing sinks into the floor.
      expect(box.min.y, where).toBeGreaterThanOrEqual(floorThickness - 1e-6);
    }
  });

  it("puts each piece of furniture in its room's group", () => {
    for (const spec of VISUALS.apartment.furniture) {
      expect(apartment.furniture[spec.name]!.parent).toBe(apartment.rooms[spec.room]);
    }
  });

  it("leaves every doorway open", () => {
    for (const wall of walls) {
      const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
      const direction = [(wall.to[0] - wall.from[0]) / length, (wall.to[1] - wall.from[1]) / length];
      for (const door of wall.doors ?? []) {
        const centre = new Vector3(
          wall.from[0] + direction[0]! * door.at,
          floorThickness + 0.1,
          wall.from[1] + direction[1]! * door.at,
        );
        for (const piece of apartment.walls.children) {
          expect(boundsOf(piece).containsPoint(centre)).toBe(false);
        }
      }
    }
  });

  it("builds each wall to its configured height, along its whole length apart from doors", () => {
    const totalLength = walls.reduce((sum, wall) => {
      const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
      const doors = (wall.doors ?? []).reduce((gaps, door) => gaps + door.width, 0);
      return sum + length - doors;
    }, 0);
    let built = 0;
    for (const piece of apartment.walls.children) {
      const size = boundsOf(piece).getSize(new Vector3());
      built += Math.max(size.x, size.z);
      expect(walls.map((wall) => wall.height)).toContainEqual(expect.closeTo(size.y, 5));
    }
    expect(built).toBeCloseTo(totalLength);
  });
});
