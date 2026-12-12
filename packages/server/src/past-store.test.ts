import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PastMoment } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { newGame, openGame } from "./game";
import { pastFile } from "./past-store";
import { scriptedAgents } from "./scripted";
import { fileStore, SAVE_VERSION } from "./store";

const T = Date.parse("2026-12-15T21:00:00Z");
const MIN = 60_000;
const moment = (minutes: number): PastMoment => ({
  state: createWorld(T + minutes * MIN),
  clock: { speed: "realTime", rentDueAt: T + 5 * 24 * 60 * MIN, week: 1 },
  log: [],
});

/** A past file in a folder of its own, with every warning it gives. */
function setUp() {
  const folder = mkdtempSync(join(tmpdir(), "kimi-mando-past-"));
  const path = join(folder, "past-day.json");
  const warnings: string[] = [];
  return { folder, path, warnings, store: pastFile(path, (message) => warnings.push(message)) };
}

describe("pastFile", () => {
  it("loads exactly what it saved", () => {
    const { store, warnings } = setUp();
    store.save([moment(0), moment(5)]);
    expect(store.load(T + 5 * MIN)).toEqual([moment(0), moment(5)]);
    expect(warnings).toEqual([]);
  });

  it("is empty before the first save, which is nothing to warn about", () => {
    const { store, warnings } = setUp();
    expect(store.load(T)).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it.each([
    ["isn't JSON", "{ half a sav"],
    ["isn't a past at all", "null"],
    ["is from another version", JSON.stringify({ version: SAVE_VERSION + 1, past: [moment(0)] })],
    ["has a moment without a world", JSON.stringify({ version: SAVE_VERSION, past: [moment(0), { log: [] }] })],
    ["has a moment without a clock", JSON.stringify({ version: SAVE_VERSION, past: [{ state: createWorld(T), log: [] }] })],
  ])("starts empty with one warning, and never stops the game, when the file %s", (_, text) => {
    const { path, store, warnings } = setUp();
    writeFileSync(path, text);
    expect(store.load(T)).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(path);
    expect(warnings[0]).toMatch(/game carries on/);
  });

  it("leaves out moments later than the game's own time", () => {
    const { store } = setUp();
    store.save([moment(0), moment(5), moment(10)]);
    expect(store.load(T + 5 * MIN)).toEqual([moment(0), moment(5)]);
  });

  it("after a crash between its save and the game's, the past ends where the game does", async () => {
    const { folder, store } = setUp();
    const games = fileStore(join(folder, "game.json"));
    const game = openGame(newGame(createWorld(T), 7, "fastForward"), scriptedAgents());
    await game.step();
    await game.step();
    store.save(game.past());
    games.save(game.saved());
    const before = game.hello();
    await game.step();
    store.save(game.past()); // and then it crashes

    const saved = games.load()!;
    const again = openGame(saved, scriptedAgents(), store.load(saved.run.world.time));
    expect(again.hello()).toEqual(before);
  });
});
