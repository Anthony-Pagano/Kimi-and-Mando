import { describe, expect, it } from "vitest";
import { seededDice, seededRandom } from "./seeded-random";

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

describe("seededDice", () => {
  it("rolls the same numbers as seededRandom", () => {
    expect(take(seededDice(42).random, 5)).toEqual(take(seededRandom(42), 5));
  });

  it("dice made again from a saved state carry on the same sequence", () => {
    const unbroken = take(seededDice(9).random, 8);
    const first = seededDice(9);
    const before = take(first.random, 3);
    const saved = JSON.parse(JSON.stringify(first.state())) as number;
    expect([...before, ...take(seededDice(saved).random, 5)]).toEqual(unbroken);
  });
});
