import { beforeAll, describe, expect, it } from "vitest";
import { VISUALS, type FloorPoint } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { createNavGrid, type NavGrid } from "./nav-grid";

const { spots, walking } = VISUALS.characters;
let grid: NavGrid;

beforeAll(() => {
  grid = createNavGrid(createApartment(VISUALS), VISUALS);
});

/** Every point along a leg, a centimetre apart, is walkable. */
function legIsClear(a: FloorPoint, b: FloorPoint): boolean {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.01);
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    if (!grid.isFree([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false;
  }
  return true;
}

/** Where he stands to enter each spot, plus outside the front door. */
const entries: [string, FloorPoint][] = [
  ...Object.entries(spots).map(([name, spot]): [string, FloorPoint] => [name, spot.from ?? spot.at]),
  ["outside", walking.outside],
];

describe("the walking grid", () => {
  it("blocks furniture and walls, but not the rug or doorways", () => {
    expect(grid.isFree([-0.3, 1.8])).toBe(false); // couch
    expect(grid.isFree([-4.2, -2.8])).toBe(false); // bed
    expect(grid.isFree([-1, -2])).toBe(false); // the low wall
    expect(grid.isFree([-1, -0.25])).toBe(true); // its doorway
    expect(grid.isFree([-2.2, 1])).toBe(true); // bathroom doorway
    expect(grid.isFree([5.5, 2.6])).toBe(true); // front doorway (the door swings open)
    expect(grid.isFree([5.5, 0])).toBe(false); // the rim beside it
    expect(grid.isFree([4.9, 2.05])).toBe(false); // where the front door stands open
    expect(grid.isFree([4.2, -2.6])).toBe(false); // and the fridge's
    expect(grid.isFree([2.3, 0.5])).toBe(true); // on the rug
  });

  it("has every spot's way in clear, and outside", () => {
    for (const [name, point] of entries) expect(grid.isFree(point), name).toBe(true);
  });

  it("finds a clear route between every pair of spots, starting and ending where asked", () => {
    for (const [fromName, from] of entries) {
      for (const [toName, to] of entries) {
        const route = grid.route(from, to);
        const where = `${fromName} → ${toName}`;
        expect(route[0], where).toEqual(from);
        expect(route.at(-1), where).toEqual(to);
        for (let i = 1; i < route.length; i++) {
          expect(legIsClear(route[i - 1]!, route[i]!), `${where}, leg ${i}`).toBe(true);
        }
      }
    }
  });

  it("smooths routes to a few straight legs", () => {
    const route = grid.route(spots.livingIdle.at, spots.bathroomIdle.at);
    expect(route.length).toBeLessThanOrEqual(6);
  });

  it("goes through the middle of the doorways, and keeps his arms clear of what he passes where there's room", () => {
    /** Where the route crosses a line across the floor (`axis` at `value`), along the other axis. */
    const crossing = (route: readonly FloorPoint[], axis: 0 | 1, value: number): number => {
      const leg = route.findIndex((point, index) => index > 0 && (route[index - 1]![axis] - value) * (point[axis] - value) <= 0);
      const [a, b] = [route[leg - 1]!, route[leg]!];
      return a[1 - axis]! + (b[1 - axis]! - a[1 - axis]!) * ((value - a[axis]) / (b[axis] - a[axis]));
    };
    // The bathroom's door, in the wall along z = 1, and the bedroom's, in the one along x = -1 (see WALLS in the config).
    expect(Math.abs(crossing(grid.route(spots.bathroomIdle.at, spots.bedroomIdle.at), 1, 1) - -2.2)).toBeLessThan(0.15);
    expect(Math.abs(crossing(grid.route(spots.livingIdle.at, spots.bedroomIdle.at), 0, -1) - -0.25)).toBeLessThan(0.15);
    // Along the back of the kitchen island: he steps back from it first, and squeezes past the stool after.
    const route = grid.route(spots.stove.from!, spots.kitchenIdle.at);
    for (let x = 0.8; x < 2; x += 0.1) expect(grid.tightness([x, crossing(route, 0, x)]), `at x ${x.toFixed(1)}`).toBeLessThan(0.5);
  });

  it("steps out of furniture first when starting inside it", () => {
    const route = grid.route(spots.couch.at, spots.livingIdle.at);
    expect(route[0]).toEqual(spots.couch.at);
    expect(grid.isFree(route[1]!)).toBe(true);
    for (let i = 2; i < route.length; i++) expect(legIsClear(route[i - 1]!, route[i]!)).toBe(true);
  });
});
