import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startRun } from "@kimi-mando/agents";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { fileStore, SAVE_VERSION, type SavedGame } from "./store";

const folder = () => mkdtempSync(join(tmpdir(), "kimi-mando-store-"));
const game: SavedGame = {
  version: SAVE_VERSION,
  speed: "fastForward",
  run: startRun(createWorld(Date.parse("2026-12-15T21:00:00Z"))),
  dice: { world: 1, find: 2, kimi: 3, luck: 4 },
  history: [],
};

describe("fileStore", () => {
  it("has nothing to load before the first save", () => {
    expect(fileStore(join(folder(), "game.json")).load()).toBeNull();
  });

  it("loads exactly what it saved, making its folder if needed", () => {
    const store = fileStore(join(folder(), "data", "game.json"));
    store.save(game);
    expect(store.load()).toEqual(game);
  });

  it("writes a temporary file first, so a crash mid-save leaves the last good save", () => {
    const path = join(folder(), "game.json");
    const store = fileStore(path);
    store.save(game);
    writeFileSync(`${path}.tmp`, "{ half a sav"); // what a crash mid-write leaves behind
    expect(store.load()).toEqual(game);
    store.save({ ...game, speed: "paused" });
    expect(store.load()?.speed).toBe("paused");
    expect(existsSync(`${path}.tmp`)).toBe(false);
  });

  it("says clearly when the save is damaged or from another version, instead of starting over", () => {
    const path = join(folder(), "game.json");
    writeFileSync(path, "not json");
    expect(() => fileStore(path).load()).toThrow(/damaged.*--new/);
    writeFileSync(path, JSON.stringify({ ...game, version: 99 }));
    expect(() => fileStore(path).load()).toThrow(/version 99.*--new/);
    writeFileSync(path, JSON.stringify({ version: SAVE_VERSION }));
    expect(() => fileStore(path).load()).toThrow(/damaged/);
  });

  it("never holds the API key", () => {
    const path = join(folder(), "game.json");
    fileStore(path).save(game);
    expect(readFileSync(path, "utf8")).not.toMatch(/sk-or|apiKey|OPENROUTER/i);
  });
});
