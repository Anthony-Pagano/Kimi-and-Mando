// Gets the videos he posts onto Instagram (docs/design/instagram.md,
// "Uploading"). Each one goes through the same steps: make it, store it online,
// have Instagram get it ready (a "container"), and publish it.
//
// What to upload isn't decided here. It's the list of videos that the saved
// world says are on their way up, so nothing else is ever touched, and starting
// the server again carries on. Each video has a folder with what's known about
// it in `progress.json`, written after every step, and once before publishing.
//
// Publishing is the one step that can't be taken back. If its answer gets lost,
// Instagram is asked what became of it before anything else is done, so a video
// never goes up twice, and he never hears that one failed when it's up.

import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { Instagram } from "@kimi-mando/agents";
import type { Draft } from "@kimi-mando/shared";
import { z } from "zod";
import { clearHalfMade, clock, type Make } from "../video-queue";
import { writeWhole } from "../write-whole";
import { InstagramError, type InstagramApi } from "./api";
import type { Login } from "./login";
import type { Storage } from "./storage";

export interface Uploader extends Instagram {
  /** The videos on their way up, as the world has them. Call it only once that world is saved. */
  send(goingUp: readonly Draft[]): void;
  /** Stops after the request it's in the middle of, and leaves the rest for next time. */
  stop(): Promise<void>;
}

/** How long things take or wait, in milliseconds (settings.ts). */
export interface UploaderTimes {
  /** Between asking whether Instagram has a video ready. */
  readonly statusEveryMs: number;
  /** After each failure in a row; the last is used from then on. */
  readonly waitsMs: readonly number[];
  /** A video that isn't up this long after he posted it is given back to him. */
  readonly giveUpMs: number;
  /** After this long, a container that wasn't published can't be any more. */
  readonly containerLifeMs: number;
  /** How long posting stays off after Instagram has blocked the account, unless something gets through before. */
  readonly blockedMs: number;
  /** Between checks that the login works. */
  readonly checkEveryMs: number;
  /** A video's files are cleared away this long after he posted it. */
  readonly keepMs: number;
  /** He can't post while the world is further behind the real time than this. */
  readonly caughtUpMs: number;
}

export interface UploaderOptions {
  readonly folder: string;
  readonly make: Make;
  readonly api: InstagramApi;
  readonly login: Login;
  readonly storage: Storage;
  readonly times: UploaderTimes;
  now(): number;
  say(line: string): void;
}

const progressSchema = z.object({
  failures: z.number(),
  nextTryAt: z.number(),
  /** Its name in the online storage, and whether it's there yet. */
  name: z.string(),
  stored: z.boolean(),
  container: z.string().nullable(),
  /** When publishing this container was first tried. Until that's settled, the video may already be up. */
  publishingSince: z.number().nullable(),
  /** How it ended. `post` is its id on Instagram, if that's known. */
  end: z.object({ how: z.enum(["up", "failed"]), at: z.number(), post: z.string().nullable() }).nullable(),
  /** Its files are gone. */
  cleared: z.boolean(),
});
type Progress = z.infer<typeof progressSchema>;

