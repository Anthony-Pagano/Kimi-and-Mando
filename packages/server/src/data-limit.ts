// How much data the site may still send today. The host charges for data, and
// it's the only cost there that grows with visitors. So there's an amount for
// the whole month, and each day gets an equal share of what's left of it:
// quiet days leave more for busy ones. Once today's share is used, new
// visitors are asked to come back tomorrow. The world itself goes on.
//
// The count is kept in a small file, so a restart doesn't begin the month
// again. It's written once a minute, so a crash loses a minute of it at most.

import { existsSync, readFileSync } from "node:fs";
import type { Server } from "node:http";
import type { Socket } from "node:net";
import { sydneyDate } from "@kimi-mando/sim";
import { writeWhole } from "./write-whole";

export interface DataPerMonth {
  /** What may be sent in a month. */
  readonly bytes: number;
  /** Each day gets at least this much, whatever the rest of the month used. */
  readonly leastPerDay: number;
  /** This much more than today's share is allowed for those who already have the page, to load the rest of it. */
  readonly finishBytes: number;
  /** How often the count is written down. */
  readonly saveMs: number;
}

export interface DataLimitOptions {
  /** Where the count is kept. */
  readonly path: string;
  readonly now: () => number;
  readonly log: (text: string) => void;
}

export interface DataLimit {
  /** Whether someone new may still open the page. */
  newVisitors(): boolean;
  /** Whether the page's other files, and the live world, may still be given out. */
  restOfPage(): boolean;
  /** Writes the count down. */
  save(): void;
}

/** A day in Sydney ("2026-12-16"), the bytes sent on it, and those sent earlier in its month. */
interface Count {
  readonly day: string;
  readonly before: number;
  readonly today: number;
}

/** Today's share: what's left of the month's data, divided by the days left in the month (today is one of them). */
export function allowanceFor(day: string, sentBefore: number, limit: Pick<DataPerMonth, "bytes" | "leastPerDay">): number {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate(); // "day 0" of the next month is the last of this one
  const daysLeft = daysInMonth - date + 1;
  return Math.max(limit.leastPerDay, (limit.bytes - sentBefore) / daysLeft);
}

const isAmount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** The count in the file, or null if there's none or it can't be used. */
function read(path: string, log: (text: string) => void): Count | null {
  if (!existsSync(path)) return null;
  try {
    const { day, before, today } = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    if (typeof day === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day) && isAmount(before) && isAmount(today)) return { day, before, today };
  } catch {
    // Not readable: the same as not usable.
  }
  log(`The count of this month's data at ${path} is damaged, so it starts again from 0.`);
  return null;
}

/** Counts everything `web` sends: the page and the live world both go through its connections. */
export function limitData(web: Server, limit: DataPerMonth, { path, now, log }: DataLimitOptions): DataLimit {
  let count: Count = read(path, log) ?? { day: sydneyDate(now()), before: 0, today: 0 };

  /** The open connections, with how much of what each has sent is in the count. */
  const open = new Map<Socket, number>();
  const add = (socket: Socket): void => {
    const counted = open.get(socket) ?? 0;
    open.set(socket, socket.bytesWritten);
    count = { ...count, today: count.today + socket.bytesWritten - counted };
  };
  web.on("connection", (socket) => {
    open.set(socket, 0);
    socket.once("close", () => {
      add(socket);
      open.delete(socket);
    });
  });

  /** The count up to now. A later day begins from 0, and so does a later month. Dates written like this sort by time. */
  function current(): Count {
    for (const socket of open.keys()) add(socket);
    const day = sydneyDate(now());
    if (day > count.day) {
      const sameMonth = day.slice(0, 7) === count.day.slice(0, 7);
      count = { day, before: sameMonth ? count.before + count.today : 0, today: 0 };
    }
    return count;
  }

  /** How much of today's share is left (below 0: it's gone). */
  const left = (): number => {
    const { day, before, today } = current();
    return allowanceFor(day, before, limit) - today;
  };

  return {
    newVisitors: () => left() > 0,
    restOfPage: () => left() + limit.finishBytes > 0,
    save: () => writeWhole(path, JSON.stringify(current())),
  };
}
