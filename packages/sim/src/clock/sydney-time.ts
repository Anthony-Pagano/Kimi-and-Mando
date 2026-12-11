// Sydney local time, and the weekly rent deadline.
// See docs/design/premise-and-world.md, "World" (rent at 12am Monday, Sydney time).
//
// The game stores time as EpochMs (UTC). Sydney time is worked out with Intl and
// an explicit time zone, so the answer is the same on any computer, and daylight
// saving (AEDT in summer, AEST in winter) is handled by Intl, not by us.

import type { EpochMs } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";

/** A moment as someone in Sydney would read it. */
export interface SydneyTime {
  /** 1 = Monday ... 7 = Sunday. */
  readonly isoWeekday: number;
  readonly hour: number;
  readonly minute: number;
  /** For logs, like "Mon 21 Dec 00:00". */
  readonly label: string;
}

/** Day names for labels, indexed by ISO weekday - 1 (Monday first). */
const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// Formatters are built once; building one is slow compared with using it.
// Only numbers are read from Intl. Names like "Tue" vary between Node versions,
// so the weekday is worked out from the date instead (see isoWeekdayOf).
const numericFormat = new Intl.DateTimeFormat("en-AU", {
  timeZone: DIALS.time.timeZone,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

const monthNameFormat = new Intl.DateTimeFormat("en-AU", {
  timeZone: DIALS.time.timeZone,
  month: "short",
});

/** The Sydney calendar date and time of a moment, as numbers. */
interface LocalParts {
  readonly year: number;
  readonly month: number; // 1 to 12
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly isoWeekday: number;
}

function localParts(time: EpochMs): LocalParts {
  const parts = numericFormat.formatToParts(time);
  const get = (type: Intl.DateTimeFormatPartTypes): string => {
    const part = parts.find((p) => p.type === type);
    if (part === undefined) throw new Error(`Intl gave no "${type}" for ${time}`);
    return part.value;
  };
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  return {
    year,
    month,
    day,
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    isoWeekday: isoWeekdayOf(year, month, day),
  };
}

/** 1 = Monday ... 7 = Sunday, for a calendar date. UTC is used only as a calendar here. */
function isoWeekdayOf(year: number, month: number, day: number): number {
  const jsDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0 = Sunday
  return jsDay === 0 ? 7 : jsDay;
}

export function toSydneyTime(time: EpochMs): SydneyTime {
  const p = localParts(time);
  const weekdayName = WEEKDAY_NAMES[p.isoWeekday - 1];
  const monthName = monthNameFormat.format(time);
  const hh = String(p.hour).padStart(2, "0");
  const mm = String(p.minute).padStart(2, "0");
  return {
    isoWeekday: p.isoWeekday,
    hour: p.hour,
    minute: p.minute,
    label: `${weekdayName} ${p.day} ${monthName} ${hh}:${mm}`,
  };
}

/** The Sydney calendar date of a moment, like "2026-12-16". It changes at Sydney midnight. */
export function sydneyDate(time: EpochMs): string {
  const p = localParts(time);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/**
 * The moment a Sydney wall-clock time happens.
 *
 * Start by pretending Sydney is on UTC, read that guess back as Sydney time, and
 * the gap between the two is Sydney's offset from UTC. Subtract it. Do it twice,
 * in case the offset at the guess differs from the offset at the answer.
 * (Sydney never changes its clocks at midnight on Monday, so the answer is never
 * ambiguous for rent.)
 */
function sydneyWallClockToEpoch(year: number, month: number, day: number, hour: number): EpochMs {
  const wanted = Date.UTC(year, month - 1, day, hour);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = localParts(guess);
    const readBack = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    const offset = readBack - guess;
    guess = wanted - offset;
  }
  return guess;
}

/**
 * The first rent deadline strictly after `time`.
 * Exactly at a deadline, the next one is a week later, so rent can't be due
 * twice at the same moment.
 */
export function nextRentDue(time: EpochMs): EpochMs {
  const { isoWeekday: dueWeekday, hour: dueHour } = DIALS.time.rentDue;
  const today = localParts(time);
  // Today's Sydney date, as a calendar date (UTC used only for date arithmetic).
  const todayDate = Date.UTC(today.year, today.month - 1, today.day);

  // Look at today and the next 7 days: the deadline is always among them.
  for (let daysAhead = 0; daysAhead <= 7; daysAhead++) {
    const date = new Date(todayDate + daysAhead * DAY_MS);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const day = date.getUTCDate();
    if (isoWeekdayOf(year, month, day) !== dueWeekday) continue;
    const deadline = sydneyWallClockToEpoch(year, month, day, dueHour);
    if (deadline > time) return deadline;
  }
  throw new Error(`No rent deadline found after ${time}`); // can't happen
}
