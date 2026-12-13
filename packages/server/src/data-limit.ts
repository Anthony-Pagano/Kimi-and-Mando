// How much data the site has sent today, against a daily limit. The host
// charges for data, and it's the only cost there that grows with visitors.
// Once the limit is reached, new visitors are asked to come back tomorrow,
// and the world itself goes on.
//
// The count is in memory only, so a restart starts it again from 0. That's
// good enough: nothing a visitor can do restarts the server.

import type { Server } from "node:http";
import type { Socket } from "node:net";
import { sydneyDate } from "@kimi-mando/sim";

export interface DataPerDay {
  /** After this much, no new visitors. */
  readonly bytes: number;
  /** This much more is allowed for those who already have the page, to load the rest of it. */
  readonly finishBytes: number;
}

export interface DataLimit {
  /** Whether someone new may still open the page. */
  newVisitors(): boolean;
  /** Whether the page's other files, and the live world, may still be given out. */
  restOfPage(): boolean;
}

/** Counts everything `web` sends: the page and the live world both go through its connections. */
export function limitData(web: Server, limit: DataPerDay, now: () => number): DataLimit {
  const open = new Set<Socket>();
  /** Sent on connections that have ended. */
  let ended = 0;
  web.on("connection", (socket) => {
    open.add(socket);
    socket.once("close", () => {
      open.delete(socket);
      ended += socket.bytesWritten;
    });
  });

  /** Everything sent since the server started. */
  const total = (): number => {
    let sum = ended;
    for (const socket of open) sum += socket.bytesWritten;
    return sum;
  };

  let day = sydneyDate(now());
  /** What the total was when today began. */
  let before = 0;
  const today = (): number => {
    const date = sydneyDate(now());
    if (date > day) {
      day = date;
      before = total();
    }
    return total() - before;
  };

  return {
    newVisitors: () => today() < limit.bytes,
    restOfPage: () => today() < limit.bytes + limit.finishBytes,
  };
}
