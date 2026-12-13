// Puts the parts together for a live game: the login, the storage, Instagram
// and the uploader. A practice game gets nothing, so it has no way to post.

import { join } from "node:path";
import type { WorldState } from "@kimi-mando/shared";
import type { SERVER_SETTINGS } from "../settings";
import type { Make } from "../video-queue";
import { createInstagramApi } from "./api";
import { openLogin } from "./login";
import type { InstagramKeys } from "./mode";
import { createStorage } from "./storage";
import { openUploader, type Uploader, type UploaderTimes } from "./uploader";

export interface OpenOptions {
  /** The saved world: videos already on their way up carry on at once. */
  readonly world: WorldState;
  /** Asked for only if it's a live game. */
  keys(): InstagramKeys;
  /** Where files go: the folder the game is kept in. */
  readonly root: string;
  readonly settings: Omit<(typeof SERVER_SETTINGS)["instagram"], "times" | "baseUrl"> & { readonly times: UploaderTimes; readonly baseUrl: string };
  readonly make: Make;
  say(line: string): void;
}

/** Saves the game, and only then passes on what's on its way up: a video never goes up that the saved game doesn't know about. */
export function saveThenSend(save: () => void, world: WorldState, uploader: Pick<Uploader, "send"> | null): void {
  save();
  uploader?.send(world.content.live?.goingUp ?? []);
}

export function openInstagram({ world, keys, root, settings, make, say }: OpenOptions): Uploader | null {
  const { live } = world.content;
  if (live === null) return null;
  const { firstToken, ...storageKeys } = keys();
  const { baseUrl, version, longestCallMs, renewEveryMs, times } = settings;
  const now = (): number => Date.now();
  const login = openLogin({ path: join(root, settings.loginPath), firstToken, renewEveryMs, now });
  const uploader = openUploader({
    folder: join(root, settings.folder),
    make,
    api: createInstagramApi({ baseUrl, version, longestCallMs, token: login.token }),
    login,
    storage: createStorage({ ...storageKeys, longestCallMs }),
    times,
    now,
    say,
  });
  uploader.send(live.goingUp);
  return uploader;
}
