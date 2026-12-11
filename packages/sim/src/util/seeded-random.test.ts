import { describe, expect, it } from "vitest";
import { seededRandom } from "./seeded-random";

const take = (random: () => number, n: number) => Array.from({ length: n }, () => random());

describe("seededRandom", () => {
  it("the same seed gives the same numbers", () => {
    expect(take(seededRandom(42), 5)).toEqual(take(seededRandom(42), 5));
  });

  it("different seeds give different numbers", () => {
    expect(take(seededRandom(1), 5)).not.toEqual(take(seededRandom(2), 5));
  });

  it("every number is in [0, 1)", () => {
    for (const n of take(seededRandom(7), 10_000)) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });
});
