import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { shotListSchema, type Draft } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { DRAFT } from "./test-helpers/with-draft";
import { openVideoQueue, type Make } from "./video-queue";

const FILMED = Date.parse("2026-12-13T04:30:00Z"); // Sun 13 Dec 15:30 Sydney
const video = (title: string, minutesLater = 0): Draft => ({ ...DRAFT, filmedAt: FILMED + minutesLater * 60_000, mess: 41.7, list: { ...DRAFT.list, title } });
const newFolder = () => join(mkdtempSync(join(tmpdir(), "kimi-mando-videos-")), "mando");

/** A maker that writes a stand-in video, or fails with what `wrong` says about a title. */
function setUp(folder = newFolder(), wrong: (title: string) => string | null = () => null) {
  const jobs: Parameters<Make>[0][] = [];
  const said: string[] = [];
  let busy = 0;
  const make: Make = async (job) => {
    expect(++busy).toBe(1); // never two at once
    jobs.push(job);
    await new Promise((done) => setTimeout(done, 5));
    busy--;
    const reason = wrong(JSON.parse(readFileSync(job.list, "utf8")).title);
    if (reason !== null) throw new Error(reason);
    writeFileSync(job.out, "video");
  };
  const queue = openVideoQueue({ folder, make, waitsMs: [0], say: (line) => said.push(line) });
  return { folder, jobs, said, queue };
}

describe("the video queue", () => {
  it("makes what he posts, one at a time, at the time and in the mess he filmed it", async () => {
    const { folder, jobs, queue } = setUp();
    queue.add(video("Me and my fridge"));
    queue.add(video("Couch", 90));
    await queue.idle();
    expect(readdirSync(folder).sort()).toEqual([
      "2026-12-13-1530-me-and-my-fridge.json",
      "2026-12-13-1530-me-and-my-fridge.mp4",
      "2026-12-13-1700-couch.json",
      "2026-12-13-1700-couch.mp4",
    ]);
    expect(jobs.map(({ time, mess }) => [time, mess])).toEqual([["15:30", 41.7], ["17:00", 41.7]]);
    expect(shotListSchema.parse(JSON.parse(readFileSync(jobs[0]!.list, "utf8")))).toEqual(video("Me and my fridge").list);
  });

  it("tries a failed one again, then sets it aside and makes the next", async () => {
    const { folder, jobs, said, queue } = setUp(newFolder(), (title) => (title === "Bad" ? "the browser broke" : null));
    queue.add(video("Bad"));
    queue.add(video("Good", 60));
    await queue.idle();
    expect(jobs).toHaveLength(3);
    expect(readdirSync(folder).sort()).toEqual(["2026-12-13-1530-bad.failed.json", "2026-12-13-1630-good.json", "2026-12-13-1630-good.mp4"]);
    expect(said.join("\n")).toContain("the browser broke");
  });

  it("waits before trying again, and stopping doesn't wait for that", async () => {
    const folder = newFolder();
    let tries = 0;
    const queue = openVideoQueue({ folder, waitsMs: [60_000], say: () => {}, make: async () => { tries++; throw new Error("the disk is full"); } });
    queue.add(video("Fridge"));
    await new Promise((done) => setTimeout(done, 50));
    await queue.stop();
    expect(tries).toBe(1);
    expect(readdirSync(folder)).toEqual(["2026-12-13-1530-fridge.json"]);
  });

  it("makes what was still waiting when the server last stopped, and clears up a half-made one", async () => {
    const folder = newFolder();
    const stopped = openVideoQueue({ folder, waitsMs: [0], say: () => {}, make: (_job, stop) => new Promise((_, no) => stop.addEventListener("abort", () => no(new Error("stopped")))) });
    stopped.add(video("Fridge"));
    await stopped.stop();
    expect(readdirSync(folder)).toEqual(["2026-12-13-1530-fridge.json"]); // not counted as a failure
    mkdirSync(join(folder, ".making-abc"));

    const { jobs, queue } = setUp(folder);
    await queue.idle();
    expect(jobs).toHaveLength(1);
    expect(existsSync(join(folder, "2026-12-13-1530-fridge.mp4"))).toBe(true);
    expect(existsSync(join(folder, ".making-abc"))).toBe(false);
    const again = setUp(folder);
    await again.queue.idle();
    expect(again.jobs).toEqual([]); // it's done
  });

  it("stopping right away leaves the rest for next time", async () => {
    const { folder, queue } = setUp();
    queue.add(video("One"));
    queue.add(video("Two", 60));
    await queue.stop();
    expect(existsSync(join(folder, "2026-12-13-1630-two.mp4"))).toBe(false);
    expect(existsSync(join(folder, "2026-12-13-1630-two.json"))).toBe(true);
  });

  it("gives any title a safe name, inside the folder", async () => {
    const { folder, queue } = setUp();
    for (const [i, title] of ["../../etc/passwd", "🍕🍕", "What?! $12...", "x".repeat(60)].entries()) queue.add(video(title, i));
    await queue.idle();
    const names = readdirSync(folder).filter((name) => name.endsWith(".json")).sort();
    expect(names).toEqual(["2026-12-13-1530-etc-passwd.json", "2026-12-13-1531-video.json", "2026-12-13-1532-what-12.json", `2026-12-13-1533-${"x".repeat(40)}.json`]);
  });

  it("a post repeated after a crash isn't made twice; another video with the same name is", async () => {
    const { folder, jobs, queue } = setUp();
    queue.add(video("Fridge"));
    queue.add(video("Fridge"));
    queue.add({ ...video("Fridge"), mess: 90 }); // from another game
    await queue.idle();
    expect(jobs).toHaveLength(2);
    expect(existsSync(join(folder, "2026-12-13-1530-fridge-2.mp4"))).toBe(true);
  });

  it("a file it can't read is set aside, and a full disk doesn't stop the world", async () => {
    const folder = newFolder();
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "2026-broken.json"), "{");
    const { queue, said } = setUp(folder);
    await queue.idle();
    expect(readdirSync(folder)).toEqual(["2026-broken.failed.json"]);
    const inFile = join(folder, "2026-broken.failed.json", "sub"); // a folder that can't exist
    const bad = openVideoQueue({ folder: inFile, make: async () => {}, waitsMs: [0], say: (line) => said.push(line) });
    expect(() => bad.add(video("Fridge"))).not.toThrow();
    await bad.idle();
    expect(said.join("\n")).toMatch(/Fridge/);
  });
});
