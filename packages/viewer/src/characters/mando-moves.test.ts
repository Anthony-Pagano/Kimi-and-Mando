// Mando getting from spot to spot: the hops on and off his seats, and what
// happens when his plans change on the way.

import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { degrees, VISUALS, type Spot, type SpotName } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { createReactions } from "../scene/reactions";
import { liftFor } from "./mando-clips";
import { createMandoMoves, type Doing, type MandoMoves } from "./mando-moves";
import { createNavGrid } from "./nav-grid";

const { spots, hop, walking, fridge } = VISUALS.characters;
const names = Object.keys(spots) as SpotName[];
const seats = names.filter((name) => spots[name].pose !== "stand");
const apartment = createApartment(VISUALS);
// What comes and goes starts off.
createReactions(apartment, VISUALS);
apartment.group.updateMatrixWorld(true);
const grid = createNavGrid(apartment, VISUALS);
const FRAME = 1 / 60;

const newMoves = (at: SpotName): MandoMoves => {
  const moves = createMandoMoves(grid, [6, 3], VISUALS);
  moves.placeAt(at);
  return moves;
};
/** Moves him until he's there (or `until` says so), calling `each` after every frame. Returns the seconds it took. */
function go(moves: MandoMoves, each: () => void = () => {}, until: () => boolean = () => moves.doing === "there"): number {
  let time = 0;
  while (!until()) {
    moves.update(FRAME);
    time += FRAME;
    each();
    if (time > 60) throw new Error(`still ${moves.doing} on his way to ${moves.target}`);
  }
  return time;
}
/** How high he sits, lies or stands at a spot. */
const heightAt = (spot: Spot): number => liftFor(spot.pose, spot.seat ?? 0, VISUALS);

describe("getting on and off his seats", () => {
  it("ends in his place on every one, in its pose, facing its way", () => {
    for (const name of seats) {
      const moves = newMoves("livingIdle");
      moves.goTo(name, null);
      go(moves);
      const spot = spots[name];
      expect(moves.position, name).toEqual(spot.at);
      expect(Math.cos(degrees(moves.facing - spot.facing)), name).toBeCloseTo(1);
      expect(moves.height, name).toBeCloseTo(heightAt(spot));
      expect(moves.pose, name).toBe(spot.pose);
    }
  });

  it("hops on with his back to the seat, and off again before he turns", () => {
    for (const name of seats) {
      const { at, from } = spots[name];
      const moves = newMoves("livingIdle");
      moves.goTo(name, null);
      go(moves, undefined, () => moves.doing === "gettingOn");
      // Facing away from the seat, give or take.
      const away = Math.atan2(from![0] - at[0], from![1] - at[1]);
      expect(Math.cos(degrees(moves.facing) - away), name).toBeGreaterThan(Math.cos(degrees(hop.mostTurned)));
      go(moves);
      moves.goTo("livingIdle", null);
      const landed = { facing: NaN };
      go(moves, () => {
        if (moves.doing === "gettingOff") landed.facing = moves.facing;
      });
      expect(Math.cos(degrees(landed.facing) - away), name).toBeGreaterThan(Math.cos(degrees(hop.mostTurned)));
    }
  });

  it("crouches first, then rises over the straight way up", () => {
    const moves = newMoves("livingIdle");
    moves.goTo("couch", null);
    go(moves, undefined, () => moves.doing === "gettingOn");
    const start = moves.position;
    const [down, top] = [{ depth: 0 }, { height: 0 }];
    go(moves, () => {
      if (moves.height < 0) expect(Math.hypot(moves.position[0] - start[0], moves.position[1] - start[1])).toBeLessThan(0.001);
      down.depth = Math.max(down.depth, -moves.height);
      top.height = Math.max(top.height, moves.height);
    });
    expect(down.depth).toBeCloseTo(hop.crouch, 2);
    expect(top.height).toBeGreaterThan(heightAt(spots.couch) + 0.02);
  });

  it("never moves in jumps, whatever way he goes", () => {
    for (const name of seats) {
      const moves = newMoves(name);
      let before = { x: moves.position[0], z: moves.position[1], up: moves.height };
      const check = (): void => {
        const now = { x: moves.position[0], z: moves.position[1], up: moves.height };
        expect(Math.hypot(now.x - before.x, now.z - before.z, now.up - before.up) / FRAME, name).toBeLessThan(3);
        before = now;
      };
      moves.goTo("livingIdle", null);
      go(moves, check);
      moves.goTo(name, null);
      go(moves, check);
    }
  });

  it("is never inside the couch or the bed at floor height, nor within 40 cm of a heap of mess, from any spot to any other", () => {
    const heaps = VISUALS.apartment.furniture.filter(({ name }) => name.startsWith("mess"));
    expect(heaps).toHaveLength(8);
    const solid = (["couch", "bed"] as const).map((name) => [name, new Box3().setFromObject(apartment.furniture[name]!)] as const);
    for (const from of names) {
      for (const to of names) {
        if (from === to) continue;
        const moves = newMoves(from);
        moves.goTo(to, null);
        go(moves, () => {
          const [x, z] = moves.position;
          for (const [name, { min, max }] of solid) {
            const inside = x > min.x && x < max.x && z > min.z && z < max.z;
            if (inside) expect(moves.height, `in the ${name}, from ${from} to ${to}`).toBeGreaterThan(0.1);
          }
          for (const { name, at } of heaps) {
            const gap = Math.hypot(x - at[0], z - at[1]);
            if (gap < 0.4) expect(gap, `${name}, from ${from} to ${to}`).toBeGreaterThanOrEqual(0.4);
          }
        });
      }
    }
  }, 300_000);
});

