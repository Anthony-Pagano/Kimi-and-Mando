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
// Instagram is asked what became of it before anything else is done, and until
// that's known no other video is worked on. So a new post on the account can
// only be that video: it never goes up twice, and he never hears that one
// failed when it's up. (A post made by hand at that very moment could be taken
// for it: the account is his alone.)

import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { Instagram } from "@kimi-mando/agents";
import type { Draft } from "@kimi-mando/shared";
import { z } from "zod";
import { inWords } from "../in-words";
import { clearHalfMade, clock, type Make } from "../video-queue";
import { writeWhole } from "../write-whole";
import { InstagramError, type InstagramApi } from "./api";
import { withEnd } from "./caption";
import type { Login } from "./login";
import type { UpVideo } from "./numbers";
import type { Storage } from "./storage";

export interface Uploader extends Omit<Instagram, "numbers"> {
  /** The videos on their way up, as the world has them. Call it only once that world is saved. */
  send(goingUp: readonly Draft[]): void;
  /** The post of a video that's up, or null if it isn't there, or could be more than one. Throws if Instagram can't say now. */
  postOf(video: UpVideo): Promise<string | null>;
  /** Stops once the request it's in the middle of is done, and leaves the rest for next time. */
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
  /** Between checks that Instagram works, and between them while it doesn't. */
  readonly checkEveryMs: number;
  readonly checkAgainMs: number;
  /** A video's files are cleared away this long after he posted it. */
  readonly keepMs: number;
  /** He can't post while the world is further behind the real time than this. */
  readonly caughtUpMs: number;
  /** How far apart the clocks here and at Instagram can be. */
  readonly clocksDifferMs: number;
}

