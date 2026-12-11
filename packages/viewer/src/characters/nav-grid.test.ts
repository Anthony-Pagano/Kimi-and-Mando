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

  it("steps out of furniture first when starting inside it", () => {
    const route = grid.route(spots.couch.at, spots.livingIdle.at);
    expect(route[0]).toEqual(spots.couch.at);
    expect(grid.isFree(route[1]!)).toBe(true);
    for (let i = 2; i < route.length; i++) expect(legIsClear(route[i - 1]!, route[i]!)).toBe(true);
  });
});