/** The clocks here and at Instagram can differ by this much. */
const CLOCKS_DIFFER_MS = 2 * 60_000;
const inWords = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export function openUploader({ folder, make, api, login, storage, times, now, say }: UploaderOptions): Uploader {
  const stopping = new AbortController();
  let wanted: readonly Draft[] = [];
  let loginWorks = false;
  let blockedUntil = 0;
  const said = new Set<string>();
  let wake = (): void => {};

  // What's on the disk: one folder a video, named by when he posted it.
  const pathOf = (id: string, file = ""): string => join(folder, id, file);
  const idOf = ({ postedAt }: Draft): string => String(postedAt);
  const read = (id: string): Progress => progressSchema.parse(JSON.parse(readFileSync(pathOf(id, "progress.json"), "utf8")));
  const write = (id: string, progress: Progress): Progress => {
    writeWhole(pathOf(id, "progress.json"), JSON.stringify(progress, null, 2));
    return progress;
  };
  const known = (): string[] => (existsSync(folder) ? readdirSync(folder).filter((id) => existsSync(pathOf(id, "progress.json"))) : []);

  /** Waits, unless it's stopped or (if it can be) woken first. */
  async function pause(ms: number, canWake = false): Promise<void> {
    const woken = new AbortController();
    if (canWake) wake = () => woken.abort();
    await sleep(ms, undefined, { signal: AbortSignal.any([stopping.signal, woken.signal]) }).catch(() => {});
  }

  /** A lasting problem is only said once, until something works again. */
  function sayTrouble(line: string): void {
    if (!said.has(line)) say(line);
    said.add(line);
  }
  function notice(error: unknown): void {
    if (error instanceof InstagramError && error.blocked) blockedUntil = now() + times.blockedMs;
  }

  /** The post that went up since then and isn't one of the others, or null. */
  async function findPost(since: number): Promise<string | null> {
    const others = new Set(known().map((id) => read(id).end?.post));
    return (await api.latest()).find(({ id, at }) => at >= since - CLOCKS_DIFFER_MS && !others.has(id))?.id ?? null;
  }

  function end(id: string, progress: Progress, how: "up" | "failed", post: string | null): void {
    write(id, { ...progress, end: { how, at: now(), post } });
    if (how === "up") {
      blockedUntil = 0;
      said.clear();
    }
    say(how === "up" ? `His video ${id} is up on Instagram.` : `His video ${id} couldn't go up in time: he has it back.`);
  }

  async function publish(id: string, progress: Progress, container: string): Promise<void> {
    const trying = write(id, { ...progress, publishingSince: progress.publishingSince ?? now() });
    end(id, trying, "up", await api.publish(container));
  }

  /** Takes a video as far as it can go now. Returns when it has ended or Instagram needs a moment; throws if a step fails. */
  async function advance(video: Draft): Promise<void> {
    const id = idOf(video);
    let progress = read(id);
    const { container, publishingSince } = progress;

    // First, what became of a publish whose answer was lost.
    if (container !== null && publishingSince !== null) {
      const status = now() - publishingSince > times.containerLifeMs ? "EXPIRED" : await api.status(container);
      if (status === "PUBLISHED") return end(id, progress, "up", await findPost(publishingSince).catch(() => null));
      if (status === "IN_PROGRESS") return;
      const post = await findPost(publishingSince);
      if (post !== null) return end(id, progress, "up", post);
      // The same container can't go up twice, so trying it again is safe.
      if (status === "FINISHED") return publish(id, progress, container);
      progress = write(id, { ...progress, container: null, publishingSince: null });
    }

    // Nothing is up, so here it can be given up on.
    if (now() - (video.postedAt ?? 0) >= times.giveUpMs) return end(id, progress, "failed", null);

    const file = pathOf(id, "video.mp4");
    if (!existsSync(file)) {
      clearHalfMade(pathOf(id));
      say(`Making his video ${id}, "${video.list.title}", for Instagram (this takes a while).`);
      await make({ list: pathOf(id, "list.json"), out: file, time: clock(video.filmedAt), mess: video.mess }, stopping.signal);
      return advance(video); // from the top: it may have taken hours
    }
    if (!progress.stored) {
      await storage.put(progress.name, file);
      progress = write(id, { ...progress, stored: true });
    }
    if (progress.container === null) {
      try {
        progress = write(id, { ...progress, container: await api.createReel({ videoUrl: storage.url(progress.name), caption: video.list.caption }) });
      } catch (error) {
        write(id, { ...progress, stored: false }); // it may be the stored video that's wrong
        throw error;
      }
    }
    if (progress.container === null) return;
    const status = await api.status(progress.container);
    if (status === "FINISHED") return publish(id, progress, progress.container);
    if (status === "IN_PROGRESS") return;
    if (status === "PUBLISHED") return end(id, progress, "up", null);
    write(id, { ...progress, container: null, stored: false });
    throw new Error("Instagram couldn't get it ready");
  }

  async function workOn(video: Draft): Promise<void> {
    const id = idOf(video);
    try {
      await advance(video);
      const progress = read(id);
      if (progress.end === null) write(id, { ...progress, nextTryAt: now() + times.statusEveryMs });
    } catch (error) {
      if (stopping.signal.aborted) return;
      notice(error);
      sayTrouble(`His video ${id} isn't up yet: ${inWords(error)}. It's tried again for up to a day.`);
      const progress = read(id);
      const wait = times.waitsMs[Math.min(progress.failures, times.waitsMs.length - 1)] ?? times.statusEveryMs;
      write(id, { ...progress, failures: progress.failures + 1, nextTryAt: now() + wait });
    }
  }

  /** The videos still to go up that were written down, oldest first, with when to go on with each. */
  function waiting(): { video: Draft; at: number }[] {
    return wanted.flatMap((video) => {
      if (!existsSync(pathOf(idOf(video), "progress.json"))) return [];
      const { end: ended, nextTryAt } = read(idOf(video));
      return ended === null ? [{ video, at: nextTryAt }] : [];
    });
  }

  /** One video at a time: making one keeps the whole computer busy. */
  async function upload(): Promise<void> {
    while (!stopping.signal.aborted) {
      try {
        const next = waiting().sort((a, b) => a.at - b.at)[0];
        if (next !== undefined && next.at <= now()) await workOn(next.video);
        else await pause(Math.min(next === undefined ? times.checkEveryMs : next.at - now(), times.checkEveryMs), true);
      } catch (error) {
        sayTrouble(`Couldn't go on with his videos: ${inWords(error)}`); // the disk, most likely
        await pause(times.checkEveryMs);
      }
    }
  }

  /** Clears away the files of videos from long enough ago. */
  async function clearOld(): Promise<void> {
    for (const id of known()) {
      const progress = read(id);
      if (progress.cleared || now() - Number(id) < times.keepMs || wanted.some((video) => idOf(video) === id)) continue;
      await storage.remove(progress.name);
      rmSync(pathOf(id, "video.mp4"), { force: true });
      write(id, { ...progress, cleared: true });
    }
  }

  async function watchLogin(): Promise<void> {
    while (!stopping.signal.aborted) {
      try {
        await login.renewIfDue(api.renew);
        const { username } = await api.me();
        if (!loginWorks) {
          said.clear();
          say(`Instagram works: his videos go up as @${username}.`);
        }
        loginWorks = true;
      } catch (error) {
        if (error instanceof InstagramError && error.blocked) loginWorks = false;
        sayTrouble(`Can't post to Instagram: ${inWords(error)}`);
      }
      await clearOld().catch((error: unknown) => sayTrouble(`Couldn't clear away his old videos: ${inWords(error)}`));
      await pause(times.checkEveryMs);
    }
  }

  const working = Promise.all([upload(), watchLogin()]);
  return {
    working: (worldTime) => loginWorks && now() >= blockedUntil && now() - worldTime <= times.caughtUpMs,
    outcome(video) {
      try {
        return read(idOf(video)).end?.how ?? null;
      } catch {
        return null; // not written down yet
      }
    },
    send(goingUp) {
      wanted = goingUp;
      for (const video of goingUp) {
        const id = idOf(video);
        if (existsSync(pathOf(id, "progress.json"))) continue;
        try {
          mkdirSync(pathOf(id), { recursive: true });
          writeWhole(pathOf(id, "list.json"), JSON.stringify(video.list, null, 2));
          write(id, { failures: 0, nextTryAt: now(), name: `${randomUUID()}.mp4`, stored: false, container: null, publishingSince: null, end: null, cleared: false });
        } catch (error) {
          sayTrouble(`Couldn't keep his video "${video.list.title}" to upload: ${inWords(error)}`); // tried again at the next step
        }
      }
      wake();
    },
    async stop() {
      stopping.abort();
      await working;
    },
  };
}
