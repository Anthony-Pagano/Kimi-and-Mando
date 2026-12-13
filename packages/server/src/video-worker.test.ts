import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { videoWorkSchema, type VideoWork } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT } from "./test-helpers/with-draft";
import { openVideoWorker, readWorkerKeys, type VideoWorker } from "./video-worker";

const KEY = "the-worker-key-for-this-test";
const VIDEO = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(200_000, 7)]);
const NOON = Date.parse("2026-12-14T12:00:00+11:00");
const DAY = 24 * 60 * 60_000;

let folder: string;
let now: number;
/** What the service that runs the worker was asked, and what it answers. */
let woken: { authorization: string | undefined; body: string }[];
let wakeStatus: number;
let web: Server;
let address: string;
let worker: VideoWorker;

const open = (change: { perMonth?: number; longestMs?: number; byItselfMs?: number; wake?: null } = {}): VideoWorker =>
  openVideoWorker({
    key: KEY,
    wake: change.wake === null ? null : { url: `${address}/wake`, key: "wake-key" },
    path: join(folder, "worker.json"),
    settings: { perMonth: change.perMonth ?? 60, triesPerVideo: 2, longestMs: change.longestMs ?? 60_000, byItselfMs: change.byItselfMs ?? 60_000, maxBytes: 1_000_000, longestCallMs: 1000 },
    now: () => now,
  });

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "worker-"));
  now = NOON;
  woken = [];
  wakeStatus = 200;
  web = createServer((request, response) => {
    if (worker.handle(request, response)) return;
    if (request.url !== "/wake") return void response.writeHead(404).end();
    let body = "";
    request.on("data", (part) => (body += String(part)));
    request.on("end", () => {
      woken.push({ authorization: request.headers.authorization, body });
      response.writeHead(wakeStatus).end("secret details");
    });
  });
  await new Promise<void>((done) => web.listen(0, "127.0.0.1", done));
  address = `http://127.0.0.1:${(web.address() as AddressInfo).port}`;
  worker = open();
});
afterEach(() => {
  web.closeAllConnections();
  web.close();
});

const ask = (path = "", init: RequestInit = {}, key: string | null = KEY) =>
  fetch(`${address}/work${path}`, { ...init, headers: key === null ? {} : { authorization: `Bearer ${key}` } });