export interface UploaderOptions {
  readonly folder: string;
  readonly make: Make;
  readonly api: InstagramApi;
  readonly login: Login;
  readonly storage: Pick<Storage, "url" | "put" | "remove">;
  readonly times: UploaderTimes;
  /** The line put under every caption on Instagram, after his own words (caption.ts); "" for none. */
  readonly captionEnd: string;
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

export function openUploader({ folder, make, api, login, storage, times, captionEnd, now, say }: UploaderOptions): Uploader {
  const stopping = new AbortController();
  let wanted: readonly Draft[] = [];
  let loginWorks = false;
  let blockedUntil = 0;
  let followers: number | null = null;
  const said = new Set<string>();
  let wake = (): void => {};
  /** The video being made, and how to stop that. One at a time: making one keeps the whole computer busy. */
  let making: { readonly id: string; readonly giveUp: AbortController; readonly over: Promise<void> } | null = null;
  /** What went wrong the last time a video was made, until it's dealt with. */
  const notMade = new Map<string, unknown>();
  /** Videos whose making has just ended, one way or the other: looked at next, whatever time they were waiting for. */
  const justEnded = new Set<string>();

  // What's on the disk: one folder a video, named by when he posted it.
  const pathOf = (id: string, file = ""): string => join(folder, id, file);
  const idOf = ({ postedAt }: Pick<Draft, "postedAt">): string => String(postedAt);
  /** What's known about a video; null if nothing is, or the file is damaged. */
  const look = (id: string): Progress | null => {
    try {
      return progressSchema.parse(JSON.parse(readFileSync(pathOf(id, "progress.json"), "utf8")));
    } catch {
      return null;
    }
  };
  const read = (id: string): Progress => {
    const progress = look(id);
    if (progress === null) throw new Error(`nothing is known about video ${id}`);
    return progress;
  };
  const write = (id: string, progress: Progress): Progress => {
    writeWhole(pathOf(id, "progress.json"), JSON.stringify(progress, null, 2), { sure: true });
    return progress;
  };
  const known = (): { id: string; progress: Progress }[] =>
    (existsSync(folder) ? readdirSync(folder) : []).flatMap((id) => {
      const progress = look(id);
      return progress === null ? [] : [{ id, progress }];
    });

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

  /** The posts that went up between then and then and aren't one of his other videos, newest first. */
  async function findPosts(since: number, until = Infinity): Promise<string[]> {
    const others = new Set(known().map(({ progress }) => progress.end?.post));
    const { clocksDifferMs } = times;
    return (await api.latest()).filter(({ id, at }) => at >= since - clocksDifferMs && at <= until + clocksDifferMs && !others.has(id)).map(({ id }) => id);
  }
  /** The post that went up since then and isn't one of the others, or null. */
  const findPost = async (since: number): Promise<string | null> => (await findPosts(since))[0] ?? null;

  /** Which post a video is. If Instagram's answer was lost when it went up, it's looked up now, and remembered. */
  async function postOf(video: UpVideo): Promise<string | null> {
    const id = idOf(video);
    const before = look(id);
    if (before?.end?.how !== "up") return null;
    if (before.end.post !== null) return before.end.post;
    const [post, ...more] = await findPosts(before.publishingSince ?? video.postedAt, before.end.at);
    if (post === undefined || more.length > 0) return null; // better no numbers than another video's
    const progress = read(id); // as it is now: it may have been cleared away meanwhile
    if (progress.end !== null) write(id, { ...progress, end: { ...progress.end, post } });
    return post;
  }

  function end(id: string, progress: Progress, how: "up" | "failed", post: string | null): void {
    if (making?.id === id) making.giveUp.abort();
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

  /** Makes a video while the others go on: it can take hours, or a day if the computer that makes it is off. */
  function startMaking(video: Draft): void {
    const id = idOf(video);
    const giveUp = new AbortController();
    const stop = AbortSignal.any([stopping.signal, giveUp.signal]);
    const run = async (): Promise<void> => {
      try {
        clearHalfMade(pathOf(id));
        say(`Making his video ${id}, "${video.list.title}", for Instagram (this takes a while).`);
        await make({ list: pathOf(id, "list.json"), out: pathOf(id, "video.mp4"), time: clock(video.filmedAt), mess: video.mess }, stop);
      } catch (error) {
        if (!stop.aborted) notMade.set(id, error);
      }
      making = null;
      justEnded.add(id);
      wake();
    };
    // In a moment and not at once, so `making` is set before it can be over.
    making = { id, giveUp, over: Promise.resolve().then(run) };
  }

  /** Takes a video as far as it can go now. Returns when it has ended, or is being made, or Instagram needs a moment; throws if a step fails. */
  async function advance(video: Draft): Promise<void> {
    const id = idOf(video);
    let progress = read(id);
    const { container, publishingSince } = progress;
    const carryOn = (): void => stopping.signal.throwIfAborted();

    // First, what became of a publish whose answer was lost.
    if (publishingSince !== null) {
      const gone = container === null || now() - publishingSince > times.containerLifeMs;
      const status = gone ? "EXPIRED" : await api.status(container);
      carryOn();
      if (status === "PUBLISHED") return end(id, progress, "up", await findPost(publishingSince).catch(() => null));
      if (status === "IN_PROGRESS") return;
      const post = await findPost(publishingSince);
      if (post !== null) return end(id, progress, "up", post);
      // The same container can't go up twice, so trying it again is safe.
      if (status === "FINISHED" && container !== null) return publish(id, progress, container);
      progress = write(id, { ...progress, container: null, publishingSince: null });
    }

    // Nothing is up, so here it can be given up on.
    if (now() - (video.postedAt ?? 0) >= times.giveUpMs) return end(id, progress, "failed", null);

    const file = pathOf(id, "video.mp4");
    if (!existsSync(file)) {
      const problem = notMade.get(id);
      notMade.delete(id);
      if (problem !== undefined) throw problem;
      if (making === null) startMaking(video);
      return;
    }
    if (!progress.stored) {
      await storage.put(progress.name, file);
      progress = write(id, { ...progress, stored: true });
      carryOn();
    }
    if (progress.container === null) {
      try {
        progress = write(id, { ...progress, container: await api.createReel({ videoUrl: storage.url(progress.name), caption: withEnd(video.list.caption, captionEnd) }) });
      } catch (error) {
        write(id, { ...progress, stored: false }); // it may be the stored video that's wrong
        throw error;
      }
      carryOn();
    }
    if (progress.container === null) return;
    const status = await api.status(progress.container);
    carryOn();
    if (status === "FINISHED") return publish(id, progress, progress.container);
    if (status === "IN_PROGRESS") return;
    if (status === "PUBLISHED") return end(id, progress, "up", null);
    write(id, { ...progress, container: null, stored: false });
    throw new Error("Instagram couldn't get it ready");
  }

  async function workOn(video: Draft): Promise<void> {
    const id = idOf(video);
    justEnded.delete(id);
    try {
      await advance(video);
      const progress = read(id);
      if (progress.end === null) write(id, { ...progress, nextTryAt: now() + times.statusEveryMs });
    } catch (error) {
      if (stopping.signal.aborted) return;
      notice(error);
      sayTrouble(`His video ${id} isn't up yet (${inWords(error)}). It's tried again for up to a day.`);
      const progress = read(id);
      const wait = times.waitsMs[Math.min(progress.failures, times.waitsMs.length - 1)] ?? times.statusEveryMs;
      write(id, { ...progress, failures: progress.failures + 1, nextTryAt: now() + wait });
    }
  }

  /** The videos to go on with, and when. Only the one that may already be up, if there is one. */
  function waiting(): { video: Draft; at: number }[] {
    const left = wanted.flatMap((video) => {
      const progress = look(idOf(video));
      return progress === null || progress.end !== null ? [] : [{ video, at: justEnded.has(idOf(video)) ? 0 : progress.nextTryAt, unsettled: progress.publishingSince !== null }];
    });
    const unsettled = left.filter((video) => video.unsettled);
    return unsettled.length > 0 ? unsettled : left;
  }

  async function upload(): Promise<void> {
    while (!stopping.signal.aborted) {
      try {
        const next = waiting().sort((a, b) => a.at - b.at)[0];
        if (next !== undefined && next.at <= now()) {
          await workOn(next.video);
          await new Promise((resume) => setImmediate(resume)); // the world gets its turn, however much there is to do
        }
        else await pause(Math.min(next === undefined ? times.checkEveryMs : next.at - now(), times.checkEveryMs), true);
      } catch (error) {
        sayTrouble(`Couldn't go on with his videos: ${inWords(error)}`); // the disk, most likely
        await pause(times.checkEveryMs);
      }
    }
  }

  /** Clears away the files of videos from long enough ago. */
  async function clearOld(): Promise<void> {
    for (const { id, progress } of known()) {
      if (progress.cleared || now() - Number(id) < times.keepMs || wanted.some((video) => idOf(video) === id)) continue;
      await storage.remove(progress.name);
      rmSync(pathOf(id, "video.mp4"), { force: true });
      write(id, { ...progress, cleared: true });
    }
  }

  async function watchLogin(): Promise<void> {
    while (!stopping.signal.aborted) {
      try {
        // Failing to renew it isn't the end of it: there are weeks left to try again.
        await login.renewIfDue(api.renew).catch((error: unknown) => sayTrouble(`Couldn't renew the login: ${inWords(error)}`));
        const { username, followers: found } = await api.me();
        followers = found ?? followers;
        if (!loginWorks) {
          said.clear();
          say(`Instagram works: his videos go up as @${username}.`);
        }
        loginWorks = true;
      } catch (error) {
        loginWorks = false;
        sayTrouble(`Can't post to Instagram: ${inWords(error)}`);
      }
      await clearOld().catch((error: unknown) => sayTrouble(`Couldn't clear away his old videos: ${inWords(error)}`));
      await pause(loginWorks ? times.checkEveryMs : times.checkAgainMs);
    }
  }

  const working = Promise.all([upload(), watchLogin()]);
  return {
    working: (worldTime) => loginWorks && now() >= blockedUntil && now() - worldTime <= times.caughtUpMs,
    outcome: (video) => look(idOf(video))?.end?.how ?? null,
    wentUpAt(video) {
      const end = look(idOf(video))?.end;
      return end?.how === "up" ? end.at : null;
    },
    followers: () => followers,
    postOf,
    send(goingUp) {
      wanted = goingUp;
      for (const video of goingUp) {
        const id = idOf(video);
        if (look(id) !== null) continue;
        // If the note about it is damaged, it may be up already: that's settled first.
        const publishingSince = existsSync(pathOf(id, "progress.json")) ? Number(id) : null;
        try {
          mkdirSync(pathOf(id), { recursive: true });
          writeWhole(pathOf(id, "list.json"), JSON.stringify(video.list, null, 2));
          write(id, { failures: 0, nextTryAt: now(), name: `${randomUUID()}.mp4`, stored: false, container: null, publishingSince, end: null, cleared: false });
        } catch (error) {
          sayTrouble(`Couldn't keep his video "${video.list.title}" to upload: ${inWords(error)}`); // tried again at the next step
        }
      }
      wake();
    },
    async stop() {
      stopping.abort();
      await working;
      await making?.over;
    },
  };
}
