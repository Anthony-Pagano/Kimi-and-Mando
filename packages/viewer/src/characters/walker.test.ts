import { describe, expect, it } from "vitest";
import { VISUALS, type FloorPoint } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { createNavGrid } from "./nav-grid";
import { facingOf, Walker } from "./walker";

const { walking, spots } = VISUALS.characters;
const FRAME = 1 / 60;
const free = (): boolean => true;

const newWalker = (at: FloorPoint = [0, 0], facing = 0): Walker => new Walker(at, facing, walking);
const turnBetween = (from: number, to: number): number => Math.abs(((((to - from) % 360) + 540) % 360) - 180);

/** Walks until he has arrived (or `seconds` have passed), a frame at a time. */
function walk(walker: Walker, each: (before: { position: FloorPoint; facing: number; speed: number }) => void = () => {}, seconds = 60): number {
  let time = 0;
  while (!walker.arrived && time < seconds) {
    const before = { position: walker.position, facing: walker.facing, speed: walker.speed };
    walker.update(FRAME);
    time += FRAME;
    each(before);
  }
  return time;
}

describe("Walker", () => {
  it("speeds up to walking speed, keeps it, and slows down to a stop at the end", () => {
    const walker = newWalker();
    walker.setRoute([[0, 0], [0, 3]], 0, free);
    const speeds: number[] = [];
    const time = walk(walker, () => speeds.push(walker.speed));
    expect(Math.max(...speeds)).toBeCloseTo(walking.speed);
    speeds.forEach((speed, index) => {
      const change = speed - (speeds[index - 1] ?? 0);
      expect(change).toBeLessThanOrEqual(walking.acceleration * FRAME + 1e-9);
      // The very last bit may end in one small step.
      expect(change).toBeGreaterThan(-0.12);
    });
    expect(walker.speed).toBe(0);
    // 3 m at full speed, and half the time it takes to get there lost at each end.
    expect(time).toBeCloseTo(3 / walking.speed + walking.speed / walking.acceleration, 1);
  });

  it("goes faster on a route that says so, and slows down gently on the next that doesn't", () => {
    const walker = newWalker();
    walker.setRoute([[0, 0], [0, 6]], 0, free, walking.hurrySpeed);
    walk(walker, () => {}, 1.5);
    expect(walker.speed).toBeCloseTo(walking.hurrySpeed);
    walker.setRoute([walker.position, [0, 6]], 0, free);
    walk(walker, (before) => expect(before.speed - walker.speed).toBeLessThanOrEqual(walking.acceleration * FRAME + 1e-9), 0.5);
    expect(walker.speed).toBeCloseTo(walking.speed);
  });

  it("stops exactly at the end and says it has arrived", () => {
    const walker = newWalker();
    walker.setRoute([[0, 0], [1, 0], [1, 2]], 0, free);
    walk(walker);
    expect(walker.position).toEqual([1, 2]);
    expect(walker.arrived).toBe(true);
  });

  it("goes just as far however long the frames are", () => {
    const [smooth, slow] = [newWalker(), newWalker()];
    for (const walker of [smooth, slow]) walker.setRoute([[0, 0], [1.5, 0], [1.5, 3]], 0, free);
    for (let frame = 0; frame < 120; frame++) smooth.update(1 / 60);
    for (let frame = 0; frame < 4; frame++) slow.update(0.5);
    expect(slow.position[0]).toBeCloseTo(smooth.position[0]);
    expect(slow.position[1]).toBeCloseTo(smooth.position[1]);
  });

  it("turns on the spot before setting off another way", () => {
    const walker = newWalker();
    walker.setRoute([[0, 0], [3, 0]], 0, free); // +x is 90°
    const turning = (90 - walking.turnFirst) / walking.turnSpeed;
    walker.update(turning - 0.02);
    expect(walker.position).toEqual([0, 0]);
    expect(walker.speed).toBe(0);
    walker.update(0.3);
    expect(walker.position[0]).toBeGreaterThan(0);
    expect(walker.facing).toBeCloseTo(90);
  });

  it("turns the short way round", () => {
    const walker = newWalker([0, 0], 170);
    walker.setRoute([[0, 0], [-0.1, -5]], 0, free); // about −179°: 11° away the short way
    walker.update(0.03);
    expect(Math.abs(walker.facing)).toBeGreaterThan(170);
  });

  it("rounds a corner without stopping where there's room, and stops to turn where there isn't", () => {
    const slowest = (isFree: (point: FloorPoint) => boolean): { slowest: number; nearest: number } => {
      const walker = newWalker([0, 0], 90);
      walker.setRoute([[0, 0], [2, 0], [2, 2]], 0, isFree);
      let [least, nearest] = [Infinity, Infinity];
      walk(walker, () => {
        // Round the corner: past the start, before the end.
        if (walker.position[0] > 1 && walker.position[1] < 1) least = Math.min(least, walker.speed);
        nearest = Math.min(nearest, Math.hypot(walker.position[0] - 2, walker.position[1]));
      });
      return { slowest: least, nearest };
    };
    const round = slowest(free);
    expect(round.slowest).toBeGreaterThan(walking.speed / 2);
    expect(round.nearest).toBeGreaterThan(0.05);
    const sharp = slowest(([x, z]) => z === 0 || x === 2);
    expect(sharp.slowest).toBe(0);
    expect(sharp.nearest).toBeLessThan(0.001);
  });

  it("takes corners nearly on top of each other as one, so he doesn't twitch", () => {
    const walker = newWalker([0, 0], 90);
    walker.setRoute([[0, 0], [2, 0], [2, 0.03], [4, 0.03]], 90, free);
    walk(walker, () => expect(turnBetween(walker.facing, 90)).toBeLessThan(10));
    expect(walker.position).toEqual([4, 0.03]);
  });

  it("takes a new route from wherever he is", () => {
    const walker = newWalker([0, 0], 90);
    walker.setRoute([[0, 0], [4, 0]], 0, free);
    walker.update(1);
    const [x] = walker.position;
    walker.setRoute([walker.position, [x, 3]], 0, free);
    walk(walker);
    expect(walker.position).toEqual([x, 3]);
  });

  it("stands still when he's already there", () => {
    const walker = newWalker([1, 1], 20);
    walker.setRoute([[1, 1]], 20, free);
    expect(walker.arrived).toBe(true);
    expect(walker.done).toBe(true);
  });

  it("can be put straight down somewhere", () => {
    const walker = newWalker();
    walker.placeAt([2, 2], 45);
    expect(walker.position).toEqual([2, 2]);
    expect(walker.facing).toBe(45);
    expect(walker.arrived).toBe(true);
  });

  it("is done once it has also turned to its final facing", () => {
    const walker = newWalker();
    walker.setRoute([[0, 0], [0, 1]], 180, free);
    walk(walker);
    expect(walker.done).toBe(false);
    walker.update(180 / walking.turnSpeed + FRAME);
    expect(walker.facing).toBeCloseTo(-180);
    expect(walker.done).toBe(true);
  });
});

