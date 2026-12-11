import { describe, expect, it } from "vitest";
import { seq } from "../test-helpers/seq";
import { randomInt, rollPayout } from "./roll-payout";

describe("rollPayout", () => {
  it("picks the outcome from the first number: flop below 0.75, then decent", () => {
    expect(rollPayout(seq(0.74, 0, 0), false).outcome).toBe("flop");
    expect(rollPayout(seq(0.75, 0, 0), false).outcome).toBe("decent");
  });

  it("viral from 0.97, or from 0.94 with Kimi's idea", () => {
    expect(rollPayout(seq(0.97, 0, 0), false).outcome).toBe("viral");
    expect(rollPayout(seq(0.94, 0, 0), false).outcome).toBe("decent");
    expect(rollPayout(seq(0.94, 0, 0), true).outcome).toBe("viral");
  });

  it("coins and followers span their ranges", () => {
    expect(rollPayout(seq(0.99, 0, 0), false)).toEqual({ outcome: "viral", coins: 20, followers: 200 });
    expect(rollPayout(seq(0.99, 0.9999, 0.9999), false)).toEqual({ outcome: "viral", coins: 35, followers: 500 });
    expect(rollPayout(seq(0, 0.9999, 0), false)).toMatchObject({ outcome: "flop", coins: 1 });
    expect(rollPayout(seq(0.8, 0, 0), false)).toMatchObject({ outcome: "decent", coins: 2 });
    expect(rollPayout(seq(0.8, 0.9999, 0), false)).toMatchObject({ outcome: "decent", coins: 6 });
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