describe("a change of plan", () => {
  it("waits for the end of a hop, or of lying back, and goes from there", () => {
    for (const name of seats) {
      // At several moments of getting on, and of getting off again.
      for (const after of [0, 0.1, 0.3, 0.5, 0.8, 1.1]) {
        const moves = newMoves("livingIdle");
        moves.goTo(name, null);
        go(moves, undefined, () => moves.doing === "gettingOn");
        go(moves, undefined, (() => {
          let left = after;
          return () => (left -= FRAME) < 0 || moves.doing === "there";
        })());
        const off = moves.doing !== "there";
        const before: Doing = moves.doing;
        moves.goTo("stove", null);
        // Still at what he was doing.
        if (off) expect(moves.doing, name).toBe(before);
        let hopped = false;
        go(moves, () => {
          hopped ||= moves.doing === "gettingOff";
          if (moves.doing === "walking") expect(moves.height, name).toBeLessThan(0.001);
        });
        expect(hopped, name).toBe(true);
        expect(moves.position).toEqual(spots.stove.at);
      }
    }
  });

  it("carries on walking smoothly: he slows down before he turns round", () => {
    const moves = newMoves("bedroomIdle");
    moves.goTo("stove", null);
    go(moves, undefined, () => moves.speed === walking.speed);
    let [before, most] = [moves.speed, 0];
    moves.goTo("bathroomIdle", null);
    go(moves, () => {
      most = Math.max(most, Math.abs(moves.speed - before));
      before = moves.speed;
    });
    // The very last bit of slowing down may take one small step.
    expect(most).toBeLessThan(0.15);
    expect(moves.position).toEqual(spots.bathroomIdle.at);
  });
});

describe("his stop on the way", () => {
  it("is made once, for as long as the config says, and told apart from before and after", () => {
    const moves = newMoves("livingIdle");
    moves.goTo("kitchenStool", "fridge");
    expect([moves.stopAhead, moves.madeStop]).toEqual([true, false]);
    let waited = 0;
    go(moves, () => {
      if (moves.doing === "waiting") waited += FRAME;
      if (moves.stopAhead) expect(moves.madeStop).toBe(false);
    });
    expect(waited).toBeCloseTo(fridge.lingerSeconds, 1);
    expect([moves.stopAhead, moves.madeStop]).toEqual([false, true]);
    moves.goTo("livingIdle", null);
    expect(moves.madeStop).toBe(false);
  });
});

