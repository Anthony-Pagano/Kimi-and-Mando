// How many web searches there have been this month, against a monthly limit
// that stays under what the search service gives for free. Once it's reached,
// Mando can't look anything up until the next month begins in Sydney.
//
// Kept in a small file, for the same reason as the day's spending (spending.ts).

import { existsSync, readFileSync } from "node:fs";
import { sydneyDate } from "@kimi-mando/sim";
import { writeWhole } from "./write-whole";

export interface Searches {
  /** Whether there are any left this month. */
  left(): boolean;
  /** Counts one search. */
  add(): void;
  thisMonth(): number;
}

export interface SearchesOptions {
  /** Where the count is kept. */
  readonly path: string;
  readonly perMonth: number;
  now(): number;
}

/** A month in Sydney ("2026-12") and how many searches there were in it. */
interface MonthCount {
  readonly month: string;
  readonly count: number;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** The count in the file, or null if there's none yet. A count that can't be read is an error, as taking it for 0 would lift the limit. */
function read(path: string): MonthCount | null {
  if (!existsSync(path)) return null;
  const damaged = new Error(`The count of this month's web searches at ${path} is damaged. Delete that file to start the count from 0.`);
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw damaged;
  }
  if (!isObject(data)) throw damaged;
  const { month, count } = data;
  if (typeof month !== "string" || !/^[0-9]{4}-[0-9]{2}$/.test(month)) throw damaged;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) throw damaged;
  return { month, count };
}

export function openSearches(options: SearchesOptions): Searches {
  const monthNow = () => sydneyDate(options.now()).slice(0, "2026-12".length);
  let kept: MonthCount = read(options.path) ?? { month: monthNow(), count: 0 };
  const save = () => writeWhole(options.path, JSON.stringify(kept));
  // Written once before the first search, so a disk that can't be written to is found out now.
  try {
    save();
  } catch (error) {
    throw new Error(`Can't write the count of this month's web searches at ${options.path} (${error instanceof Error ? error.message : String(error)}). Without it there's no monthly limit.`);
  }

  /** The count for this month: from 0 once a later one has begun. An earlier one (the computer's clock went back) changes nothing. */
  function current(): MonthCount {
    const month = monthNow();
    if (month > kept.month) kept = { month, count: 0 };
    return kept;
  }

  return {
    left: () => current().count < options.perMonth,
    add() {
      const { month, count } = current();
      kept = { month, count: count + 1 };
      save();
    },
    thisMonth: () => current().count,
  };
}

/** The same, or null if the count can't be read or written: then there's no search, and the rest of the game goes on. */
export function searchesOrNone(options: SearchesOptions, log: (line: string) => void): Searches | null {
  try {
    return openSearches(options);
  } catch (error) {
    log(error instanceof Error ? error.message : String(error));
    return null;
  }
}
