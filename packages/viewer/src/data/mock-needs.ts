// How Mando's needs go over the made-up day, so his bars move and their
// graphs have something to show. Like the rest of the mock it's data, not
// rules: the numbers were written down by hand, close to what the design's
// rates would give for this day (docs/design/needs-and-actions.md), and
// nothing here works out what an action does to him.

import type { Needs } from "@kimi-mando/shared";
import { clockMinutes, DAY_MINUTES, type ClockTime } from "./mock-script";

/** Each need at some times of the day, in time order; in between it goes in a straight line. The day repeats. */
export type DayOfNeeds = Readonly<Record<keyof Needs, readonly (readonly [at: ClockTime, value: number])[]>>;

/** The made-up day's. Two times a minute apart are a jump: a meal, a shower, the end of a shift. */
export const MOCK_NEEDS: DayOfNeeds = {
  // Breakfast, noodles, dinner, takeout.
  hunger: [
    ["07:30", 52], ["08:44", 40], ["08:45", 100], ["13:01", 57], ["13:02", 77], ["18:44", 20], ["18:45", 80], ["21:19", 54], ["21:20", 100], ["22:30", 88],
  ],
  // The shower, home from the shift, done cleaning.
  cleanliness: [
    ["07:30", 5], ["08:24", 2], ["08:25", 100], ["12:49", 82], ["12:50", 62], ["15:59", 50], ["16:00", 35], ["22:30", 12],
  ],
  // The shift, gaming, cleaning, filming and looking something up each take some; sleep gives it back.
  energy: [
    ["07:30", 94], ["12:49", 86], ["12:50", 56], ["14:54", 53], ["14:55", 43], ["15:59", 41], ["16:00", 28], ["17:59", 25], ["18:00", 10], ["20:36", 10], ["20:37", 5], ["22:30", 4],
  ],
  // Up all through the shift, down with the game, up with the cleaning, down with the TV and what he looks up.
  boredom: [
    ["07:29", 60], ["07:30", 45], ["08:50", 61], ["11:26", 100], ["13:05", 100], ["14:55", 54], ["16:00", 75], ["18:00", 55], ["19:10", 70], ["19:50", 57], ["20:37", 51], ["21:25", 61], ["21:55", 53], ["22:30", 60],
  ],
};

/** One need at a minute of the day (0 is midnight). */
function valueAt(points: DayOfNeeds[keyof Needs], minute: number): number {
  const next = points.findIndex(([at]) => clockMinutes(at) > minute);
  // Before the first time, or after the last, it's on its way from the last to the first, over midnight.
  const [toAt, to] = points[next === -1 ? 0 : next]!;
  const [fromAt, from] = points[next <= 0 ? points.length - 1 : next - 1]!;
  const since = (minute - clockMinutes(fromAt) + DAY_MINUTES) % DAY_MINUTES;
  // Written at one time only, it's a whole day from that to itself.
  const length = (clockMinutes(toAt) - clockMinutes(fromAt) + DAY_MINUTES) % DAY_MINUTES || DAY_MINUTES;
  return from + ((to - from) * since) / length;
}

/** All his needs, this many minutes after some midnight (before it if less than 0). */
export function needsAt(day: DayOfNeeds, minutes: number): Needs {
  const minute = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return {
    hunger: valueAt(day.hunger, minute),
    cleanliness: valueAt(day.cleanliness, minute),
    energy: valueAt(day.energy, minute),
    boredom: valueAt(day.boredom, minute),
  };
}