/** Starts making a video, as the uploader does. */
function make(name = "a", title = DRAFT.list.title, stop = new AbortController()) {
  const list = join(folder, `${name}.json`);
  const out = join(folder, `${name}.mp4`);
  writeFileSync(list, JSON.stringify({ ...DRAFT.list, title }));
  let ended: string | null = null;
  const done = worker.make({ list, out, time: "15:30", mess: 20 }, stop.signal).then(
    () => (ended = "made"),
    (error: Error) => (ended = error.message),
  );
  return { out, done, stop, ended: () => ended };
}
/** Checks how often the service was asked to start it. The worker can be here before that has arrived. */
const wakes = (times: number) => vi.waitFor(() => expect(woken).toHaveLength(times));
/** The job, once there is one. */
async function job(): Promise<VideoWork> {
  for (;;) {
    const answer = await ask();
    if (answer.status === 200) return videoWorkSchema.parse(await answer.json());
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

describe("the video worker, as the server sees it", () => {
  it("wakes it once, gives it the video to make, and keeps what it sends back", async () => {
    const video = make();
    const work = await job();
    expect(work).toMatchObject({ list: DRAFT.list, time: "15:30", mess: 20 });
    expect((await ask(`/${work.id}`, { method: "PUT", body: VIDEO })).status).toBe(200);
    expect(await video.done).toBe("made");
    expect(readFileSync(video.out).equals(VIDEO)).toBe(true);
    await wakes(1);
    expect(woken).toEqual([{ authorization: "Bearer wake-key", body: JSON.stringify({ payload: {} }) }]);
    expect((await ask()).status).toBe(204);
  });

  it("answers nobody without the key, the same as a page that isn't there", async () => {
    const video = make();
    const { id } = await job();
    for (const key of [null, "", "wrong", `${KEY}x`]) {
      for (const [path, method] of [["", "GET"], [`/${id}`, "PUT"], [`/${id}/failed`, "POST"]] as const) {
        const answer = await ask(path, { method, ...(method === "GET" ? {} : { body: VIDEO }) }, key);
        expect([answer.status, await answer.text()]).toEqual([404, "There's nothing here.\n"]);
      }
    }
    expect(video.ended()).toBeNull();
    expect(existsSync(video.out)).toBe(false);
    video.stop.abort();
    await video.done;
  });

  it("takes only a whole video, not too big, and only the one it asked for", async () => {
    const video = make();
    const { id } = await job();
    expect((await ask(`/${"0".repeat(32)}`, { method: "PUT", body: VIDEO })).status).toBe(404);
    expect((await ask("/../../game.json", { method: "PUT", body: VIDEO })).status).toBe(404);
    expect((await ask(`/${id}`, { method: "PUT", body: "<html>not a video</html>" })).status).toBe(400);
    const tooBig = await ask(`/${id}`, { method: "PUT", body: Buffer.concat([VIDEO, Buffer.alloc(1_000_000)]) }).then((answer) => answer.status, () => 413);
    expect(tooBig).toBe(413);
    expect(video.ended()).toBeNull();
    expect(readdirSync(folder).filter((file) => file.includes("mp4"))).toEqual([]);
    expect((await ask(`/${id}`, { method: "PUT", body: VIDEO })).status).toBe(200);
    expect(await video.done).toBe("made");
  });

  it("hears why a video couldn't be made, and tries it only twice, as each try costs", async () => {
    for (const _ of [1, 2]) {
      const video = make();
      const { id } = await job();
      await ask(`/${id}/failed`, { method: "POST", body: "the browser broke" });
      expect(await video.done).toBe("The video worker couldn't make it: the browser broke");
    }
    expect(await make().done).toMatch(/twice|2 times/);
    await wakes(2);
    const other = make("b", "Another one");
    await job();
    await wakes(3);
    other.stop.abort();
    await other.done;
  });

  it("carries on after a restart without waking it again: it may be nearly done", async () => {
    const before = make();
    const { id } = await job();
    before.stop.abort();
    expect(await before.done).toMatch(/stopped/);
    worker = open();
    expect((await ask(`/${id}`, { method: "PUT", body: VIDEO })).status).toBe(404); // not asked for yet: the worker tries again
    const after = make();
    expect((await job()).id).toBe(id);
    expect((await ask(`/${id}`, { method: "PUT", body: VIDEO })).status).toBe(200);
    expect(await after.done).toBe("made");
    await wakes(1);
  });

  it("gives up on it after a while, also when it was started before a restart", async () => {
    worker = open({ longestMs: 50 });
    expect(await make().done).toMatch(/too long/);
    expect(await make().done).toMatch(/too long/); // a new try, so it's woken again
    await wakes(2);
  });

  it("doesn't count a try that the service refused, and never repeats what it said", async () => {
    worker = open({ perMonth: 1 });
    wakeStatus = 401;
    expect(await make().done).toBe("Couldn't start the video worker: its service said 401");
    wakeStatus = 200;
    const video = make();
    const { id } = await job();
    await ask(`/${id}`, { method: "PUT", body: VIDEO });
    expect(await video.done).toBe("made");
  });

  it("makes only so many in a month, also after a restart, and starts again the next", async () => {
    worker = open({ perMonth: 1 });
    const first = make();
    const { id } = await job();
    await ask(`/${id}`, { method: "PUT", body: VIDEO });
    await first.done;
    worker = open({ perMonth: 1 });
    expect(worker.hasRoom(0)).toBe(false);
    expect(await make("b", "Another one").done).toMatch(/this month/);
    await wakes(1);
    now = Date.parse("2027-01-01T00:30:00+11:00");
    expect(worker.hasRoom(0)).toBe(true);
    const next = make("b", "Another one");
    await job();
    next.stop.abort();
    await next.done;
  });

  it("spreads them over the month: each day adds its share, and those on their way up count", () => {
    worker = open({ perMonth: 31 }); // one a day in December
    now = Date.parse("2026-12-01T12:00:00+11:00");
    expect(worker.hasRoom(0)).toBe(true);
    expect(worker.hasRoom(1)).toBe(false);
    now += 2 * DAY;
    expect(worker.hasRoom(2)).toBe(true);
    expect(worker.hasRoom(3)).toBe(false);
    worker = open({ perMonth: 6 });
    now = Date.parse("2026-12-01T12:00:00+11:00");
    expect(worker.hasRoom(0)).toBe(true); // always one on the first day
    now += 3 * DAY;
    expect(worker.hasRoom(1)).toBe(false);
  });

  it("waits longer for a worker that looks for work by itself, and doesn't count: that's the author's own computer, so it's free and may be off", async () => {
    worker = open({ wake: null, perMonth: 1, longestMs: 1 });
    for (const title of ["One", "Two", "Two", "Two"]) {
      expect(worker.hasRoom(9)).toBe(true);
      const video = make("a", title);
      const { id } = await job();
      await new Promise((resolve) => setTimeout(resolve, 20));
      await ask(`/${id}`, { method: "PUT", body: VIDEO });
      expect(await video.done).toBe("made");
    }
    expect(woken).toEqual([]);
    worker = open({ wake: null, byItselfMs: 30 });
    expect(await make().done).toMatch(/too long/);
  });

  it("a disk that can't be written to never stops the server, nor loses a finished video", async () => {
    const file = join(folder, "worker.json");
    worker = open({ longestMs: 400 });
    const video = make();
    const { id } = await job();
    mkdirSync(`${file}.tmp`); // so the count can't be written from here on
    expect((await ask(`/${id}`, { method: "PUT", body: VIDEO })).status).toBe(200);
    expect(await video.done).toBe("made");
    expect(await make("b", "Another one").done).toMatch(/directory/i); // it can't be counted, so it isn't started
    await wakes(1);
    rmdirSync(`${file}.tmp`);
    const late = make("b", "Another one");
    await job();
    mkdirSync(`${file}.tmp`);
    expect(await late.done).toMatch(/too long/);
  });

  it("two videos sent at once don't get mixed up", async () => {
    const video = make();
    const { id } = await job();
    const send = (byte: number): Promise<number> => {
      const parts = new ReadableStream<Uint8Array>({
        async start(to) {
          to.enqueue(VIDEO.subarray(0, 12));
          for (let i = 0; i < 20; i++) {
            to.enqueue(Buffer.alloc(10_000, byte));
            await new Promise((resolve) => setTimeout(resolve, byte));
          }
          to.close();
        },
      });
      return ask(`/${id}`, { method: "PUT", body: parts, duplex: "half" } as RequestInit).then(({ status }) => status, () => 0);
    };
    const answers = await Promise.all([send(3), send(6)]);
    expect(answers[0]).toBe(200);
    expect(await video.done).toBe("made");
    expect(readFileSync(video.out).equals(Buffer.concat([VIDEO.subarray(0, 12), Buffer.alloc(200_000, 3)]))).toBe(true);
    expect(readdirSync(folder).sort()).toEqual(["a.json", "a.mp4", "worker.json"]);
  });

  it("a video that comes just after the time ran out still counts for the new try", async () => {
    worker = open({ longestMs: 150 });
    const first = make();
    const { id } = await job();
    let finish = (): void => {};
    const body = new ReadableStream<Uint8Array>({
      start(to) {
        to.enqueue(VIDEO.subarray(0, 100_000));
        finish = () => (to.enqueue(VIDEO.subarray(100_000)), to.close());
      },
    });
    const sent = ask(`/${id}`, { method: "PUT", body, duplex: "half" } as RequestInit);
    expect(await first.done).toMatch(/too long/);
    const second = make();
    expect((await job()).id).toBe(id);
    finish();
    expect((await sent).status).toBe(200);
    expect(await second.done).toBe("made");
  });

  it("counts a start when the service's answer doesn't say if it started", async () => {
    worker = open({ longestMs: 50, perMonth: 2 });
    wakeStatus = 504;
    for (const name of ["a", "b"]) expect(await make(name).done).toMatch(/too long/);
    expect(await make("c").done).toMatch(/this month/);
    await wakes(2);
  });

  it("counts the tries of each video, also when two take turns, and posting one again is a new one", async () => {
    worker = open({ longestMs: 1 });
    for (const name of ["a", "b", "a", "b"]) expect(await make(name).done).toMatch(/too long/);
    for (const name of ["a", "b"]) expect(await make(name).done).toMatch(/2 times/);
    await wakes(4);
    expect(await make("posted-again").done).toMatch(/too long/); // the same video, posted another day
  });

  it("won't start with a damaged count: taking it for 0 would lift the limit", () => {
    writeFileSync(join(folder, "worker.json"), "{");
    expect(() => open()).toThrow(/damaged/);
  });
});

describe("the worker's keys", () => {
  const VIDEO_WORKER_KEY = "k".repeat(32);
  it("is there only if its key is, with or without a service to wake", () => {
    expect(readWorkerKeys({})).toBeNull();
    expect(readWorkerKeys({ VIDEO_WORKER_KEY })).toEqual({ key: VIDEO_WORKER_KEY, wake: null });
    expect(readWorkerKeys({ VIDEO_WORKER_KEY, VIDEO_WORKER_WAKE_URL: "https://a.example/start", VIDEO_WORKER_WAKE_KEY: "w" })).toEqual({ key: VIDEO_WORKER_KEY, wake: { url: "https://a.example/start", key: "w" } });
  });
  it("says what's wrong without showing a key", () => {
    expect(() => readWorkerKeys({ VIDEO_WORKER_KEY: "SHORT" })).toThrow(/^VIDEO_WORKER_KEY has to be a random one of at least 32 characters\.$/);
    expect(() => readWorkerKeys({ VIDEO_WORKER_WAKE_KEY: "w" })).toThrow(/VIDEO_WORKER_KEY/);
    expect(() => readWorkerKeys({ VIDEO_WORKER_KEY, VIDEO_WORKER_WAKE_KEY: "SECRET" })).toThrow(/^(?!.*SECRET).*go together/);
    expect(() => readWorkerKeys({ VIDEO_WORKER_KEY, VIDEO_WORKER_WAKE_URL: "http://a.example", VIDEO_WORKER_WAKE_KEY: "w" })).toThrow(/https/);
  });
});
