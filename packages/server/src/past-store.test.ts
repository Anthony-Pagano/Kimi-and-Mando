import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PastMoment } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { newGame, openGame, type Game } from "./game";
import { PAST_VERSION, pastFile, saveAll } from "./past-store";
import { scriptedAgents } from "./scripted";
import { fileStore } from "./store";
import { fingerprint } from "./test-helpers/fingerprint";
import { liveWorldWithDraft, worldWithDraft } from "./test-helpers/with-draft";

const T = Date.parse("2026-12-15T21:00:00Z");
const MIN = 60_000;
const worldAt = (minutes: number) => createWorld(T + minutes * MIN);
const moment = (minutes: number): PastMoment => ({
  state: worldAt(minutes),
  clock: { speed: "realTime", rentDueAt: T + 5 * 24 * 60 * MIN, week: 1 },
  log: [],
});

/** Both files in a folder of their own, with every warning given. */
function setUp() {
  const folder = mkdtempSync(join(tmpdir(), "kimi-mando-past-"));
  const path = join(folder, "past-day.json");
  const warnings: string[] = [];
  const past = pastFile(path, (message) => warnings.push(message));
  const games = fileStore(join(folder, "game.json"));
  /** The game as a restarted server opens it. */
  const reopen = (): Game => {
    const saved = games.load()!;
    return openGame(saved, scriptedAgents(), past.load(saved.run.world));
  };
  return { path, warnings, past, games, reopen };
}

const freshGame = () => openGame(newGame(createWorld(T), 7, "fastForward"), scriptedAgents());

describe("pastFile: loading", () => {
  it("loads exactly what it saved", () => {
    const { past, warnings } = setUp();
    past.save([moment(0), moment(5)]);
    expect(past.load(worldAt(5))).toEqual([moment(0), moment(5)]);
    expect(warnings).toEqual([]);
  });

  it("is empty before the first save, which is nothing to warn about", () => {
    const { past, warnings } = setUp();
    expect(past.load(worldAt(0))).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it.each([
    ["isn't JSON", "{ half a sav"],
    ["isn't a past at all", "null"],
    ["is from another version", JSON.stringify({ version: PAST_VERSION + 1, past: [moment(0)] })],
    ["has a moment without a world", JSON.stringify({ version: PAST_VERSION, past: [{ log: [] }, moment(0)] })],
    ["has a moment without a clock", JSON.stringify({ version: PAST_VERSION, past: [{ state: worldAt(0), log: [] }, moment(0)] })],
  ])("starts empty with one warning when the file %s", (_, text) => {
    const { path, past, warnings } = setUp();
    writeFileSync(path, text);
    expect(past.load(worldAt(0))).toEqual([]);
    expect(warnings).toEqual([expect.stringContaining(path)]);
  });

  it("starts empty with one warning when the file can't even be read", () => {
    const { path, past, warnings } = setUp();
    mkdirSync(path); // a folder where the file should be
    expect(past.load(worldAt(0))).toEqual([]);
    expect(warnings).toEqual([expect.stringContaining(path)]);
  });

  it("starts empty when it's another game's day (an old save put back)", () => {
    const { past, warnings } = setUp();
    past.save([moment(0), moment(5)]);
    expect(past.load({ ...worldAt(5), coins: 999 })).toEqual([]);
    expect(warnings).toHaveLength(1);
  });
});

describe("pastFile: saving", () => {
  it("never stops the game: it warns once while it keeps failing, and again only after it has worked", () => {
    const { path, past, warnings } = setUp();
    mkdirSync(path);
    past.save([moment(0)]);
    past.save([moment(0), moment(5)]);
    expect(warnings).toEqual([expect.stringContaining(path)]);
    rmSync(path, { recursive: true });
    past.save([moment(0)]);
    expect(past.load(worldAt(0))).toEqual([moment(0)]);
    rmSync(path);
    mkdirSync(path);
    past.save([moment(0)]);
    expect(warnings).toHaveLength(2);
  });
});

describe("saveAll, and opening it all again", () => {
  it("carries on with the same day to look back at", async () => {
    const { past, games, reopen, warnings } = setUp();
    const game = freshGame();
    for (let i = 0; i < 60; i++) await game.step();
    saveAll(game, past, games);
    expect(reopen().hello()).toEqual(game.hello());
    expect(warnings).toEqual([]);
  });

  it("saves the past before the game, so a crash in between leaves it ahead, never with a hole", async () => {
    const order: string[] = [];
    const game = freshGame();
    await game.step();
    saveAll(game, { load: () => [], save: () => order.push("past") }, { save: () => order.push("game") });
    expect(order).toEqual(["past", "game"]);
  });

  it("after a crash between the two, the past ends where the game does", async () => {
    const { past, games, reopen } = setUp();
    const game = freshGame();
    await game.step();
    await game.step();
    saveAll(game, past, games);
    const before = game.hello();
    await game.step();
    past.save(game.past()); // and then it crashes
    expect(reopen().hello()).toEqual(before);
  });

  it("after a crash between the two in the opening step, which takes no game time, the opening isn't there twice", async () => {
    const { past, games, reopen } = setUp();
    const game = freshGame();
    saveAll(game, past, games);
    await game.step();
    past.save(game.past()); // and then it crashes
    expect(reopen().past()).toEqual([]);
  });

  it("is still there after a restart when he has a video waiting, whose script it leaves out", async () => {
    const { past, games, reopen } = setUp();
    const game = openGame(newGame(worldWithDraft(T), 7, "fastForward"), scriptedAgents());
    await game.step();
    await game.step();
    saveAll(game, past, games);
    expect(reopen().past()).toHaveLength(2);
  });
});

// The shape of the past, one fingerprint per PAST_VERSION. If this fails, it
// changed: bump PAST_VERSION in past-store.ts (old files are then left out
// instead of misread) and add the new fingerprint under the new version.
const SHAPES: Record<number, string> = {
  1: "f22d54623915e6b7",
  2: "70dac57d50b5e100",
  3: "599421c361814a7e",
  4: "cad59e082bd64fcf",
  5: "9b8ca0da6be3e796",
  6: "36a74f4c3a28e2c0",
  7: "37ac81a00af7d8cd",
};

describe("the past's shape", () => {
  it("matches the fingerprint for this PAST_VERSION (if not: bump PAST_VERSION in past-store.ts)", async () => {
    const game = openGame(newGame(liveWorldWithDraft(T), 7, "fastForward"), scriptedAgents());
    for (let i = 0; i < 40; i++) await game.step();
    expect(fingerprint(game.past()), "The past's shape changed: bump PAST_VERSION in past-store.ts and add the new fingerprint").toBe(SHAPES[PAST_VERSION]);
  });
});
