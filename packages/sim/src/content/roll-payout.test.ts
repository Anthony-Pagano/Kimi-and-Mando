import { CONTENT_OUTCOMES } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { seq } from "../test-helpers/seq";
import { randomInt, rollPayout } from "./roll-payout";

describe("rollPayout", () => {
  const outcome = (roll: number, withKimisIdea = false) => rollPayout(seq(roll, 0), withKimisIdea).outcome;

  it("picks the result from the first number, worst first", () => {
    expect([0, 0.7499, 0.7501, 0.9199, 0.9201, 0.9699, 0.9701, 0.9949, 0.9951, 0.9999].map((roll) => outcome(roll))).toEqual([
      ...["dead", "dead", "eh", "eh", "decent", "decent", "big", "big", "viral", "viral"],
    ]);
  });

  it("Kimi's idea makes a big one likelier, and a dead one less likely", () => {
    expect([0.7199, 0.7201, 0.8901, 0.9399, 0.9401, 0.9949, 0.9951].map((roll) => outcome(roll, true))).toEqual(["dead", "eh", "decent", "decent", "big", "big", "viral"]);
  });

  it("followers span their range", () => {
    expect(rollPayout(seq(0.999, 0), false)).toEqual({ outcome: "viral", followers: 500 });
    expect(rollPayout(seq(0.999, 0.9999), false)).toEqual({ outcome: "viral", followers: 2000 });
    expect(CONTENT_OUTCOMES).toEqual(["dead", "eh", "decent", "big", "viral"]);
  });
});

describe("randomInt", () => {
  it("stays within the range, whole numbers only", () => {
    for (let i = 0; i < 1000; i++) {
      const n = randomInt(Math.random, { min: 5, max: 15 });
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(5);
      expect(n).toBeLessThanOrEqual(15);
    }
  });
});