describe("hurrying", () => {
  /** How fast he went at most, and how long he took, from one end of the home to the other. */
  function across(seconds?: number): { readonly fastest: number; readonly time: number } {
    const moves = newMoves("cleanKitchen");
    moves.goTo("bathroomIdle", null, seconds);
    let fastest = 0;
    const time = go(moves, () => (fastest = Math.max(fastest, moves.speed)));
    return { fastest, time };
  }

  it("takes it easy with time enough, or when nobody says how long he has", () => {
    expect(across().fastest).toBeCloseTo(walking.speed);
    expect(across(60).fastest).toBeCloseTo(walking.speed);
  });

  it("goes as fast as it takes, and never faster than his hurry", () => {
    const { time } = across();
    const some = across(time * 0.8).fastest;
    expect(some).toBeGreaterThan(walking.speed * 1.05);
    expect(some).toBeLessThan(walking.hurrySpeed);
    const hurried = across(1);
    expect(hurried.fastest).toBeCloseTo(walking.hurrySpeed);
    expect(hurried.time).toBeLessThan(time * 0.8);
  });

  it("counts the rest of the way, and the wait, after a stop", () => {
    const moves = newMoves("bathroomIdle");
    const { time } = across();
    // Enough for the walk to the fridge alone, but not for the way back too.
    moves.goTo("bathroomIdle", "fridge", time * 1.2);
    let fastest = 0;
    go(moves, () => (fastest = Math.max(fastest, moves.speed)), () => moves.doing === "waiting");
    expect(fastest).toBeGreaterThan(walking.speed * 1.2);
  });

  it("makes up for the seconds he stands at a stop", () => {
    const way = grid.route(spots.bathroomIdle.at, spots.fridge.at);
    const metres = 2 * way.reduce((sum, [x, z], i) => sum + (i > 0 ? Math.hypot(x - way[i - 1]![0], z - way[i - 1]![1]) : 0), 0);
    /** The fastest he goes to the fridge and back with this many seconds more than an easy walk takes. */
    const fastestWith = (more: number): number => {
      const moves = newMoves("bathroomIdle");
      moves.goTo("bathroomIdle", "fridge", metres / walking.speed + more);
      let fastest = 0;
      go(moves, () => (fastest = Math.max(fastest, moves.speed)), () => moves.doing === "waiting");
      return fastest;
    };
    expect(fastestWith(fridge.lingerSeconds + 0.2)).toBeCloseTo(walking.speed, 3);
    // Time for the walk, but not for the wait as well.
    expect(fastestWith(0.2)).toBeGreaterThan(walking.speed * 1.03);
  });
});

describe("how long he still needs", () => {
  /** What he says he needs as he sets off from a spot, and how long he takes, to leave the home or to get somewhere in it. */
  function trip(from: SpotName, to: Parameters<MandoMoves["goTo"]>[0], via: SpotName | null, seconds?: number): { readonly says: number; readonly takes: number } {
    const moves = newMoves(from);
    moves.goTo(to, via, seconds);
    const says = moves.secondsLeft;
    return { says, takes: go(moves) };
  }

  it("is about right, also off a seat, with a stop on the way, and in a hurry", () => {
    for (const [from, via, seconds] of [["livingIdle", null], ["couch", null], ["livingIdle", "workClothes"], ["bathroomIdle", null, 1]] as const) {
      const { says, takes } = trip(from, "away", via, seconds);
      expect(Math.abs(says - takes), `from ${from}${via ? ` by ${via}` : ""}: ${says.toFixed(1)} s for ${takes.toFixed(1)}`).toBeLessThan(1.2);
    }
  });

  it("counts the hop off his seat, and the wait at his stop", () => {
    /** What the way itself takes, with no hop and no wait. */
    const walk = (points: readonly (readonly [number, number])[]): number => points.reduce((sum, [x, z], i) => sum + (i > 0 ? Math.hypot(x - points[i - 1]![0], z - points[i - 1]![1]) : 0), 0) / walking.speed;
    expect(trip("couch", "away", null).says).toBeCloseTo(hop.seconds + walk(grid.route(spots.couch.at, walking.outside)), 3);
    const by = spots.workClothes.at;
    expect(trip("livingIdle", "away", "workClothes").says).toBeCloseTo(walk(grid.route(spots.livingIdle.at, by)) + fridge.lingerSeconds + walk(grid.route(by, walking.outside)), 3);
  });

  it("counts down as he goes, to nothing once he's out, and starts again with a new plan", () => {
    const moves = newMoves("bathroomIdle");
    moves.goTo("away", null);
    const first = moves.secondsLeft;
    let waited = 0;
    go(moves, () => {
      waited += FRAME;
      if (moves.doing !== "there") expect(moves.secondsLeft).toBeCloseTo(Math.max(0, first - waited), 3);
    }, () => waited > 2);
    // Back to where he started, only a few steps away.
    moves.goTo("bathroomIdle", null);
    expect(moves.secondsLeft).toBeLessThan(3);
    go(moves);
    moves.goTo("away", null);
    expect(moves.secondsLeft).toBeCloseTo(first, 1);
    go(moves);
    expect(moves.secondsLeft).toBe(0);
  });
});

describe("coming and going", () => {
  it("is out of sight only once he's outside, and comes back in from there", () => {
    const moves = newMoves("livingIdle");
    moves.goTo("away", null);
    go(moves, () => expect(moves.visible).toBe(moves.doing !== "there"));
    expect(moves.position).toEqual(walking.outside);
    moves.goTo("livingIdle", null);
    expect(moves.visible).toBe(true);
    expect(moves.position).toEqual(walking.outside);
    go(moves);
    expect(moves.position).toEqual(spots.livingIdle.at);
  });
});
