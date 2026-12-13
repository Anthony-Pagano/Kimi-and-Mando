// Saving the game, so the world server carries on after a restart exactly where
// it stopped. For now it's one JSON file (Postgres isn't set up yet); anything
// with `load` and `save` can replace it without touching the rest.
//
// A save is written whole or not at all (write-whole.ts), so a crash mid-save
// leaves the last good save.

import { copyFileSync, existsSync, readFileSync } from "node:fs";
import type { DiceStates, RunState } from "@kimi-mando/agents";
import { SPEEDS, type LogEntry, type Speed } from "@kimi-mando/shared";
import { upToDate } from "./old-saves";
import { writeWhole } from "./write-whole";

/** Bumped whenever SavedGame changes shape, so an old save is brought up to date (old-saves.ts) or refused, never misread. A test fingerprints the shape and fails until this is bumped. */
export const SAVE_VERSION = 6;

/** Everything needed to carry on: the run, its dice, the speed, and the viewers' last game day. */
export interface SavedGame {
  readonly version: number;
  readonly speed: Speed;
  readonly run: RunState;
  readonly dice: DiceStates;
  readonly history: readonly LogEntry[];
}

export interface GameStore {
  /** The saved game, or null if there isn't one yet. Throws if the save can't be used. */
  load(): SavedGame | null;
  save(game: SavedGame): void;
  /** Saves a new game, first keeping the old save (if any) as one backup, replacing any older backup. */
  startOver(game: SavedGame): void;
}

const START_AGAIN = "Start a new game with --new (the old save is replaced).";

/** A light check that the file is a save this code can read; the run inside is trusted as this server wrote it. */
function check(data: unknown, path: string): SavedGame {
  const damaged = new Error(`The save at ${path} is damaged. ${START_AGAIN}`);
  if (typeof data !== "object" || data === null) throw damaged;
  const game = data as Partial<SavedGame>;
  if (game.version !== SAVE_VERSION) {
    throw new Error(`The save at ${path} is version ${String(game.version)}; this server reads version ${SAVE_VERSION}. ${START_AGAIN}`);
  }
  const looksRight =
    typeof game.run?.world?.time === "number" &&
    (SPEEDS as readonly unknown[]).includes(game.speed) &&
    Array.isArray(game.history) &&
    typeof game.dice?.world === "number" &&
    typeof game.dice.find === "number" &&
    typeof game.dice.kimi === "number" &&
    typeof game.dice.luck === "number";
  if (!looksRight) throw damaged;
  return game as SavedGame;
}

export function fileStore(path: string): GameStore {
  const save = (game: SavedGame) => writeWhole(path, JSON.stringify(game));
  return {
    load() {
      if (!existsSync(path)) return null;
      let data: unknown;
      try {
        data = JSON.parse(readFileSync(path, "utf8"));
      } catch {
        throw new Error(`The save at ${path} is damaged (it isn't JSON). ${START_AGAIN}`);
      }
      const current = upToDate(data);
      const game = check(current, path);
      // The next save goes over this file, and the older code couldn't read that. So the file is kept, in case it has to go back.
      if (current !== data) copyFileSync(path, `${path}.v${String((data as SavedGame).version)}`);
      return game;
    },
    save,
    startOver(game) {
      if (existsSync(path)) copyFileSync(path, `${path}.bak`);
      save(game);
    },
  };
}
