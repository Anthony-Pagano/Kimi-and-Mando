// Keeping the last game day (the world at every step, for viewers looking
// back) through a restart. It has a file of its own, apart from the game's
// save: the game goes on just as well without it, so nothing wrong with this
// file ever stops the server. It only means there's less to look back at.

import { existsSync, readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { forViewers } from "@kimi-mando/agents";
import type { PastMoment, WorldState } from "@kimi-mando/shared";
import type { Game } from "./game";
import { upToDate } from "./old-saves";
import type { GameStore } from "./store";
import { writeWhole } from "./write-whole";

/** Bumped whenever PastMoment changes shape, so an old file is brought up to date (old-saves.ts) or left out, never misread. A test fingerprints the shape and fails until this is bumped. */
export const PAST_VERSION = 6;

export interface PastStore {
  /**
   * The moments kept, oldest first, if they lead up to `world`: the last one
   * has to be that very world, as viewers see it. Otherwise they're another game's (an old save
   * was put back), and there are none.
   *
   * The past is saved just before the game, so after a crash between the two
   * it can be a step ahead. That step is left out, as the game plays it again.
   */
  load(world: WorldState): readonly PastMoment[];
  /** Saves them. If it can't, it only warns. */
  save(past: readonly PastMoment[]): void;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** A light check that this is a moment; what's inside is trusted, as this server wrote it. */
function isMoment(value: unknown): value is PastMoment {
  return isObject(value) && isObject(value.state) && typeof value.state.time === "number" && isObject(value.clock) && Array.isArray(value.log);
}

/** The moments in the file at `path`. Throws if it can't be read or isn't a past this code can use. */
function read(path: string): PastMoment[] {
  const data = upToDate(JSON.parse(readFileSync(path, "utf8")));
  if (!isObject(data) || !Array.isArray(data.past)) throw new Error("it's damaged");
  if (data.version !== PAST_VERSION) throw new Error(`it's version ${String(data.version)}, and this server reads version ${PAST_VERSION}`);
  if (!data.past.every(isMoment)) throw new Error("it's damaged");
  return data.past;
}

const why = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** The last game day in the file at `path`. `warn` is told whenever the file can't be used. */
export function pastFile(path: string, warn: (message: string) => void): PastStore {
  /** Whether the last save failed, so a lasting problem is told once and not at every step. */
  let failing = false;
  return {
    load(world) {
      if (!existsSync(path)) return [];
      let moments: PastMoment[];
      try {
        moments = read(path);
      } catch (error) {
        warn(`Can't use the last game day at ${path} (${why(error)}). The game carries on; there's nothing to look back at yet.`);
        return [];
      }
      const upToNow = moments.filter((moment) => moment.state.time <= world.time);
      if (isDeepStrictEqual(upToNow.at(-1)?.state, forViewers(world))) return upToNow;
      if (moments.length > 0) warn(`The last game day at ${path} doesn't lead up to the saved game, so it's left out. The game carries on; there's nothing to look back at yet.`);
      return [];
    },
    save(past) {
      try {
        writeWhole(path, JSON.stringify({ version: PAST_VERSION, past }));
        failing = false;
      } catch (error) {
        if (!failing) warn(`Can't save the last game day at ${path} (${why(error)}). The game carries on, but after a restart there's less to look back at.`);
        failing = true;
      }
    },
  };
}

/** Saves everything: the past first, so if the server stops in between, the past is a step ahead (which loading puts right) and never has a hole. */
export function saveAll(game: Game, past: PastStore, games: Pick<GameStore, "save">): void {
  past.save(game.past());
  games.save(game.saved());
}
