// The game time to show right now. Updates come only now and then (every 5
// game minutes from the world server, every beat from the mock), but things
// within an action (going from room to room while cleaning, finishing the
// phone and starting to eat) need the time in between. Each update says how
// fast game time runs (`pace`) and how far it may run before the next update
// (`until`); this works out the time from those and the real time since.
//
// The shown time can run a little past the world's (up to `until`), and then
// the world sends a time before it: a pause or a reconnection repeats the
// last one, and a slow step comes late. Going back would walk him back to
// the stop he just left, so within one action the shown time waits where it
// is until the world catches up. A new action, or a new game (whose time is
// before the last update's), takes the world's time at once. So does a jump, when the
// visitor goes to another moment.

import type { EpochMs } from "@kimi-mando/shared";
import type { WorldUpdate } from "./feed";

export interface DisplayClock {
  /** Takes in an update, received at `realMs` (real milliseconds, from any steady counter). */
  receive(update: WorldUpdate, realMs: number): void;
  /** The game time to show at `realMs`, or null before the first update. */
  now(realMs: number): EpochMs | null;
  /** How fast game time runs, in game milliseconds per real one; 0 while it stands still, or nobody has said. */
  readonly pace: number;
}

export function createDisplayClock(): DisplayClock {
  let last: {
    readonly time: EpochMs;
    readonly pace: number;
    readonly until: EpochMs;
    readonly realMs: number;
    /** The earliest time to show: what was already shown, within the same action. */
    readonly from: EpochMs;
    /** Which action of Mando's it was in (what, and since when). */
    readonly action: string;
  } | null = null;

  function now(realMs: number): EpochMs | null {
    if (last === null) return null;
    const ran = last.time + Math.max(0, realMs - last.realMs) * last.pace;
    return Math.max(last.from, Math.min(last.until, ran));
  }

  return {
    receive({ state, pace, until, jump, ago = 0 }, realMs) {
      const activity = state.mando.activity;
      const action = activity ? `${activity.action} ${activity.startedAt}` : "none";
      const goesOn = !jump && last !== null && last.action === action && state.time >= last.time;
      const from = goesOn ? Math.max(state.time, now(realMs)!) : state.time;
      // No pace given: the time stays where the update put it.
      last = { time: state.time, pace: pace ?? 0, until: until ?? Infinity, realMs: realMs - ago, from, action };
    },
    now,
    get pace() {
      return last?.pace ?? 0;
    },
  };
}
