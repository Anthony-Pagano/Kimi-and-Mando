// Puts the parts together for a live game: the login, the storage, Instagram
// and the uploader. A practice game gets nothing, so it has no way to post.

import { join } from "node:path";
import type { WorldState } from "@kimi-mando/shared";
import type { SERVER_SETTINGS } from "../settings";
import type { Make } from "../video-queue";
import { createInstagramApi } from "./api";
import { openLogin } from "./login";
import { openNumbers, type Numbering } from "./numbers";
import type { Storage } from "./storage";
import { openUploader, type Uploader, type UploaderTimes } from "./uploader";

export interface OpenOptions {
  /** The saved world: videos already on their way up carry on at once. */
  readonly world: WorldState;
  /** The login's first token. Asked for only if it's a live game. */
  firstToken(): string;
  /** The account's number, if that token is from Facebook's side; otherwise null. */
  readonly account: string | null;
  /** Where Instagram fetches his videos. Only a live game has it. */
  readonly storage: Pick<Storage, "url" | "put" | "remove"> | null;
  /** Where files go: the folder the game is kept in. */
  readonly root: string;
  readonly settings: Omit<(typeof SERVER_SETTINGS)["instagram"], "times" | "baseUrl" | "facebookUrl" | "renewEveryMs"> & { readonly times: UploaderTimes; readonly baseUrl: string; readonly facebookUrl: string; readonly renewEveryMs: number };
  readonly make: Make;
  /** The line put under every caption, after his own words (caption.ts). */
  readonly captionEnd: string;
  say(line: string): void;
}

/** All that a live game has to do with Instagram: putting his videos up, and reading how they do. */
export type LiveInstagram = Omit<Uploader, "postOf"> & Numbering;

/** Saves the game, and only then passes on what's on its way up: a video never goes up that the saved game doesn't know about. And which ones are up, to read their numbers. */
export function saveThenSend(save: () => void, { content }: WorldState, instagram: Pick<LiveInstagram, "send" | "watch"> | null): void {
  save();
  instagram?.send(content.live?.goingUp ?? []);
  instagram?.watch(content.posted);
}

/** Instagram can't renew a key from Facebook's side. */
const NEVER = Infinity;

export function openInstagram({ world, firstToken, account, storage, root, settings, captionEnd, make, say }: OpenOptions): LiveInstagram | null {
  const { live } = world.content;
  if (live === null) return null;
  if (storage === null) throw new Error("A live game needs somewhere for his videos to wait for Instagram.");
  const { version, longestCallMs, renewEveryMs, numbersEveryMs, times } = settings;
  const now = (): number => Date.now();
  const login = openLogin({ path: join(root, settings.loginPath), firstToken: firstToken(), renewEveryMs: account === null ? renewEveryMs : NEVER, now });
  const api = createInstagramApi({ baseUrl: account === null ? settings.baseUrl : settings.facebookUrl, version, longestCallMs, account, token: login.token });
  const uploader = openUploader({
    folder: join(root, settings.folder),
    make,
    api,
    login,
    storage,
    times,
    captionEnd,
    now,
    say,
  });
  const numbers = openNumbers({ api, postOf: uploader.postOf, everyMs: numbersEveryMs, now, say });
  uploader.send(live.goingUp);
  numbers.watch(world.content.posted);
  const { postOf: _, ...uploading } = uploader;
  return { ...uploading, ...numbers, stop: async () => void (await Promise.all([uploader.stop(), numbers.stop()])) };
}
