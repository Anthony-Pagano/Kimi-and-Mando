import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startRun } from "@kimi-mando/agents";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { newGame, openGame } from "./game";
import { scriptedAgents } from "./scripted";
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
    writeFileSync(path, JSON.stringify({ ...game, speed: "warp" }));
    expect(() => fileStore(path).load()).toThrow(/damaged/);
  });

  it("starting over keeps the old save once, as game.json.bak", () => {
    const path = join(folder(), "game.json");
    const store = fileStore(path);
    store.startOver(game); // nothing to keep yet
    expect(existsSync(`${path}.bak`)).toBe(false);
    store.save({ ...game, speed: "paused" });
    store.startOver(game);
    expect(JSON.parse(readFileSync(`${path}.bak`, "utf8")).speed).toBe("paused");
    expect(store.load()).toEqual(game);
  });

  it("never holds the API key", () => {
    const path = join(folder(), "game.json");
    fileStore(path).save(game);
    expect(readFileSync(path, "utf8")).not.toMatch(/sk-or|apiKey|OPENROUTER/i);
  });
});

/** Every path through a save's objects (array items merged), so a change of shape shows up. */
function shapeOf(value: unknown, path = "", into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) shapeOf(item, `${path}[]`, into);
  else if (typeof value === "object" && value !== null) {
    for (const [key, inner] of Object.entries(value)) shapeOf(inner, `${path}.${key}`, into);
  } else into.add(path);
  return into;
}

// The shape of a save, one fingerprint per SAVE_VERSION. If this fails, the save's
// shape changed: bump SAVE_VERSION in store.ts (old saves are then refused instead
// of misread) and add the new fingerprint under the new version.
const SHAPES: Record<number, string> = {
  1: "d9653fd51614cede",
};

describe("the save's shape", () => {
  it("matches the fingerprint for this SAVE_VERSION (if not: bump SAVE_VERSION in store.ts)", async () => {
    const g = openGame(newGame(createWorld(Date.parse("2026-12-15T21:00:00Z")), 7, "fastForward"), scriptedAgents());
    for (let i = 0; i < 40; i++) await g.step();
    const fingerprint = createHash("sha256").update([...shapeOf(g.saved())].sort().join("\n")).digest("hex").slice(0, 16);
    expect(fingerprint, "The save's shape changed: bump SAVE_VERSION in store.ts and add the new fingerprint").toBe(SHAPES[SAVE_VERSION]);
  });
});
