// The game time to show right now. Updates come only now and then (every 5
// game minutes from the world server, every beat from the mock), but things
// within an action (going from room to room while cleaning, finishing the
// phone and starting to eat) need the time in between. Each update says how
// fast game time runs (`pace`) and how far it may run before the next update
// (`until`); this works out the time from those and the real time since.
// It decides nothing about the world: the next update always wins.

import type { EpochMs } from "@kimi-mando/shared";
import type { WorldUpdate } from "./feed";

export interface DisplayClock {
  /** Takes in an update, received at `realMs` (real milliseconds, from any steady counter). */
  receive(update: WorldUpdate, realMs: number): void;
  /** The game time to show at `realMs`, or null before the first update. */
  now(realMs: number): EpochMs | null;
}

export function createDisplayClock(): DisplayClock {
  let last: { readonly time: EpochMs; readonly pace: number; readonly until: EpochMs; readonly realMs: number } | null = null;
  return {
    receive({ state, pace, until }, realMs) {
      // No pace given: the time stays where the update put it.
      last = { time: state.time, pace: pace ?? 0, until: until ?? Infinity, realMs };
    },
    now(realMs) {
      if (last === null) return null;
      const ran = last.time + Math.max(0, realMs - last.realMs) * last.pace;
      return Math.max(last.time, Math.min(last.until, ran));
    },
  };
}
