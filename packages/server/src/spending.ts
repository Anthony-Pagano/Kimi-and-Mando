// What the AI has cost today, against a daily limit. Once the limit is
// reached the world waits (pace.ts) until the next day in Sydney. So if
// something goes wrong with the server left alone, it can only cost so much.
//
// The count is kept in a small file: a server that keeps crashing and
// starting again would otherwise start from nothing each time.

import { existsSync, readFileSync } from "node:fs";
import { sydneyDate } from "@kimi-mando/sim";
import { writeWhole } from "./write-whole";

export interface Spending {
  /** Counts one reply: its price in dollars, or null if it came without one. */
  add(dollars: number | null): void;
  /** Dollars spent so far today. */
  today(): number;
  /** Whether today's limit is reached. */
  usedUp(): boolean;
}

export interface SpendingOptions {
  /** Where the count is kept. */
  readonly path: string;
  readonly dollarsPerDay: number;
  /** What a reply without a price counts as: more than a usual one, so the limit comes too early rather than never. */
  readonly assumedDollarsPerReply: number;
  now(): number;
}

/** A day in Sydney ("2026-12-16") and what was spent on it. */
interface DayCount {
  readonly day: string;
  readonly dollars: number;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** The count in the file, or null if there's none yet. A count that can't be read is an error, as taking it for 0 would lift the limit. */
function read(path: string): DayCount | null {
  if (!existsSync(path)) return null;
  const damaged = new Error(`The count of today's AI spending at ${path} is damaged. Delete that file to start the count from 0.`);
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw damaged;
  }
  if (!isObject(data)) throw damaged;
  const { day, dollars } = data;
  if (typeof day !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day)) throw damaged;
  if (typeof dollars !== "number" || !Number.isFinite(dollars) || dollars < 0) throw damaged;
  return { day, dollars };
}

export function openSpending(options: SpendingOptions): Spending {
  let count: DayCount = read(options.path) ?? { day: sydneyDate(options.now()), dollars: 0 };
  const save = () => writeWhole(options.path, JSON.stringify(count));
  // Written once before anything is spent. If it can't be (a full disk, or a
  // folder that belongs to someone else), the server stops here. Otherwise it
  // would stop after the first reply, start again without that reply in the
  // count, pay for another, and so on.
  try {
    save();
  } catch (error) {
    throw new Error(`Can't write the count of today's AI spending at ${options.path} (${error instanceof Error ? error.message : String(error)}). Without it there's no daily limit, so the server won't start.`);
  }

  /**
   * The count for today: from 0 once a later day has begun. Dates written
   * like this sort by time, and an earlier one (the computer's clock went
   * back) changes nothing.
   */
  function current(): DayCount {
    const day = sydneyDate(options.now());
    if (day > count.day) count = { day, dollars: 0 };
    return count;
  }

  return {
    add(dollars) {
      const { day, dollars: before } = current();
      count = { day, dollars: before + (dollars ?? options.assumedDollarsPerReply) };
      save();
    },
    today: () => current().dollars,
    usedUp: () => current().dollars >= options.dollarsPerDay,
  };
}
