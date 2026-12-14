import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openSearches, searchesOrNone } from "./searches";

// 10:00 on a Wednesday in Sydney.
const T = Date.parse("2026-12-15T23:00:00Z");
/** The moment January begins in Sydney: still December in most of the world. */
const NEW_YEAR = Date.parse("2026-12-31T13:00:00Z");

function setUp() {
  const path = join(mkdtempSync(join(tmpdir(), "searches-")), "searches.json");
  let now = T;
  return { path, open: (perMonth = 900) => openSearches({ path, perMonth, now: () => now }), at: (time: number) => void (now = time) };
}

describe("the month's searches", () => {
  it("counts them, and has none left once the limit is reached", () => {
    const searches = setUp().open(2);
    expect(searches.thisMonth()).toBe(0);
    searches.add();
    expect(searches.left()).toBe(true);
    searches.add();
    expect(searches.thisMonth()).toBe(2);
    expect(searches.left()).toBe(false);
  });

  it("starts again when the month begins in Sydney, not before", () => {
    const { open, at } = setUp();
    const searches = open(1);
    searches.add();
    at(NEW_YEAR - 1);
    expect(searches.left()).toBe(false);
    at(NEW_YEAR);
    expect(searches.left()).toBe(true);
    expect(searches.thisMonth()).toBe(0);
  });

  it("is kept through a restart", () => {
    const { open } = setUp();
    open(1).add();
    expect(open(1).left()).toBe(false);
  });

  it("isn't forgotten if the computer's clock goes back a month", () => {
    const { open, at } = setUp();
    at(NEW_YEAR);
    open(1).add();
    at(T);
    expect(open(1).left()).toBe(false);
  });

  it("refuses to start from a count it can't read, and says what to do", () => {
    const { path, open } = setUp();
    for (const bad of ["not json", "null", "{}", '{"month":"2026-12","count":-1}', '{"month":"2026-12","count":1.5}', '{"month":"2026-12-16","count":0}', '{"month":"2026-12","count":"0"}']) {
      writeFileSync(path, bad);
      expect(() => open()).toThrow(/searches.*damaged.*[Dd]elete/);
    }
  });

  it("doesn't stop the game from starting: without a count there's just no search", () => {
    const { path } = setUp();
    writeFileSync(path, "not json");
    const said: string[] = [];
    expect(searchesOrNone({ path, perMonth: 900, now: () => T }, (line) => said.push(line))).toBeNull();
    expect(said).toEqual([expect.stringContaining("damaged")]);
  });

  it("refuses to start if the count can't be written", () => {
    const inTheWay = join(mkdtempSync(join(tmpdir(), "searches-")), "data");
    writeFileSync(inTheWay, "");
    expect(() => openSearches({ path: join(inTheWay, "searches.json"), perMonth: 900, now: () => T })).toThrow(/Can't write.*searches/);
  });

  it("keeps nothing in its file but the month and the count", () => {
    const { path, open } = setUp();
    open().add();
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ month: "2026-12", count: 1 });
  });
});
