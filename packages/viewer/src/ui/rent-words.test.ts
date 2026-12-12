import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { rentBand, rentWords, timeLeft } from "./rent-words";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// The sim's numbers, read as text with Node's file reader (the viewer doesn't depend on the sim).
const fs = (await import("node:fs" as string)) as { readFileSync(path: URL, encoding: "utf8"): string };
const dials = fs.readFileSync(new URL("../../../sim/src/config/dials.ts", import.meta.url), "utf8");

describe("the rent in the config", () => {
  it("is the rent the world takes", () => {
    expect(VISUALS.stats.rent.coins).toBe(Number(dials.match(/rentPerWeek: (\d+)/)![1]));
  });
});

describe("the time left until the rent", () => {
  it("is said in its two biggest parts", () => {
    expect(timeLeft(4 * DAY + 16 * HOUR + 27 * MINUTE)).toBe("4 days 16 h");
    expect(timeLeft(DAY + HOUR)).toBe("1 day 1 h");
    expect(timeLeft(2 * DAY)).toBe("2 days");
    expect(timeLeft(5 * HOUR + 20 * MINUTE)).toBe("5 h 20 min");
    expect(timeLeft(3 * HOUR)).toBe("3 h");
    expect(timeLeft(45 * MINUTE)).toBe("45 min");
  });

  it("is never rounded up, and never less than nothing", () => {
    expect(timeLeft(DAY - 1)).toBe("23 h 59 min");
    expect(timeLeft(MINUTE - 1)).toBe("0 min");
    expect(timeLeft(-HOUR)).toBe("0 min");
  });
});

describe("how the rent is going", () => {
  const rent = VISUALS.stats.rent.coins;
  const lastDay = VISUALS.stats.rent.lastHours * HOUR;

  it("is good once he has it all, however late", () => {
    expect(rentBand(rent, 0, VISUALS)).toBe("good");
    expect(rentBand(rent + 50, 4 * DAY, VISUALS)).toBe("good");
  });

  it("is a warning while he's short, and bad in the last day", () => {
    expect(rentBand(rent - 1, lastDay + 1, VISUALS)).toBe("warning");
    expect(rentBand(rent - 1, lastDay, VISUALS)).toBe("bad");
    expect(rentBand(0, null, VISUALS)).toBe("warning");
  });

  it("says how much is missing and when it's due", () => {
    expect(rentWords(30, 4 * DAY + 16 * HOUR, VISUALS)).toEqual(["70 to go,", "due in 4 days 16 h"]);
    expect(rentWords(120, 5 * HOUR, VISUALS)).toEqual(["Covered,", "due in 5 h"]);
  });

  it("says nothing about when if the source has no clock", () => {
    expect(rentWords(30, null, VISUALS)).toEqual(["70 to go"]);
  });
});
