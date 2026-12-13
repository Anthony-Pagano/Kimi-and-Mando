// The videos he has posted, waiting to be made into real ones. A folder is the
// list: `<date>-<time>-<title>.json` is a video to make, and it's done once the
// `.mp4` is beside it. So a restart loses nothing, and each `.json` is also a
// shot list that `npm run video` can make by hand. Nothing here is sent anywhere.

import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { Draft } from "@kimi-mando/shared";
import { sydneyDate, toSydneyTime } from "@kimi-mando/sim";
import { z } from "zod";
import { SERVER_SETTINGS } from "./settings";
import { writeWhole } from "./write-whole";

/** One video to make: its shot list, where it goes, and the apartment as it was when he filmed it. */
export interface VideoJob {
  readonly list: string;
  readonly out: string;
  /** "15:30", in Sydney. */
  readonly time: string;
  readonly mess: number;
}

/** Makes one video, or throws why it couldn't. `stop` tells it to give up. */
export type Make = (job: VideoJob, stop: AbortSignal) => Promise<void>;

export interface VideoQueue {
  add(video: Draft): void;
  /** Once there's nothing left to make. */
  idle(): Promise<void>;
  /** Stops the one being made and leaves it, and the rest, for next time. */
  stop(): Promise<void>;
}

const FAILED = ".failed.json";
const sceneSchema = z.object({ filmedAt: z.number(), mess: z.number() });
const asName = (title: string): string =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-/, "").slice(0, SERVER_SETTINGS.video.nameMaxChars).replace(/-$/, "") || "video";
/** "15:30", in Sydney. */
export const clock = (at: number): string => {
  const { hour, minute } = toSydneyTime(at);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
};
const inWords = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** What a video that was stopped halfway leaves behind: the maker can't always clear up after itself. */
export function clearHalfMade(folder: string): void {
  for (const file of readdirSync(folder)) if (file.startsWith(".making-")) rmSync(join(folder, file), { recursive: true, force: true });
}

export function openVideoQueue({ folder, make, waitsMs, say }: { folder: string; make: Make; waitsMs: readonly number[]; say(line: string): void }): VideoQueue {
  const stopping = new AbortController();
  const failures = new Map<string, number>();
  let busy = false;
  let work = Promise.resolve();

  const path = (name: string, ending: string): string => join(folder, `${name}${ending}`);
  /** The names of the videos still to make, oldest first. */
  const waiting = (): string[] =>
    readdirSync(folder)
      .filter((file) => file.endsWith(".json") && !file.endsWith(FAILED))
      .map((file) => file.slice(0, -".json".length))
      .filter((name) => !existsSync(path(name, ".mp4")))
      .sort();

  async function makeOne(name: string): Promise<void> {
    const list = path(name, ".json");
    try {
      const { filmedAt, mess } = sceneSchema.parse(JSON.parse(readFileSync(list, "utf8")));
      say(`Making his video ${name} (this takes a while).`);
      await make({ list, out: path(name, ".mp4"), time: clock(filmedAt), mess }, stopping.signal);
      say(`His video is ready: ${path(name, ".mp4")}`);
    } catch (error) {
      if (stopping.signal.aborted) return;
      const failed = failures.get(name) ?? 0;
      failures.set(name, failed + 1);
      const wait = waitsMs[failed];
      say(`Couldn't make his video ${name}: ${inWords(error)} ${wait === undefined ? "It's set aside." : `Trying again in ${Math.round(wait / 60_000)} minutes.`}`);
      if (wait === undefined) renameSync(list, path(name, FAILED));
      else await sleep(wait, undefined, { signal: stopping.signal }).catch(() => {}); // stopping ends the wait
    } finally {
      clearHalfMade(folder);
    }
  }

  async function makeAll(): Promise<void> {
    try {
      clearHalfMade(folder);
      for (let name = waiting()[0]; name !== undefined && !stopping.signal.aborted; name = waiting()[0]) await makeOne(name);
    } catch (error) {
      say(`Stopped making his videos: ${inWords(error)}`);
    } finally {
      busy = false;
    }
  }
  function start(): void {
    if (busy || stopping.signal.aborted) return;
    busy = true;
    work = makeAll();
  }

  /** Where this video goes, or null if it's already there (a crash can repeat the last step). */
  function freeName(wanted: string, text: string): string | null {
    for (let n = 1; ; n++) {
      const name = n === 1 ? wanted : `${wanted}-${n}`;
      const taken = [".json", FAILED].map((ending) => path(name, ending)).find((file) => existsSync(file));
      if (taken === undefined) return name;
      if (readFileSync(taken, "utf8") === text) return null;
    }
  }

  if (existsSync(folder)) start();
  return {
    add({ filmedAt, mess, list }) {
      try {
        const text = JSON.stringify({ filmedAt, mess, ...list }, null, 2);
        const name = freeName(`${sydneyDate(filmedAt)}-${clock(filmedAt).replace(":", "")}-${asName(list.title)}`, text);
        if (name !== null) writeWhole(path(name, ".json"), text);
        start();
      } catch (error) {
        say(`Couldn't keep his video "${list.title}" to make: ${inWords(error)}`);
      }
    },
    idle: () => work,
    async stop() {
      stopping.abort();
      await work;
    },
  };
}
