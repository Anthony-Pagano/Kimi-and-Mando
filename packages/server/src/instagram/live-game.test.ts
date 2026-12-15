import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { WorldEvent } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newGame, openGame, type Update } from "../game";
import { runGame } from "../pace";
import { scriptedAgents } from "../scripted";
import { SERVER_SETTINGS } from "../settings";
import { fileStore } from "../store";
import { fakeStorage, startFakeInstagram, type FakeInstagram } from "../test-helpers/fake-instagram";
import { openInstagram, saveThenSend } from "./open";

const { times } = SERVER_SETTINGS.instagram;
const STEP = 5 * 60_000;
let fake: FakeInstagram;
beforeEach(async () => void (fake = await startFakeInstagram()));
afterEach(async () => {
  vi.restoreAllMocks();
  await fake.close();
});

/** Plays the game saved in `root` until `done`, put together as the server does. `now` is the real time, which the world keeps up with. */
async function play(root: string, done: (events: readonly WorldEvent[]) => boolean, says: string[] = [], account: string | null = null): Promise<WorldEvent[]> {
  const store = fileStore(join(root, "game.json"));
  const saved = store.load()!;
  const uploader = openInstagram({
    world: saved.run.world,
    firstToken: () => "FIRST-TOKEN",
    account,
    storage: fakeStorage(fake),
    root,
    settings: { ...SERVER_SETTINGS.instagram, baseUrl: account === null ? fake.url : "http://instagram.invalid", facebookUrl: account === null ? "http://facebook.invalid" : fake.url, ...(account === null ? {} : { renewEveryMs: 0 }), times: { ...times, statusEveryMs: 1, checkEveryMs: 20 }, numbersEveryMs: 20 },
    make: async ({ out }) => writeFileSync(out, "video"),
    captionEnd: "",
    say: (line) => says.push(line),
  });
  const game = openGame(saved, scriptedAgents(), [], { instagram: { working: () => uploader?.working(Date.now()) ?? false, outcome: (video) => uploader?.outcome(video) ?? null, wentUpAt: (video) => uploader?.wentUpAt(video) ?? null, followers: () => uploader?.followers() ?? null, numbers: (video) => uploader?.numbers(video) ?? null } });
  const events: WorldEvent[] = [];
  try {
    // The scripted Mando can't choose between videos, so his first one has to go up straight away.
    if (uploader !== null) await vi.waitUntil(() => uploader.working(Date.now()), { timeout: 15_000 });
    let steps = 0;
    await runGame(game, {
      now: () => game.world().time + STEP,
      sleep: (ms) => new Promise((resume) => setTimeout(resume, ms)), // a real one, or the uploader never gets a turn
      stopped: () => done(events) || ++steps > 1500,
      stepMs: 1,
      onUpdate: ({ log }: Update) => events.push(...log.flatMap((entry) => (entry.kind === "event" ? [entry.event] : []))),
      save: (now) => saveThenSend(() => store.save(now), now.run.world, uploader),
    });
  } finally {
    await uploader?.stop(); // or it goes on into the next test
  }
  expect(done(events)).toBe(true);
  return events;
}
const newRoot = (live: boolean): string => {
  const root = mkdtempSync(join(tmpdir(), "kimi-mando-live-"));
  fileStore(join(root, "game.json")).save(newGame(createWorld(Math.floor(Date.now() / STEP) * STEP, live), 1, "realTime"));
  return root;
};
const count = (events: readonly WorldEvent[], type: WorldEvent["type"]) => events.filter((event) => event.type === type).length;

describe("a whole live game", () => {
  it("what he posts is on Instagram, and he hears it, even if the server stopped in between", async () => {
    const root = newRoot(true);
    const first = await play(root, (events) => count(events, "videoSent") === 1);
    const then = await play(root, (events) => count(events, "videoUp") === 1);
    expect(count([...first, ...then], "contentPosted")).toBe(0); // no dice
    expect(fake.published.length).toBeGreaterThan(0);
    const saved = fileStore(join(root, "game.json")).load()!;
    expect(JSON.stringify(saved)).not.toMatch(/FIRST-TOKEN/);
  }, 30_000);

  it("works the same with a key from Facebook's side, which is never renewed", async () => {
    await play(newRoot(true), (events) => count(events, "videoUp") === 1, [], "178");
    expect(fake.published).toHaveLength(1);
    expect(fake.seen.map(({ path }) => path)).not.toContain("/refresh_access_token");
    expect(fake.token).toBe("FIRST-TOKEN");
  }, 30_000);

  it("two days later the real views decide how it did, and what he's paid", async () => {
    const root = newRoot(true);
    await play(root, (events) => count(events, "videoUp") === 1);
    const store = fileStore(join(root, "game.json"));
    const saved = store.load()!;
    const { world } = saved.run;
    const [video] = world.content.posted;
    expect(video).toMatchObject({ result: null });
    // As if it went up two days ago: the world runs on the real clock here.
    store.save({ ...saved, run: { ...saved.run, world: { ...world, content: { ...world.content, posted: [{ ...video!, upAt: Date.now() - 48 * 3_600_000 }] } } } });
    fake.insights.set("m1", { views: 12_000, likes: 80 });
    fake.followers = 41;
    const events = await play(root, (seen) => count(seen, "videoResult") === 1);
    expect(events.find(({ type }) => type === "videoResult")).toMatchObject({ outcome: "decent", coins: 5, views: 12_000, likes: 80 });
    const after = store.load()!.run.world.content;
    expect(after.posted[0]).toMatchObject({ postedAt: video!.postedAt, result: "decent", views: 12_000 });
    expect([after.followers, after.earnedThisWeek]).toEqual([41, 5]);
  }, 30_000);

  it("a video is only passed on once the game that knows about it is saved", () => {
    const done: string[] = [];
    const uploader = { send: () => void done.push("send"), watch: () => void done.push("watch") };
    saveThenSend(() => void done.push("save"), createWorld(0, true), uploader);
    expect(done).toEqual(["save", "send", "watch"]);
    expect(() => saveThenSend(() => { throw new Error("the disk is full"); }, createWorld(0, true), uploader)).toThrow("full");
    expect(done).toEqual(["save", "send", "watch"]);
  });

  it("a practice game sends nothing anywhere, though everything for it is there", async () => {
    const sent = vi.spyOn(globalThis, "fetch");
    const events = await play(newRoot(false), (seen) => count(seen, "contentPosted") >= 2);
    expect(count(events, "videoSent")).toBe(0);
    expect(sent).not.toHaveBeenCalled();
    expect(fake.seen).toEqual([]);
  }, 30_000);
});
