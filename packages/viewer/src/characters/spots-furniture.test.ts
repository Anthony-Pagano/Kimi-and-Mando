// The spots against the built apartment: each seat really is on its
// furniture, at the right height, and he faces the thing he uses.

import { Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees, type FloorPoint, type SpotName } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { createNavGrid } from "./nav-grid";

const apartment = createApartment(VISUALS);
apartment.group.updateMatrixWorld(true);
const grid = createNavGrid(apartment, VISUALS);
const { spots } = VISUALS.characters;
const floor = VISUALS.apartment.floorThickness;
const furniture = Object.values(apartment.furniture);

/** Height of the top surface of the furniture at a point, above the room's floor (0 if bare floor), looking down from `above`. */
function surfaceAt([x, z]: FloorPoint, above = 10): number {
  const ray = new Raycaster(new Vector3(x, above, z), new Vector3(0, -1, 0));
  const hit = ray.intersectObjects(furniture, true)[0];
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
    expect(surfaceAt(ahead("couch", -0.35))).toBeGreaterThan(spots.couch.seat! + 0.2);
    expect(grid.isFree(ahead("couch", 0.75))).toBe(true);
  });
});
