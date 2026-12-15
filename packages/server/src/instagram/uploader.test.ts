import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { shotListSchema, type Draft } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { errorBody, fakeStorage, startFakeInstagram, type FakeInstagram, type Seen, type Wrong } from "../test-helpers/fake-instagram";
import { DRAFT } from "../test-helpers/with-draft";
import type { Make } from "../video-queue";
import { createInstagramApi } from "./api";
import { openLogin } from "./login";
import { openUploader, type Uploader, type UploaderTimes } from "./uploader";

const HOUR = 3_600_000;
const POSTED = Date.parse("2026-12-16T01:00:00Z");
const newFolder = () => mkdtempSync(join(tmpdir(), "kimi-mando-uploads-"));
const video = (title = "Fridge", postedAt = POSTED): Draft & { postedAt: number } => ({ ...DRAFT, postedAt, list: { ...DRAFT.list, title, caption: `${title} #sydney` } });
const TIMES: UploaderTimes = { statusEveryMs: 1, waitsMs: [1], giveUpMs: 24 * HOUR, containerLifeMs: 25 * HOUR, blockedMs: 6 * HOUR, checkEveryMs: 10, checkAgainMs: 10, keepMs: 7 * 24 * HOUR, caughtUpMs: 15 * 60_000, clocksDifferMs: 2 * 60_000 };

let fake: FakeInstagram;
/** The clock: `now` is set by a test, and it ticks on from there. */
let now: number;
const began = performance.now();
const ticking = () => now + performance.now() - began;
let opened: Uploader[];
beforeEach(async () => {
  fake = await startFakeInstagram();
  now = POSTED + 5 * 60_000;
  fake.now = ticking;
  opened = [];
});
afterEach(async () => {
  for (const uploader of opened) await uploader.stop();
  await fake.close();
});

function open(folder: string, { make, times = {}, renewEveryMs = 7 * 24 * HOUR, captionEnd = "" }: { make?: Make; times?: Partial<UploaderTimes>; renewEveryMs?: number; captionEnd?: string } = {}) {
  const said: string[] = [];
  const login = openLogin({ path: join(newFolder(), "login.json"), firstToken: "FIRST-TOKEN", now: ticking, renewEveryMs });
  const uploader = openUploader({
    folder,
    make: make ?? (async ({ out }) => writeFileSync(out, "video")),
    api: createInstagramApi({ baseUrl: fake.url, version: "v27.0", account: null, longestCallMs: 1000, token: login.token }),
    login,
    storage: fakeStorage(fake),
    times: { ...TIMES, ...times },
    captionEnd,
    now: ticking,
    say: (line) => said.push(line),
  });
  opened.push(uploader);
  return { uploader, said };
}
async function until(true_: () => boolean): Promise<void> {
  for (let i = 0; i < 600 && !true_(); i++) await new Promise((done) => setTimeout(done, 5));
  expect(true_()).toBe(true);
}
const publishes = () => fake.seen.filter(({ path }) => path.endsWith("/media_publish")).length;
const isPublish = ({ path }: Seen): boolean => path.endsWith("/media_publish");

