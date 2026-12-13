// Has his videos made on another computer, the video worker: making one takes
// a big computer 10 to 20 minutes, and the one the world runs on is small
// (docs/hosting.md, "The video worker").
//
// The server only ever asks the worker's service to start it. The worker then
// comes here, with a key, for the video to make, and brings it back. So the
// service needs to know nothing about his videos, and any service can be used,
// or the author's own computer.
//
// Every start of a service costs something, so starts are counted: only so many
// a month, and only so many tries a video. The count is kept in a file, with the one
// being made, so a restart neither loses the count nor starts the worker twice.

import { createHash, timingSafeEqual } from "node:crypto";
import { closeSync, createWriteStream, existsSync, openSync, readFileSync, readSync, renameSync, rmSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { pipeline } from "node:stream/promises";
import { shotListSchema, WORK_PATH, type VideoWork } from "@kimi-mando/shared";
import { sydneyDate } from "@kimi-mando/sim";
import { z } from "zod";
import type { Make } from "./video-queue";
import { writeWhole } from "./write-whole";

export interface WorkerSettings {
  /** The most times it may be started in a month. */
  readonly perMonth: number;
  /** How often it's started for the same video, if making it fails. */
  readonly triesPerVideo: number;
  /** A video that isn't back this long after the start is given up on. */
  readonly longestMs: number;
  /** The same for a worker that looks for work by itself: the author's own computer, which may be off for a while. */
  readonly byItselfMs: number;
  /** The biggest video it may send. */
  readonly maxBytes: number;
  /** How long its service gets to answer. */
  readonly longestCallMs: number;
}

export interface WorkerOptions {
  /** What the worker has to show to be let in. */
  readonly key: string;
  /** The address that starts it, and its service's key. Null if it looks for work by itself. */
  readonly wake: { readonly url: string; readonly key: string } | null;
  /** Where the count is kept. */
  readonly path: string;
  readonly settings: WorkerSettings;
  now(): number;
}

export interface VideoWorker {
  readonly make: Make;
  /** Whether he can post another video, with this many still on their way up. */
  hasRoom(waiting: number): boolean;
  /** Answers the worker. False if the request isn't for it. */
  handle(request: IncomingMessage, response: ServerResponse): boolean;
}

/** The worker's keys, from the environment; null if there's no worker. Throws with the names of what's missing or wrong, never with a value. */
export function readWorkerKeys(env: Readonly<Record<string, string | undefined>>): Pick<WorkerOptions, "key" | "wake"> | null {
  const get = (name: string): string => (env[name] ?? "").trim();
  const [key, url, wakeKey] = [get("VIDEO_WORKER_KEY"), get("VIDEO_WORKER_WAKE_URL"), get("VIDEO_WORKER_WAKE_KEY")];
  if (key === "" && url === "" && wakeKey === "") return null;
  // It opens a door to the whole internet, so it can't be a word somebody might guess.
  if (key.length < SHORTEST_KEY) throw new Error(`VIDEO_WORKER_KEY has to be a random one of at least ${SHORTEST_KEY} characters.`);
  if ((url === "") !== (wakeKey === "")) throw new Error("VIDEO_WORKER_WAKE_URL and VIDEO_WORKER_WAKE_KEY go together: set both, or neither if the worker looks for work by itself.");
  if (url !== "" && !url.startsWith("https://")) throw new Error("VIDEO_WORKER_WAKE_URL has to start with https://.");
  return { key, wake: url === "" ? null : { url, key: wakeKey } };
}
const SHORTEST_KEY = 32;

const noteSchema = z.object({
  /** "2026-12", in Sydney, and how often the worker was started in it. */
  month: z.string(),
  starts: z.number(),
  /** The last video it was started for: how often, and when, if it may still be busy with it. */
  video: z.object({ id: z.string(), tries: z.number(), startedAt: z.number().nullable() }).nullable(),
});
type Note = z.infer<typeof noteSchema>;

/** The count in the file. One that can't be read is an error, as taking it for 0 would lift the limit. */
function readNote(path: string): Note | null {
  if (!existsSync(path)) return null;
  try {
    return noteSchema.parse(JSON.parse(readFileSync(path, "utf8")));
  } catch {
    throw new Error(`The count of videos made this month at ${path} is damaged. Delete that file to start the count from 0.`);
  }
}

const digest = (text: string): Buffer => createHash("sha256").update(text).digest();
/** Every MP4 file has "ftyp" at its start, after its first 4 bytes. */
function isVideo(path: string): boolean {
  const start = Buffer.alloc(8);
  const file = openSync(path, "r");
  readSync(file, start);
  closeSync(file);
  return start.subarray(4).toString() === "ftyp";
}
const MOST_OF_A_REASON = 500;

/** The video being made now, and how to tell whoever waits for it how it ended. */
interface Current {
  readonly work: VideoWork;
  readonly out: string;
  settle(problem: string | null): void;
}

export function openVideoWorker({ key, wake, path, settings, now }: WorkerOptions): VideoWorker {
  const { perMonth, triesPerVideo, longestMs, byItselfMs, maxBytes, longestCallMs } = settings;
  let saved = readNote(path);
  let current: Current | null = null;

  const month = (): string => sydneyDate(now()).slice(0, 7);
  /** The count as it is now: a new month begins from 0. */
  function note(): Note {
    if (saved === null) return { month: month(), starts: 0, video: null };
    return saved.month === month() ? saved : { ...saved, month: month(), starts: 0 };
  }
  function write(next: Note): void {
    writeWhole(path, JSON.stringify(next), { sure: true });
    saved = next;
  }

  /** Starts the worker for this video, unless it's already busy with it. Returns when to give up on it. */
  async function start(id: string): Promise<number> {
    if (wake === null) return now() + byItselfMs; // it comes by itself, and costs nothing
    const before = note();
    const same = before.video?.id === id ? before.video : null;
    if (same?.startedAt != null && now() - same.startedAt < longestMs) return same.startedAt + longestMs;
    if ((same?.tries ?? 0) >= triesPerVideo) throw new Error(`the video worker has tried it ${triesPerVideo} times already`);
    if (before.starts >= perMonth) throw new Error(`the video worker has made all it may this month (${perMonth})`);
    const startedAt = now();
    // Counted before it's asked: if the answer gets lost, it may have started.
    write({ ...before, starts: before.starts + 1, video: { id, tries: (same?.tries ?? 0) + 1, startedAt } });
    let answer: Response;
    try {
      answer = await fetch(wake.url, {
        method: "POST",
        headers: { authorization: `Bearer ${wake.key}`, "content-type": "application/json" },
        body: JSON.stringify({ payload: {} }),
        signal: AbortSignal.timeout(longestCallMs),
      });
      await answer.body?.cancel();
    } catch {
      return startedAt + longestMs; // it may have started; if not, the time runs out
    }
    if (!answer.ok) {
      write(before); // it said no, so nothing was started
      throw new Error(`Couldn't start the video worker: its service said ${answer.status}`);
    }
    return startedAt + longestMs;
  }

  const make: Make = async (job, stop) => {
    if (stop.aborted) throw new Error("it was stopped");
    if (current !== null) throw new Error("the video worker is busy with another one");
    const list = shotListSchema.parse(JSON.parse(readFileSync(job.list, "utf8")));
    const about = { list, time: job.time, mess: job.mess };
    const id = digest(JSON.stringify(about)).toString("hex").slice(0, 32);
    let settle: Current["settle"] = () => {};
    const made = new Promise<void>((resolve, reject) => {
      settle = (problem) => (problem === null ? resolve() : reject(new Error(problem)));
    });
    made.catch(() => {}); // it may end before it's waited for
    // It can be fetched from here on: the worker may be here before its service has answered.
    current = { work: { id, ...about }, out: job.out, settle };
    const stopped = (): void => settle("it was stopped");
    stop.addEventListener("abort", stopped, { once: true });
    let tooLong: NodeJS.Timeout | undefined;
    try {
      const until = await start(id);
      tooLong = setTimeout(() => {
        done(null);
        settle("the video worker took too long");
      }, until - now());
      await made;
    } finally {
      clearTimeout(tooLong);
      stop.removeEventListener("abort", stopped);
      current = null;
    }
  };

  /** The worker isn't busy any more: with this video's tries, or with none once it's made. */
  function done(madeId: string | null): void {
    const last = note();
    write({ ...last, video: madeId !== null || last.video === null ? null : { ...last.video, startedAt: null } });
  }

  const say = (response: ServerResponse, status: number, text: string): void =>
    void response.writeHead(status, { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff", connection: "close" }).end(`${text}\n`);

  /** Takes the finished video. It's only put in its place once it's whole. */
  async function take({ work, out, settle }: Current, request: IncomingMessage, response: ServerResponse): Promise<void> {
    const part = `${out}.part`;
    let bytes = 0;
    try {
      await pipeline(
        request,
        async function* (parts: AsyncIterable<Buffer>) {
          for await (const one of parts) {
            bytes += one.length;
            if (bytes > maxBytes) throw new Error("too big");
            yield one;
          }
        },
        createWriteStream(part),
      );
      if (!isVideo(part)) return say(response, 400, "That isn't a video.");
      if (current?.work.id !== work.id) return say(response, 404, "There's nothing here.");
      renameSync(part, out);
      done(work.id);
      say(response, 200, "Thanks.");
      settle(null);
    } catch {
      if (!response.destroyed) say(response, bytes > maxBytes ? 413 : 500, "That didn't work.");
    } finally {
      rmSync(part, { force: true });
    }
  }

  async function hearWhy({ settle }: Current, request: IncomingMessage, response: ServerResponse): Promise<void> {
    let why = "";
    for await (const part of request) if (why.length < MOST_OF_A_REASON) why += String(part);
    done(null);
    say(response, 200, "Thanks.");
    settle(`The video worker couldn't make it: ${why.slice(0, MOST_OF_A_REASON)}`);
  }

  const keyIs = digest(`Bearer ${key}`);
  const nothing = (response: ServerResponse): void => say(response, 404, "There's nothing here.");
  return {
    make,
    /** Each day adds its share of the month's, so they don't all go in its first days. */
    hasRoom(waiting) {
      if (wake === null) return true;
      const [year = 0, inMonth = 1, date = 1] = sydneyDate(now()).split("-").map(Number);
      const days = new Date(Date.UTC(year, inMonth, 0)).getUTCDate(); // "day 0" of the next month is the last of this one
      return note().starts + waiting < Math.ceil((perMonth * date) / days);
    },
    handle(request, response) {
      const address = (request.url ?? "").split("?")[0] ?? "";
      if (address !== WORK_PATH && !address.startsWith(`${WORK_PATH}/`)) return false;
      // Compared as digests, which are always as long as each other, and in the same time whatever is wrong with it.
      if (!timingSafeEqual(digest(request.headers.authorization ?? ""), keyIs)) nothing(response);
      else if (request.method === "GET" && address === WORK_PATH) {
        if (current === null) response.writeHead(204).end();
        else response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(current.work));
      } else if (current !== null && request.method === "PUT" && address === `${WORK_PATH}/${current.work.id}`) void take(current, request, response);
      else if (current !== null && request.method === "POST" && address === `${WORK_PATH}/${current.work.id}/failed`) {
        hearWhy(current, request, response).catch(() => response.destroy());
      } else nothing(response);
      return true;
    },
  };
}
