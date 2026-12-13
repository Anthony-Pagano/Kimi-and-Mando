// The video worker: fetches the video that the site wants made, makes it, and
// sends it back (docs/hosting.md, "The video worker"). It runs on a computer
// with room for that, for as long as one video takes.

import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { videoWorkSchema, WORK_PATH, type VideoWork } from "@kimi-mando/shared";

export interface WorkerOptions {
  /** The site's address, "https://…". */
  readonly site: string;
  /** Shows the site that this is its worker. */
  readonly key: string;
  /** Makes the video, at `out`. */
  make(work: VideoWork, out: string): Promise<void>;
  readonly fetch: typeof fetch;
  /** How long to wait before each new try to reach the site. */
  readonly retryMs: readonly number[];
  say(line: string): void;
}

const inWords = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Makes one video, if there's one to make. Throws if the site can't be reached or doesn't want it. */
export async function workOnce({ site, key, make, fetch, retryMs, say }: WorkerOptions): Promise<"made" | "failed" | "nothing"> {
  const { origin, protocol, hostname } = new URL(site);
  // The key would be readable on the way.
  if (protocol !== "https:" && hostname !== "127.0.0.1" && hostname !== "localhost") throw new Error("The site's address has to start with https://.");
  const ask = (path: string, init: RequestInit = {}): Promise<Response> => fetch(`${origin}${WORK_PATH}${path}`, { ...init, headers: { authorization: `Bearer ${key}` } });

  /** Sends something until the site takes it. It may be starting again just now, and then it doesn't know about this video for a moment. */
  async function send(path: string, init: RequestInit): Promise<void> {
    for (let failed = 0; ; failed++) {
      const problem = await ask(path, init).then((answer) => (answer.ok ? null : `it said ${answer.status}`), inWords);
      if (problem === null) return;
      const wait = retryMs[failed];
      if (wait === undefined) throw new Error(`The site wouldn't take the video: ${problem}`);
      say(`The site didn't take it (${problem}). Trying again in ${wait / 1000} seconds.`);
      await sleep(wait);
    }
  }

  const answer = await ask("");
  if (answer.status === 204) return "nothing";
  if (!answer.ok) throw new Error(`The site said ${answer.status}. Is VIDEO_WORKER_KEY the same here as there?`);
  const work = videoWorkSchema.parse(await answer.json());

  const folder = await mkdtemp(join(tmpdir(), "video-work-"));
  try {
    const out = join(folder, "video.mp4");
    say(`Making "${work.list.title}".`);
    try {
      await make(work, out);
    } catch (error) {
      say(`Couldn't make it: ${inWords(error)}`);
      await send(`/${work.id}/failed`, { method: "POST", body: inWords(error) });
      return "failed";
    }
    await send(`/${work.id}`, { method: "PUT", body: await readFile(out) });
    say("Sent.");
    return "made";
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
