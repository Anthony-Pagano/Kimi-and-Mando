import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openSpending } from "./spending";

// 10:00 on a Wednesday in Sydney.
const T = Date.parse("2026-12-15T23:00:00Z");
const HOUR = 3_600_000;

function setUp() {
  const path = join(mkdtempSync(join(tmpdir(), "spending-")), "spending.json");
  let now = T;
  const open = (limit = 0.25) => openSpending({ path, dollarsPerDay: limit, assumedDollarsPerReply: 0.005, now: () => now });
  return { path, open, at: (time: number) => void (now = time) };
}

describe("the day's spending", () => {
  it("adds up what each reply cost, and is used up once the limit is reached", () => {
    const spending = setUp().open(0.25);
    spending.add(0.1);
    spending.add(0.1);
    expect(spending.today()).toBeCloseTo(0.2);
    expect(spending.usedUp()).toBe(false);
    spending.add(0.05);
    expect(spending.usedUp()).toBe(true);
  });

  it("counts a reply that came without a price as the assumed one, so the limit still works", () => {
    const spending = setUp().open(0.01);
    spending.add(null);
    expect(spending.today()).toBeCloseTo(0.005);
    spending.add(null);
    expect(spending.usedUp()).toBe(true);
  });

  it("starts again at midnight in Sydney, not before", () => {
    const { open, at } = setUp();
    const spending = open();
    spending.add(0.3);
    at(T + 13.9 * HOUR); // 23:54
    expect(spending.usedUp()).toBe(true);
    at(T + 14 * HOUR); // midnight
    expect(spending.usedUp()).toBe(false);
    expect(spending.today()).toBe(0);
    spending.add(0.1);
    expect(spending.today()).toBeCloseTo(0.1);
  });

  it("is kept through a restart, so restarting again and again can't spend past the limit", () => {
    const { open } = setUp();
    open().add(0.3);
    expect(open().usedUp()).toBe(true);
  });

  it("isn't forgotten if the computer's clock goes back a day", () => {
    const { open, at } = setUp();
    open().add(0.3);
    at(T - 24 * HOUR);
    expect(open().usedUp()).toBe(true);
  });

  it("refuses to start from a count it can't read, and says what to do", () => {
    const { path, open } = setUp();
    for (const bad of ["not json", "null", "{}", '{"day":"2026-12-16","dollars":-1}', '{"day":"today","dollars":0}', '{"day":"2026-12-16","dollars":"0"}']) {
      writeFileSync(path, bad);
      expect(open).toThrow(/spending.*damaged.*[Dd]elete/);
    }
  });

  it("refuses to start if the count can't be written, before anything is spent", () => {
    // Its folder is a file, so nothing can be saved there. Found out only after the first reply, the
    // server would stop, be started again, and pay for another, all day long.
    const inTheWay = join(mkdtempSync(join(tmpdir(), "spending-")), "data");
    writeFileSync(inTheWay, "");
    const open = () => openSpending({ path: join(inTheWay, "spending.json"), dollarsPerDay: 1, assumedDollarsPerReply: 0.005, now: () => T });
    expect(open).toThrow(/Can't write.*spending/);
  });

  it("keeps nothing in its file but the day and the dollars", () => {
    const { path, open } = setUp();
    open().add(0.125);
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ day: "2026-12-16", dollars: 0.125 });
  });
});
