import type { Room } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "./visuals";

// The floor plan is hand-written numbers, so these checks catch a typo that
// would make rooms overlap, leave holes, or put a door outside its wall.
const { rooms, walls } = VISUALS.apartment;
const names = Object.keys(rooms) as Room[];

const area = (room: Room): number => {
  const { x, z } = rooms[room];
  return (x[1] - x[0]) * (z[1] - z[0]);
};

describe("the floor plan", () => {
  it("has the four rooms from the design", () => {
    expect(names.sort()).toEqual(["bathroom", "bedroom", "kitchen", "livingArea"]);
  });

  it("never lets two rooms overlap", () => {
    for (const a of names) {
      for (const b of names) {
        if (a >= b) continue;
        const ra = rooms[a];
        const rb = rooms[b];
        const overlapX = Math.min(ra.x[1], rb.x[1]) - Math.max(ra.x[0], rb.x[0]);
        const overlapZ = Math.min(ra.z[1], rb.z[1]) - Math.max(ra.z[0], rb.z[0]);
        expect(overlapX > 0 && overlapZ > 0, `${a} and ${b} overlap`).toBe(false);
      }
    }
  });

  it("fills the whole apartment with rooms, leaving no holes", () => {
    const minX = Math.min(...names.map((room) => rooms[room].x[0]));
    const maxX = Math.max(...names.map((room) => rooms[room].x[1]));
    const minZ = Math.min(...names.map((room) => rooms[room].z[0]));
    const maxZ = Math.max(...names.map((room) => rooms[room].z[1]));
    // No overlaps (above), so the areas add up exactly when there are no holes.
    const total = names.reduce((sum, room) => sum + area(room), 0);
    expect(total).toBeCloseTo((maxX - minX) * (maxZ - minZ));
  });

  it("keeps every doorway inside its wall", () => {
    for (const wall of walls) {
      const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
      for (const door of wall.doors ?? []) {
        expect(door.at - door.width / 2).toBeGreaterThan(0);
        expect(door.at + door.width / 2).toBeLessThan(length);
      }
    }
  });

  it("never lets two doorways on one wall overlap", () => {
    for (const wall of walls) {
      const doors = [...(wall.doors ?? [])].sort((a, b) => a.at - b.at);
      for (let i = 1; i < doors.length; i++) {
        expect(doors[i]!.at - doors[i]!.width / 2).toBeGreaterThan(doors[i - 1]!.at + doors[i - 1]!.width / 2);
      }
    }
  });

  it("rests furniture only on furniture that exists, in the same room", () => {
    const { furniture } = VISUALS.apartment;
    for (const piece of furniture) {
      if (!piece.restsOn) continue;
      const support = furniture.find((other) => other.name === piece.restsOn);
      expect(support?.room, `${piece.name} rests on ${piece.restsOn}`).toBe(piece.room);
    }
  });

  it("only draws straight walls along x or z", () => {
    for (const wall of walls) {
      const alongX = wall.from[1] === wall.to[1];
      const alongZ = wall.from[0] === wall.to[0];
      expect(alongX || alongZ).toBe(true);
    }
  });
});
