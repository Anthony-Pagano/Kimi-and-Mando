// The rules for taking turns with the gags (plans/2026-12-12-viewer-gags.md),
// on made-up gags, so they hold whichever ones the config has.

import { describe, expect, it } from "vitest";
import { createGagTurns, type Chance, type GagMoment, type GagRules } from "./gag-turns";

const RULES: GagRules = {
  gags: { a: { seconds: 2 }, b: { seconds: 3 }, c: { seconds: 2 }, x: { seconds: 2 }, y: { seconds: 2 }, z: { seconds: 2 } },
  first: { mando: [1, 1], kimi: [2, 2] },
  gap: { mando: [4, 8], kimi: [5, 10] },
  between: 1.5,
  atHome: { first: [1, 1], gap: [20, 40] },
  getsThere: 6,
  spare: 0.5,
};
const HIS = ["a", "b", "c"];
const HERS = ["x", "y", "z"];
const chance = (gags: readonly string[], more: Partial<Chance> = {}): Chance => ({ gags, seconds: Infinity, mayStart: true, ready: true, ...more });
const both = (more: Partial<GagMoment> = {}): GagMoment => ({ speaking: false, mando: chance(HIS), kimi: chance(HERS), ...more });

/** Dice that are different each time, but the same in every run. */
function dice(): () => number {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
/** Plays `seconds` of it, and lists each gag with when it began and ended. */
function play(seconds: number, at: (t: number) => GagMoment = () => both(), turns = createGagTurns(RULES, dice())) {
  const played: { name: string; who: string; from: number; to: number }[] = [];
  for (let t = 0; t < seconds; t += 0.05) {
    const before = turns.on?.name;
    turns.update(0.05, at(t));
    const now = turns.on;
    if (before !== undefined && now?.name !== before) played.at(-1)!.to = t;
    if (now && now.name !== before) played.push({ name: now.name, who: now.who, from: t, to: Infinity });
  }
  return played;
}

describe("taking turns with the gags", () => {
  it("plays every one of them before any comes again, and never one twice in a row", () => {
    const all = play(600);
    for (const who of ["mando", "kimi"]) {
      const names = all.filter((each) => each.who === who).map(({ name }) => name);
      expect(names.length, who).toBeGreaterThan(20);
      names.forEach((name, index) => expect(name, `${who} ${index}`).not.toBe(names[index - 1]));
      for (let from = 0; from + 3 <= names.length; from += 3) expect(new Set(names.slice(from, from + 3)).size, `${who} from ${from}`).toBe(3);
    }
  });

  it("has only one of them at a time, each for as long as it lasts, with a gap after", () => {
    const all = play(600);
    all.slice(1).forEach((each, index) => expect(each.from - all[index]!.to).toBeGreaterThanOrEqual(RULES.between - 0.06));
    for (const { name, from, to } of all.slice(0, -1)) expect(to - from).toBeCloseTo(RULES.gags[name]!.seconds, 0);
    const his = all.filter(({ who }) => who === "mando");
    his.slice(1).forEach((each, index) => expect(each.from - his[index]!.to).toBeGreaterThanOrEqual(RULES.gap.mando[0] - 0.06));
  });

  it("lets one that's on go on through a line that isn't theirs to stop for, but starts none", () => {
    const all = play(30, (t) => both({ speaking: t >= 2 && t < 20, mando: chance(HIS, { throughLines: true }) }));
    expect(all[0]!.who).toBe("mando");
    expect(all[0]!.to - all[0]!.from).toBeCloseTo(RULES.gags[all[0]!.name]!.seconds, 0);
    expect(all[0]!.to).toBeGreaterThan(2.5);
    expect(all[1]!.from).toBeGreaterThanOrEqual(20);
  });

  it("starts none while a line is being said, and breaks off the one that's on", () => {
    expect(play(60, () => both({ speaking: true }))).toEqual([]);
    const all = play(30, (t) => both({ speaking: t >= 2 && t < 20 }));
    expect(all[0]!.to).toBeCloseTo(2, 1);
    expect(all[1]!.from).toBeGreaterThanOrEqual(20);
  });

  it("starts none that there isn't the time for", () => {
    expect(play(60, () => both({ mando: chance(HIS, { seconds: 1.9 }), kimi: null }))).toEqual([]);
    // Time for the short ones only. She has to get to her place first.
    const short = play(120, () => both({ mando: chance(HIS, { seconds: 2.5 }), kimi: chance(HERS, { seconds: 7, ready: false }) }));
    expect(new Set(short.map(({ name }) => name))).toEqual(new Set(["a", "c"]));
  });

  it("breaks off at once when they can't go on, and waits its turn again after", () => {
    const all = play(30, (t) => both({ mando: null, kimi: t >= 3 && t < 10 ? null : chance(HERS) }));
    expect(all[0]!.to).toBeCloseTo(3, 1);
    expect(all[1]!.from).toBeGreaterThanOrEqual(10 + RULES.first.kimi[0] - 0.06);
  });

  it("only counts the time once she's in her place, and gives up if she never gets there", () => {
    const turns = createGagTurns(RULES, dice());
    const moment = (ready: boolean): GagMoment => both({ mando: null, kimi: chance(HERS, { ready }) });
    for (let t = 0; t < 4; t += 0.05) turns.update(0.05, moment(false));
    expect(turns.on?.seconds).toBe(0);
    for (let t = 0; t < 1; t += 0.05) turns.update(0.05, moment(true));
    expect(turns.on?.seconds).toBeCloseTo(1, 1);
    const never = play(20, () => moment(false));
    expect(never[0]!.to - never[0]!.from).toBeCloseTo(RULES.getsThere, 0);
  });

  it("plays one over and over for the studio page, whoever else could have a turn", () => {
    const turns = createGagTurns(RULES, dice());
    turns.only("y");
    expect(new Set(play(60, () => both(), turns).map(({ name }) => name))).toEqual(new Set(["y"]));
    expect(() => turns.only("nothing")).toThrow(/a, b, c, x, y, z/);
  });
});
