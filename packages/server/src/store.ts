// Saving the game, so the world server carries on after a restart exactly where
// it stopped. For now it's one JSON file (Postgres isn't set up yet); anything
// with `load` and `save` can replace it without touching the rest.
//
// A save is written to a temporary file and then renamed over the old one. A
// rename is all-or-nothing, so a crash mid-save leaves the last good save.

import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { DiceStates, RunState } from "@kimi-mando/agents";
import { SPEEDS, type LogEntry, type Speed } from "@kimi-mando/shared";

/** Bumped whenever SavedGame changes shape, so an old save is refused instead of misread. A test fingerprints the shape and fails until this is bumped. */
export const SAVE_VERSION = 1;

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
  const save = (game: SavedGame) => {
    mkdirSync(dirname(path), { recursive: true });
    const temporary = `${path}.tmp`;
    writeFileSync(temporary, JSON.stringify(game));
    renameSync(temporary, path);
  };
  return {
    load() {
      if (!existsSync(path)) return null;
      let data: unknown;
      try {
        data = JSON.parse(readFileSync(path, "utf8"));
      } catch {
        throw new Error(`The save at ${path} is damaged (it isn't JSON). ${START_AGAIN}`);
      }
      return check(data, path);
    },
    save,
    startOver(game) {
      if (existsSync(path)) copyFileSync(path, `${path}.bak`);
      save(game);
    },
  };
}