describe("the uploader", () => {
  it("puts the line about the site under his caption, on Instagram only", async () => {
    const { uploader } = open(newFolder(), { captionEnd: "Watch him live at example.site" });
    await until(() => uploader.working(now));
    uploader.send([video()]);
    await until(() => uploader.outcome(video()) === "up");
    expect(fake.published.map(({ caption }) => caption)).toEqual(["Fridge #sydney\n\nWatch him live at example.site"]);
    expect(video().list.caption).toBe("Fridge #sydney");
  });

  it("makes his video, stores it, puts it up with his caption, and says so", async () => {
    const folder = newFolder();
    const jobs: Parameters<Make>[0][] = [];
    const { uploader, said } = open(folder, { make: async (job) => (jobs.push(job), writeFileSync(job.out, "video")) });
    await until(() => uploader.working(now));
    uploader.send([video()]);
    expect(uploader.outcome(video())).toBeNull();
    await until(() => uploader.outcome(video()) === "up");
    expect(fake.published.map(({ caption }) => caption)).toEqual(["Fridge #sydney"]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ mess: 20 });
    expect(shotListSchema.parse(JSON.parse(readFileSync(jobs[0]!.list, "utf8")))).toEqual(video().list);
    expect([...fake.files.keys()][0]).toMatch(/^[0-9a-f-]{36}\.mp4$/);
    expect(uploader.wentUpAt(video())).toBeGreaterThan(POSTED);
    expect(uploader.wentUpAt(video())).toBeLessThanOrEqual(ticking());
    expect(uploader.wentUpAt(video("Other", 5))).toBeNull();
    expect(said.join("\n")).toContain("@mando.makes");
    uploader.send([video()]); // the world hasn't heard yet
    await new Promise((done) => setTimeout(done, 30));
    expect(fake.published).toHaveLength(1);
  });

  it("if everything stops at any request, before or after it's done, the video still goes up exactly once", async () => {
    for (const how of ["dropBefore", "dropAfter"] as const) {
      for (let n = 1; ; n++) {
        await fake.close();
        fake = await startFakeInstagram();
        fake.now = ticking;
        const before = newFolder();
        const after = newFolder();
        let uploads = 0;
        let crashed = false;
        fake.wrong = ({ path, method }): Wrong | null => {
          if (path.endsWith("/me") || path.startsWith("/public/") || (path.endsWith("/178/media") && method === "GET")) return null; // reading changes nothing
          if (crashed || ++uploads !== n) return crashed ? "dropBefore" : null;
          crashed = true;
          cpSync(before, after, { recursive: true }); // all that a crash leaves
          return how;
        };
        const first = open(before);
        first.uploader.send([video()]);
        await until(() => crashed || first.uploader.outcome(video()) === "up");
        await first.uploader.stop();
        if (!crashed) {
          expect(n).toBeGreaterThan(5); // every step was tried
          break;
        }
        fake.wrong = () => null;
        const second = open(after);
        second.uploader.send([video()]);
        await until(() => second.uploader.outcome(video()) === "up");
        await second.uploader.stop();
        expect([how, n, fake.published.length]).toEqual([how, n, 1]);
      }
    }
  });

  it("an answer lost while publishing is settled with Instagram first, even if that container is gone", async () => {
    for (const [how, left] of [["dropAfter", "PUBLISHED"], ["dropAfter", "EXPIRED"], ["dropBefore", "EXPIRED"], ["dropBefore", "ERROR"]] as const) {
      fake.published.length = 0;
      let lost = false;
      fake.wrong = (request) => {
        if (lost || !isPublish(request)) return null;
        lost = true;
        setTimeout(() => ([...fake.containers.values()].at(-1)!.status = left), 0);
        return how;
      };
      const { uploader } = open(newFolder(), { times: { waitsMs: [40] } });
      uploader.send([video()]);
      await until(() => uploader.outcome(video()) === "up");
      expect([how, left, fake.published.length]).toEqual([how, left, 1]);
      await uploader.stop();
    }
  });

  it("makes another container when Instagram couldn't use the first", async () => {
    let broken = false;
    fake.wrong = ({ path }) => {
      if (!broken && path.endsWith("/c1")) {
        broken = true;
        fake.containers.get("c1")!.status = "ERROR";
      }
      return null;
    };
    const { uploader } = open(newFolder());
    uploader.send([video()]);
    await until(() => uploader.outcome(video()) === "up");
    expect([fake.containers.size, fake.published.length]).toEqual([2, 1]);
  });

  it("gives up after a day, and it can be posted again later as another upload", async () => {
    const folder = newFolder();
    const { uploader, said } = open(folder, { make: async () => { throw new Error("no browser"); } });
    uploader.send([video()]);
    await until(() => said.some((line) => line.includes("no browser")));
    expect(uploader.outcome(video())).toBeNull();
    now = POSTED + 24 * HOUR;
    await until(() => uploader.outcome(video()) === "failed");
    await uploader.stop();
    expect(fake.published).toEqual([]);

    const again = open(folder);
    again.uploader.send([video("Fridge", now)]);
    await until(() => again.uploader.outcome(video("Fridge", now)) === "up");
    expect(again.uploader.outcome(video())).toBe("failed");
    expect(fake.published).toHaveLength(1);
  });

  it("a video that takes for ever to make doesn't hold up one that's made, and is given up on in time", async () => {
    const [a, b] = [video("A"), video("B", POSTED + 1)];
    fake.busyFor = 5;
    let makes = 0;
    let dropped = false;
    const make: Make = ({ list, out }, stop) => {
      makes++;
      if (readFileSync(list, "utf8").includes('"A"')) return Promise.resolve(writeFileSync(out, "video"));
      return new Promise((_, no) => stop.addEventListener("abort", () => ((dropped = true), no(new Error("stopped")))));
    };
    const { uploader } = open(newFolder(), { make });
    uploader.send([a, b]);
    await until(() => uploader.outcome(a) === "up");
    expect([uploader.outcome(b), makes, dropped]).toEqual([null, 2, false]);
    now = POSTED + 25 * HOUR;
    await until(() => uploader.outcome(b) === "failed");
    await until(() => dropped); // whoever was making it can stop
  });

  it("never gives up on one that may already be up", async () => {
    let cut = false;
    fake.wrong = (request) => {
      if (isPublish(request) && !cut) return (cut = true), "dropAfter";
      return cut ? "dropBefore" : null; // then Instagram can't be reached at all
    };
    const { uploader } = open(newFolder());
    uploader.send([video()]);
    await until(() => cut);
    now = POSTED + 30 * HOUR;
    await new Promise((done) => setTimeout(done, 60));
    expect(uploader.outcome(video())).toBeNull();
    fake.wrong = () => null;
    await until(() => uploader.outcome(video()) === "up");
    expect([publishes(), fake.published.length]).toEqual([1, 1]);
  });

  it("doesn't publish one while another may or may not be up, so they're never mixed up", async () => {
    let cut: string | null = null;
    fake.wrong = (request) => {
      if (isPublish(request) && cut === null) return (cut = JSON.parse(request.body.toString()).creation_id as string), "dropAfter";
      return cut !== null && request.path.endsWith(`/${cut}`) ? "dropBefore" : null; // nobody can say what became of it
    };
    const [a, b] = [video("A"), video("B", POSTED + 1)];
    const { uploader } = open(newFolder());
    uploader.send([a, b]);
    await until(() => cut !== null);
    await new Promise((done) => setTimeout(done, 80));
    expect([publishes(), uploader.outcome(a), uploader.outcome(b)]).toEqual([1, null, null]);
    fake.wrong = () => null;
    await until(() => uploader.outcome(b) === "up" && uploader.outcome(a) === "up");
    expect(fake.published.map(({ caption }) => caption).sort()).toEqual(["A #sydney", "B #sydney"]);
  });

  it("says rightly which of two went up, even when nobody could ask for longer than a container lives", async () => {
    const [a, b] = [video("A"), video("B", POSTED + 1)];
    for (const how of ["dropAfter", "dropBefore"] as const) {
      fake.published.length = 0;
      now = POSTED + 5 * 60_000;
      let down = false;
      fake.wrong = (request) => {
        if (down) return "dropBefore";
        return isPublish(request) ? ((down = true), how) : null;
      };
      const { uploader } = open(newFolder());
      uploader.send([a, b]);
      await until(() => down);
      await new Promise((done) => setTimeout(done, 60));
      now += 30 * HOUR;
      fake.containers.clear(); // Instagram doesn't even know them any more
      fake.wrong = () => null;
      await until(() => uploader.outcome(a) !== null && uploader.outcome(b) !== null);
      const up = [a, b].filter((v) => uploader.outcome(v) === "up").map(({ list }) => list.caption);
      expect([how, fake.published.map(({ caption }) => caption)]).toEqual([how, up]);
      await uploader.stop();
    }
  });

  it("a post it already knows isn't taken for another video's", async () => {
    const [a, b] = [video("A"), video("B", POSTED + 1)];
    const { uploader } = open(newFolder());
    uploader.send([a]);
    await until(() => uploader.outcome(a) === "up");
    let lost = false;
    fake.wrong = (request) => {
      if (lost || !isPublish(request)) return null;
      lost = true;
      [...fake.containers.values()].at(-1)!.status = "EXPIRED";
      return "dropBefore"; // B never went up, moments after A did
    };
    uploader.send([b]);
    await until(() => uploader.outcome(b) === "up");
    expect(fake.published.map(({ caption }) => caption)).toEqual(["A #sydney", "B #sydney"]);
  });

  it("a damaged note about one video doesn't hold up the others, and that one isn't posted again", async () => {
    const damage = (folder: string, of: Draft) => writeFileSync(join(folder, String(of.postedAt), "progress.json"), "");
    const [old, a, b] = [video("Old", POSTED - 1), video("A"), video("B", POSTED + 1)];
    const folder = newFolder();
    const first = open(folder);
    first.uploader.send([old, a]);
    await until(() => first.uploader.outcome(old) === "up" && first.uploader.outcome(a) === "up");
    await first.uploader.stop();
    damage(folder, a); // it's up, but that's forgotten, and the world hasn't heard
    const second = open(folder);
    second.uploader.send([a, b]);
    await until(() => second.uploader.outcome(a) === "up" && second.uploader.outcome(b) === "up");
    expect(fake.published.map(({ caption }) => caption)).toEqual(["Old #sydney", "A #sydney", "B #sydney"]);
    second.uploader.send([]);
    damage(folder, old); // nobody is waiting for this one
    now = POSTED + 8 * 24 * HOUR;
    await until(() => !existsSync(join(folder, String(POSTED + 1), "video.mp4"))); // the rest are still cleared away
  });

  it("knows how many follow him once it has asked", async () => {
    fake.followers = 41;
    const { uploader } = open(newFolder());
    expect(uploader.followers()).toBeNull();
    await until(() => uploader.followers() === 41);
  });

  it("knows which post is which video, even if Instagram's answer was lost, and never takes another for it", async () => {
    const [a, b] = [video("A"), video("B", POSTED + 1)];
    let lost = false;
    fake.wrong = (request) => {
      if (lost && request.path.endsWith("/media") && request.method === "GET") return "dropBefore"; // nor can it be looked up just then
      if (lost || !isPublish(request)) return null;
      lost = true;
      return "dropAfter";
    };
    const { uploader } = open(newFolder());
    expect(await uploader.postOf(a)).toBeNull(); // nothing is known about it
    uploader.send([a]);
    await until(() => uploader.outcome(a) === "up");
    await expect(uploader.postOf(a)).rejects.toThrow("no answer");
    now += HOUR; // long after A
    uploader.send([b]);
    fake.wrong = () => null;
    await until(() => uploader.outcome(b) === "up");
    expect([await uploader.postOf(a), await uploader.postOf(b)]).toEqual(["m1", "m2"]);
    fake.wrong = () => "dropBefore";
    expect(await uploader.postOf(a)).toBe("m1"); // remembered
  });

  it("doesn't guess when the post is gone, or when it could be either of two", async () => {
    for (const left of [[], ["x", "y"]]) {
      let lost = false;
      fake.wrong = (request) => {
        if (lost && request.path.endsWith("/media") && request.method === "GET") return "dropBefore";
        if (lost || !isPublish(request)) return null;
        lost = true;
        return "dropAfter";
      };
      const { uploader } = open(newFolder());
      uploader.send([video()]);
      await until(() => uploader.outcome(video()) === "up");
      const { timestamp } = fake.published.at(-1)!;
      fake.published.splice(0, fake.published.length, ...left.map((id) => ({ id, caption: "", timestamp })));
      fake.wrong = () => null;
      expect(await uploader.postOf(video())).toBeNull();
      await uploader.stop();
    }
  });

  it("stores the video again if Instagram couldn't fetch it", async () => {
    let lost = false;
    fake.wrong = ({ method, path }) => {
      if (method === "POST" && path.endsWith("/media") && !lost) {
        lost = true;
        fake.files.clear();
      }
      return null;
    };
    const { uploader } = open(newFolder());
    uploader.send([video()]);
    await until(() => uploader.outcome(video()) === "up");
  });

  it("a login that can't be renewed yet still works", async () => {
    fake.wrong = ({ path }) => (path === "/refresh_access_token" ? { status: 400, body: errorBody(190, "Can't renew") } : null);
    const { uploader, said } = open(newFolder(), { renewEveryMs: 0 });
    await until(() => said.some((line) => line.includes("Can't renew")));
    await until(() => uploader.working(now));
    await new Promise((done) => setTimeout(done, 50));
    expect(uploader.working(now)).toBe(true);
  });

  it("he can't post while Instagram doesn't answer at all, and can again soon after it does", async () => {
    const { uploader } = open(newFolder());
    await until(() => uploader.working(now));
    fake.wrong = () => "dropBefore";
    await until(() => !uploader.working(now));
    fake.wrong = () => null;
    await until(() => uploader.working(now));
  });

  it("stops before the next request, not after the whole upload", async () => {
    let stored: () => void = () => {};
    const storing = new Promise<void>((done) => (stored = done));
    fake.wrong = ({ method }) => {
      if (method === "PUT") stored();
      return null;
    };
    const { uploader } = open(newFolder());
    uploader.send([video()]);
    await storing;
    await uploader.stop();
    expect(fake.containers.size).toBe(0);
  });

  it("only touches the videos the world says are going up", async () => {
    const folder = newFolder();
    const held = open(folder, { make: (_job, stop) => new Promise((_, no) => stop.addEventListener("abort", () => no(new Error("stopped")))) });
    held.uploader.send([video("Old game")]);
    await until(() => existsSync(join(folder, String(POSTED), "list.json")));
    await held.uploader.stop();
    const { uploader } = open(folder);
    uploader.send([]);
    await new Promise((done) => setTimeout(done, 60));
    uploader.send([video("New game", POSTED + 1)]);
    await until(() => uploader.outcome(video("New game", POSTED + 1)) === "up");
    expect(fake.published.map(({ caption }) => caption)).toEqual(["New game #sydney"]);
  });

  it("can't be posted to until the login works, when the account is blocked, or while the world is catching up", async () => {
    fake.wrong = () => ({ status: 400, body: errorBody(190, "Session has expired") });
    const { uploader, said } = open(newFolder());
    await until(() => said.length > 0);
    await new Promise((done) => setTimeout(done, 60));
    expect(uploader.working(now)).toBe(false);
    expect(said.filter((line) => line.includes("Session has expired"))).toHaveLength(1); // said once
    fake.wrong = () => null;
    await until(() => uploader.working(now));
    expect(uploader.working(now - 24 * HOUR)).toBe(false);

    fake.wrong = (request) => (isPublish(request) ? { status: 400, body: errorBody(25, "The account is restricted", 2207050) } : null);
    uploader.send([video()]);
    await until(() => !uploader.working(now));
    await new Promise((done) => setTimeout(done, 40)); // the login check passing doesn't mean he can post
    expect(uploader.working(now)).toBe(false);
    fake.wrong = () => null;
    await until(() => uploader.outcome(video()) === "up");
    expect(uploader.working(now)).toBe(true);
  });

  it("a block that ended without a post wears off, so he isn't stopped for good", async () => {
    fake.wrong = ({ method, path }) => (method === "POST" && path.endsWith("/media") ? { status: 400, body: errorBody(368, "Blocked for now") } : null);
    const { uploader } = open(newFolder());
    uploader.send([video()]);
    await until(() => fake.seen.some(({ method }) => method === "POST"));
    await until(() => !uploader.working(now));
    now = POSTED + 24 * HOUR;
    await until(() => uploader.outcome(video()) === "failed");
    uploader.send([]);
    now += 7 * HOUR;
    await until(() => uploader.working(now));
  });

  it("renews the login when it's time", async () => {
    const { uploader } = open(newFolder());
    await until(() => uploader.working(now));
    now += 8 * 24 * HOUR;
    await until(() => fake.token === "FIRST-TOKEN+");
    await until(() => fake.seen.at(-1)!.authorization === "Bearer FIRST-TOKEN+");
  });

  it("clears the files away after a week, but not what it knows about the video", async () => {
    const folder = newFolder();
    const { uploader } = open(folder);
    uploader.send([video()]);
    await until(() => uploader.outcome(video()) === "up");
    uploader.send([]);
    now = POSTED + 6 * 24 * HOUR;
    await new Promise((done) => setTimeout(done, 50));
    expect(fake.files.size).toBe(1);
    now = POSTED + 7 * 24 * HOUR;
    await until(() => fake.files.size === 0);
    await until(() => readdirSync(join(folder, String(POSTED))).sort().join() === "list.json,progress.json");
    expect(uploader.outcome(video())).toBe("up");
  });

  it("stopping ends whatever it's doing, and nothing it can't write down stops the world", async () => {
    const { uploader } = open(newFolder(), { make: (_job, stop) => new Promise((_, no) => stop.addEventListener("abort", () => no(new Error("stopped")))) });
    uploader.send([video()]);
    await new Promise((done) => setTimeout(done, 20));
    await uploader.stop();
    expect(fake.published).toEqual([]);

    const file = join(newFolder(), "file");
    writeFileSync(file, "");
    const full = open(join(file, "not-a-folder"), {});
    expect(() => full.uploader.send([video()])).not.toThrow();
    expect(full.uploader.outcome(video())).toBeNull();
    expect(full.said.join("\n")).toContain("Fridge");
  });
});
