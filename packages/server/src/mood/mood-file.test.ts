import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { moodFile, type MoodNight } from "./mood-file";

let path: string;
let said: string[];
const open = () => moodFile(path, (line) => said.push(line));
const night = (date: string, score = 50): MoodNight => ({ date, kimi: [{ score, answers: [] }], recentOnly: [] });

beforeEach(() => {
  path = join(mkdtempSync(join(tmpdir(), "mood-")), "kimi-mood.json");
  said = [];
});

describe("the nights she was asked", () => {
  it("are kept through a restart, oldest first", () => {
    const file = open();
    expect(file.nights()).toEqual([]);
    file.add(night("2026-12-25"));
    file.add(night("2026-12-24"));
    expect(open().nights().map(({ date }) => date)).toEqual(["2026-12-24", "2026-12-25"]);
    expect(said).toEqual([]);
  });

  it("has one entry for a day, the last one", () => {
    const file = open();
    file.add(night("2026-12-24", 10));
    file.add(night("2026-12-24", 90));
    expect(open().nights()).toEqual([night("2026-12-24", 90)]);
  });

  it("puts a file it can't read aside, and never writes over it", () => {
    for (const broken of ["{ not JSON", '{"version":99,"nights":[]}', '{"version":1,"nights":[{"date":5}]}', '{"version":1,"nights":[{"date":"2026-12-24","kimi":{"score":5,"answers":[]},"recentOnly":[]}]}']) {
      writeFileSync(path, broken);
      const file = open();
      expect(file.nights()).toEqual([]);
      expect(said.at(-1)).toContain(`${path}.damaged`);
      file.add(night("2026-12-24"));
      expect(readFileSync(`${path}.damaged`, "utf8")).toBe(broken);
      expect(open().nights()).toHaveLength(1);
    }
  });

  it("starts over with a new game, and keeps the old nights beside it", () => {
    const file = open();
    file.startOver(); // nothing there yet: nothing to keep
    expect(existsSync(`${path}.bak`)).toBe(false);
    file.add(night("2026-12-24"));
    file.startOver();
    expect(file.nights()).toEqual([]);
    expect(open().nights()).toEqual([]);
    expect(readFileSync(`${path}.bak`, "utf8")).toContain("2026-12-24");
  });

  it("drops the nights that haven't happened yet in an older save, and keeps them beside it", () => {
    const file = open();
    for (const date of ["2026-12-21", "2026-12-22", "2026-12-23"]) file.add(night(date));
    file.dropFrom("2026-12-24"); // the usual start: nothing to drop
    expect([file.nights().length, existsSync(`${path}.undone`), said.length]).toEqual([3, false, 0]);
    file.dropFrom("2026-12-22");
    expect(open().nights().map(({ date }) => date)).toEqual(["2026-12-21"]);
    expect(readFileSync(`${path}.undone`, "utf8")).toContain("2026-12-23");
    expect(said.join()).toContain(`${path}.undone`);
  });

  it("goes on when the disk is in trouble, and writes that night down with the next", () => {
    const blocked = join(path, "in-a-file", "kimi-mood.json");
    writeFileSync(path, "a file where a folder should be");
    const file = moodFile(blocked, (line) => said.push(line));
    file.add(night("2026-12-24"));
    expect(file.nights()).toHaveLength(1);
    expect(said).toHaveLength(1);
  });
});
