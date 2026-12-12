// The spots against the built apartment: each seat really is on its
// furniture, at the right height, and he faces the thing he uses.

import { Box3, Mesh, Raycaster, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees, type FloorPoint, type SpotName } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { createReactions } from "../scene/reactions";
import { distanceToLeg } from "./mando-moves";
import { createNavGrid } from "./nav-grid";
import { createRoomProps } from "./props";

const apartment = createApartment(VISUALS);
// Everything that comes and goes starts off: his blanket shows only while he sleeps under it.
createReactions(apartment, VISUALS);
apartment.group.updateMatrixWorld(true);
const grid = createNavGrid(apartment, VISUALS);
const { spots } = VISUALS.characters;
const floor = VISUALS.apartment.floorThickness;
const furniture = Object.values(apartment.furniture);

/** Whether something shows: it and all it belongs to. */
const shown = (object: Object3D | null): boolean => object === null || (object.visible && shown(object.parent));

/** Height of the top surface of the furniture at a point, above the room's floor (0 if bare floor), looking down from `above`. */
function surfaceAt([x, z]: FloorPoint, above = 10): number {
  const ray = new Raycaster(new Vector3(x, above, z), new Vector3(0, -1, 0));
  // Not what's hidden (a ray hits that too).
  const hit = ray.intersectObjects(furniture, true).find((each) => shown(each.object));
  return hit ? hit.point.y - floor : 0;
}

/** The highest surface under his bottom: the spot and points 15 cm around it (a seam between cushions dips). */
function seatUnder([x, z]: FloorPoint): number {
  const reach = 0.15;
  const points: FloorPoint[] = [[x, z], [x + reach, z], [x - reach, z], [x, z + reach], [x, z - reach]];
  return Math.max(...points.map(surfaceAt));
}

/** A point `distance` metres ahead of a spot (negative: behind), the way he faces. */
function ahead(name: SpotName, distance: number): FloorPoint {
  const spot = spots[name];
  const angle = degrees(spot.facing);
  return [spot.at[0] + Math.sin(angle) * distance, spot.at[1] + Math.cos(angle) * distance];
}

describe("spots on their furniture", () => {
  it("puts every sit and lie spot on furniture at its seat height, entered from clear floor", () => {
    for (const [name, spot] of Object.entries(spots)) {
      if (spot.pose === "stand") continue;
      expect(grid.isFree(spot.at), `${name} is on furniture`).toBe(false);
      expect(grid.isFree(spot.from!), `${name} is entered from clear floor`).toBe(true);
      // Within a few centimetres: a blanket or cushion can sit a little above the seat.
      expect(Math.abs(seatUnder(spot.at) - spot.seat!), `${name} seat height`).toBeLessThan(0.08);
    }
  });

  it("stands him on the shower tray, at its height", () => {
    // Looking down from below the shower head, which hangs over him.
    expect(Math.abs(surfaceAt(spots.shower.at, 1) - (spots.shower.seat ?? 0))).toBeLessThan(0.02);
  });

  it("faces him towards what he uses: the stove, the sink, the desk camera, the kitchen table", () => {
    for (const name of ["stove", "sink", "deskStool", "kitchenStool"] as const) {
      expect(grid.isFree(ahead(name, 0.5)), `${name}: furniture in front`).toBe(false);
    }
  });

  it("sits him on the couch with its back behind him and the floor in front", () => {
    // At the front of the seat, so his short legs hang over its edge.
    expect(surfaceAt(ahead("couch", -0.7))).toBeGreaterThan(spots.couch.seat! + 0.2);
    expect(grid.isFree(ahead("couch", 0.5))).toBe(true);
  });

  it("keeps Mando and Kimi out of the fridge door's way as it swings", () => {
    const rooms = createApartment(VISUALS);
    const door = rooms.pieces["fridge.door"]!;
    const spec = VISUALS.apartment.furniture.find((each) => each.name === "fridge")!.pieces!.find((each) => each.name === "door")!;
    const reach = VISUALS.characters.walking.bodyRadius;
    const stands = [spots.fridge.at, VISUALS.characters.kimiSpots.fridge.at];
    for (let share = 0; share <= 1.001; share += 0.1) {
      door.rotation.y = degrees(spec.openAngle!) * share;
      rooms.group.updateMatrixWorld(true);
      // The door's leaf as a line on the floor, from its hinge to its far edge.
      const hinge = door.localToWorld(new Vector3(0, 0, 0.05));
      const edge = door.localToWorld(new Vector3(0.85, 0, 0.05));
      for (const point of stands) {
        expect(distanceToLeg(point, [hinge.x, hinge.z], [edge.x, edge.z]), `door ${share.toFixed(1)} open`).toBeGreaterThan(reach);
      }
    }
  });

  it("never puts the front door between him and the audience's camera, open or shut", () => {
    const { openAngle, openDistance } = VISUALS.characters.frontDoor;
    const door = createApartment(VISUALS).furniture.frontDoor!;
    const camera = new Vector3(...VISUALS.camera.position);
    for (const [name, spot] of Object.entries(spots)) {
      const near = Math.hypot(spot.at[0] - door.position.x, spot.at[1] - door.position.z) < openDistance;
      door.rotation.y = degrees(near ? openAngle : 0);
      door.updateMatrixWorld(true);
      // His middle and his head.
      for (const height of [0.8, 1.3]) {
        const from = new Vector3(spot.at[0], floor + height, spot.at[1]);
        const ray = new Raycaster(from, camera.clone().sub(from).normalize());
        expect(ray.intersectObject(door, true), `${name} at ${height} m`).toEqual([]);
      }
    }
  });
});

describe("where the phone and controller lie", () => {
  it("rests each on top of something, clear of everything else on it", () => {
    const room = createRoomProps(VISUALS);
    room.group.updateMatrixWorld(true);
    for (const thing of room.group.children) {
      const box = new Box3().setFromObject(thing);
      const middle = box.getCenter(new Vector3());
      const under = floor + surfaceAt([middle.x, middle.z]);
      expect(Math.abs(box.min.y - under), `${thing.name} on its surface`).toBeLessThan(0.02);
      // A hair smaller, so resting on something doesn't count as cutting into it.
      const inside = box.clone().expandByScalar(-0.005);
      for (const piece of furniture) {
        piece.traverse((part) => {
          if (!(part instanceof Mesh)) return;
          const partBox = new Box3().setFromObject(part);
          // What it lies on may curve up beside it; anything standing higher must be clear of it.
          if (partBox.max.y > middle.y + 0.03) expect(inside.intersectsBox(partBox), `${thing.name} and ${piece.name}`).toBe(false);
        });
      }
    }
  });
});
