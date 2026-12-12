// Keeping the last game day (the world at every step, for viewers looking
// back) through a restart. It has a file of its own, apart from the game's
// save: the game goes on just as well without it, so nothing wrong with this
// file ever stops the server. It only means there's less to look back at.

import { existsSync, readFileSync } from "node:fs";
import type { EpochMs, PastMoment } from "@kimi-mando/shared";
import { SAVE_VERSION } from "./store";
import { writeWhole } from "./write-whole";

export interface PastStore {
  /**
   * The moments kept, oldest first, up to the game's own time `until`. The
   * past is saved just before the game, so after a crash between the two it
   * can be a step ahead: that step is left out, as the game plays it again.
   */
  load(until: EpochMs): readonly PastMoment[];
  save(past: readonly PastMoment[]): void;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** A light check that this is a moment; what's inside is trusted, as this server wrote it. */
function isMoment(value: unknown): value is PastMoment {
  return isObject(value) && isObject(value.state) && typeof value.state.time === "number" && isObject(value.clock) && Array.isArray(value.log);
}

/**
 * The moments in the file's text, or null if it can't be used. It goes by the
 * game's SAVE_VERSION: a change to the world's shape bumps that one, and
 * makes the worlds in here unreadable too.
 */
function momentsIn(text: string): PastMoment[] | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(data) || data.version !== SAVE_VERSION || !Array.isArray(data.past)) return null;
  return data.past.every(isMoment) ? data.past : null;
}

/** The last game day in the file at `path`. `warn` is told when a file that's there can't be used. */
export function pastFile(path: string, warn: (message: string) => void): PastStore {
  return {
    load(until) {
      if (!existsSync(path)) return [];
      const moments = momentsIn(readFileSync(path, "utf8"));
      if (moments === null) {
        warn(`Can't read the last game day at ${path}: the game carries on, but viewers can only look back to now.`);
        return [];
      }
      return moments.filter((moment) => moment.state.time <= until);
    },
    save: (past) => writeWhole(path, JSON.stringify({ version: SAVE_VERSION, past })),
  };
}