describe("his walks between all his spots", () => {
  it("get there, starting and ending at rest, never sideways, never through anything", () => {
    const grid = createNavGrid(createApartment(VISUALS), VISUALS);
    const places = [...Object.values(spots).map((spot) => ({ way: spot.from ?? spot.at, facing: spot.facing })), { way: walking.outside, facing: 0 }];
    const wrong: string[] = [];
    for (const from of places) {
      for (const to of places) {
        const route = grid.route(from.way, to.way);
        if (route.length < 2) continue;
        const walker = newWalker(from.way, from.facing);
        walker.setRoute(route, to.facing, grid.isFree);
        const trip = `${from.way} to ${to.way}`;
        walk(walker, (before) => {
          const step = Math.hypot(walker.position[0] - before.position[0], walker.position[1] - before.position[1]);
          // A step of a tenth of a millimetre has no direction to speak of.
          if (step > 1e-4 && turnBetween(facingOf(before.position, walker.position), before.facing) > walking.turnFirst + 1) wrong.push(`${trip}: sideways`);
          if (!grid.isFree(walker.position)) wrong.push(`${trip}: through ${walker.position}`);
        });
        if (!walker.arrived || walker.speed !== 0) wrong.push(`${trip}: never arrived`);
      }
    }
    expect([...new Set(wrong)]).toEqual([]);
  });
});
