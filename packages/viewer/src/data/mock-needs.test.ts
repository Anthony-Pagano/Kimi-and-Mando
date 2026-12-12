import { describe, expect, it } from "vitest";
import { clockMinutes, DAY_MINUTES } from "./mock-script";
import { MOCK_NEEDS, needsAt } from "./mock-needs";

describe("the made-up day's needs", () => {
  it("are in time order and between 0 and 100", () => {
    for (const points of Object.values(MOCK_NEEDS)) {
      const times = points.map(([at]) => clockMinutes(at));
      expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
      for (const [, value] of points) expect(value >= 0 && value <= 100).toBe(true);
    }
  });

  it("are what's written at the times written, and in a straight line between", () => {
    expect(needsAt(MOCK_NEEDS, clockMinutes("08:45")).hunger).toBe(100);
    expect(needsAt(MOCK_NEEDS, clockMinutes("08:25")).cleanliness).toBe(100);
    const line = { ...MOCK_NEEDS, energy: [["06:00", 80], ["10:00", 40]] as const };
    expect(needsAt(line, clockMinutes("08:00")).energy).toBe(60);
  });

  it("go on over midnight, and are the same every day", () => {
    // From 4 at 22:30 to 94 at 07:30: 90 over 9 hours.
    expect(needsAt(MOCK_NEEDS, clockMinutes("00:30")).energy).toBeCloseTo(24);
    expect(needsAt(MOCK_NEEDS, clockMinutes("23:30")).energy).toBeCloseTo(14);
    expect(needsAt(MOCK_NEEDS, 3 * DAY_MINUTES + 600)).toEqual(needsAt(MOCK_NEEDS, 600));
    expect(needsAt(MOCK_NEEDS, -60)).toEqual(needsAt(MOCK_NEEDS, DAY_MINUTES - 60));
  });
});
