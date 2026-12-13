import { describe, expect, it } from "vitest";
import { createFreeTime, type FreeTimeRules } from "./kimi-free-time";

const RULES: FreeTimeRules = {
  first: [5, 5],
  beside: [10, 10],
  inARow: 2,
  pastimes: { roams: { stays: [4, 4] }, sits: { stays: [6, 6] }, loops: { stays: [3, 3] } },
};
const ALL = () => true;
/** What she's at over this many seconds, one name for each stretch (null: beside him). */
function over(seconds: number, { fits = ALL, rules = RULES }: { fits?: (name: string) => boolean; rules?: FreeTimeRules } = {}) {
  let seed = 0;
  // A fixed run of numbers that does go about.
  const free = createFreeTime(rules, () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647);
  const stretches: { name: string | null; seconds: number }[] = [];
  for (let t = 0; t < seconds; t += 0.5) {
    const name = free.update(0.5, { free: true, there: true, busy: false, fits });
    if (stretches.at(-1)?.name === name) stretches.at(-1)!.seconds += 0.5;
    else stretches.push({ name, seconds: 0.5 });
  }
  return stretches;
}

describe("Kimi's free time", () => {
  it("starts beside him, does a few things in a row, and is beside him again", () => {
    const names = over(200).map(({ name }) => name);
    expect(names[0]).toBeNull();
    for (let index = 0; index + 3 < names.length; index += 3) {
      expect(names[index]).toBeNull();
      expect(names[index + 1]).not.toBeNull();
      expect(names[index + 2]).not.toBeNull();
    }
  });

  it("stays at each for as long as it says", () => {
    const [first, ...rest] = over(200).slice(0, -1);
    // To within a frame.
    expect(Math.abs(first!.seconds - 5)).toBeLessThanOrEqual(0.5);
    for (const { name, seconds } of rest) expect(Math.abs(seconds - (name === null ? 10 : RULES.pastimes[name]!.stays[0]))).toBeLessThanOrEqual(0.5);
  });

  it("does each of them before any comes again, and never the same one twice running", () => {
    const names = over(400).flatMap(({ name }) => (name === null ? [] : [name]));
    for (let index = 0; index + 3 <= names.length; index += 3) expect(new Set(names.slice(index, index + 3)).size).toBe(3);
    names.slice(1).forEach((name, index) => expect(name).not.toBe(names[index]));
  });

  it("leaves out what doesn't fit, and stays beside him when nothing does", () => {
    expect(new Set(over(100, { fits: (name) => name !== "sits" }).map(({ name }) => name))).toEqual(new Set([null, "roams", "loops"]));
    expect(over(100, { fits: () => false })).toHaveLength(1);
  });

  it("is beside him at once when she isn't free, and starts again from there", () => {
    const free = createFreeTime(RULES, () => 0.5);
    const now = { free: true, there: true, busy: false, fits: ALL };
    free.update(5.1, now);
    expect(free.update(0.1, now)).not.toBeNull();
    expect(free.update(0.1, { ...now, free: false })).toBeNull();
    expect(free.update(4, now)).toBeNull();
    free.update(1.1, now);
    expect(free.update(0.1, now)).not.toBeNull();
  });

  it("drops one that stops fitting", () => {
    const free = createFreeTime(RULES, () => 0.5);
    const now = { free: true, there: true, busy: false, fits: ALL };
    free.update(5.1, now);
    const at = free.update(0.1, now);
    expect(free.update(0.1, { ...now, fits: (name) => name !== at })).not.toBe(at);
  });

  it("only counts the time from when she's there, and doesn't leave in the middle of a gag", () => {
    const free = createFreeTime(RULES, () => 0.5);
    const now = { free: true, there: true, busy: false, fits: ALL };
    expect(free.update(60, { ...now, busy: true })).toBeNull();
    free.update(5.1, now);
    const at = free.update(0.1, now);
    expect(free.update(60, { ...now, there: false })).toBe(at);
  });

  it("can be kept to one, for the studio page, and names them all when it doesn't know it", () => {
    const free = createFreeTime(RULES, () => 0.5);
    free.only("sits");
    const now = { free: true, there: true, busy: false, fits: ALL };
    for (let t = 0; t < 30; t++) expect(free.update(1, now)).toBe("sits");
    expect(() => free.only("swims")).toThrow(/roams, sits, loops/);
    free.only(null);
    for (let t = 0; t < 30; t++) expect(free.update(1, now)).toBeNull();
  });
});
