// Reads how his videos are doing on Instagram, about every hour (docs/design/
// instagram.md, "Real numbers in his world"). Only the views and likes: never
// what anybody wrote. The numbers are kept in memory, as Instagram gives them
// again after a restart.
//
// "It has no numbers" and "there was no answer" are kept apart. After a week
// without numbers a video counts as dead, so a bad connection or a missing
// permission must never look like that. Nor does it stop him from posting:
// putting videos up is a separate thing (uploader.ts).

import { setTimeout as sleep } from "node:timers/promises";
import type { PostedVideo } from "@kimi-mando/shared";
import type { Numbers } from "@kimi-mando/sim";
import { inWords } from "../in-words";
import type { InstagramApi } from "./api";

/** A video that's up, named by when he posted it. */
export type UpVideo = Pick<PostedVideo, "postedAt">;

export interface Numbering {
  /** The videos to keep reading. A new one is asked about straight away. */
  watch(videos: readonly UpVideo[]): void;
  /** Its latest numbers, or null if they haven't been read yet. */
  numbers(video: UpVideo): Numbers | null;
  /** Stops once the request it's in the middle of is done. */
  stop(): Promise<void>;
}

export interface NumbersOptions {
  readonly api: Pick<InstagramApi, "numbers">;
  /** Its post on Instagram, or null if there isn't one (uploader.ts). Throws if that can't be found out now. */
  postOf(video: UpVideo): Promise<string | null>;
  readonly everyMs: number;
  now(): number;
  say(line: string): void;
}

const NONE = { views: null, likes: null };

export function openNumbers({ api, postOf, everyMs, now, say }: NumbersOptions): Numbering {
  const stopping = new AbortController();
  let woken = new AbortController();
  let watched: readonly UpVideo[] = [];
  const known = new Map<number, Numbers>();
  /** The trouble already said, until all of them can be read again. */
  const said = new Set<string>();

  async function readAll(): Promise<void> {
    let trouble = false;
    for (const video of watched) {
      if (stopping.signal.aborted) return;
      try {
        const post = await postOf(video);
        const found = post === null ? NONE : await api.numbers(post);
        known.set(video.postedAt, { ...found, at: now() });
      } catch (error) {
        trouble = true;
        const line = `Couldn't read how his videos are doing: ${inWords(error)}`;
        if (!said.has(line)) say(line);
        said.add(line);
      }
    }
    if (!trouble) said.clear();
  }

  async function keepReading(): Promise<void> {
    while (!stopping.signal.aborted) {
      woken = new AbortController();
      await readAll();
      await sleep(everyMs, undefined, { signal: AbortSignal.any([stopping.signal, woken.signal]) }).catch(() => {}); // or until it's stopped or woken
    }
  }

  const reading = keepReading();
  return {
    watch(videos) {
      const hasNew = videos.some(({ postedAt }) => !watched.some((video) => video.postedAt === postedAt));
      watched = videos;
      for (const postedAt of known.keys()) if (!videos.some((video) => video.postedAt === postedAt)) known.delete(postedAt);
      if (hasNew) woken.abort();
    },
    numbers: ({ postedAt }) => known.get(postedAt) ?? null,
    async stop() {
      stopping.abort();
      await reading;
    },
  };
}
