import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { shotListSchema, type ShotList } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Voice } from "../voice/voice";
import { makeVideo, type Encoder, type Filmer } from "./make-video";

const scene = { time: 1_797_000_000_000, mess: 35 };
const list = (change: object = {}): ShotList =>
  shotListSchema.parse({
    title: "Hi",
    caption: "",
    shots: [
      { pose: "vlog", angle: "medium", line: "One, and a few more words." },
      { pose: "deskTalk", angle: "wide", line: "" },
      { pose: "vlog", angle: "medium", line: "Two, and that is the end." },
    ],
    ...change,
  });

let folder: string;
let out: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "video-"));
  out = join(folder, "new", "video.mp4");
});
afterEach(() => rm(folder, { recursive: true }));
const left = async (): Promise<string[]> => (existsSync(join(folder, "new")) ? readdir(join(folder, "new")) : []);

/** Says every line for `seconds`, and remembers what it was asked to say. */
function fakeVoice(seconds = 2) {
  const said: string[] = [];
  const voice: Voice = {
    speak: async (line) => {
      said.push(line);
      return line === "" ? null : { rate: 24_000, samples: new Float32Array(seconds * 24_000).fill(0.5) };
    },
  };
  return { voice, said };
}
/** Draws frames that say which shot and frame they are. */
function fakeFilmer() {
  const filmed: string[] = [];
  const filmer: Filmer = {
    film: async (job, onFrame) => {
      const shot = new Set(filmed.map((name) => name.split(":")[0])).size;
      for (let i = 0; i < job.frames; i++) {
        filmed.push(`${shot}:${i}`);
        await onFrame(Buffer.from(`${shot}:${i}`));
      }
    },
  };
  return { filmer, filmed };
}
/** Joins the frames it finds, in the order ffmpeg would take them, into a text file. */
const fakeEncoder: Encoder = {
  encode: async (frames, _sound, to) => {
    const names = (await readdir(frames)).sort();
    await writeFile(to, (await Promise.all(names.map((name) => readFile(join(frames, name), "utf8")))).join(" "));
  },
};

describe("makeVideo", () => {
  test("puts every frame of every shot in the video, in order", async () => {
    const { filmer, filmed } = fakeFilmer();
    const made = await makeVideo(list(), scene, out, { voice: fakeVoice().voice, filmer, encoder: fakeEncoder });
    // 2.55 s, 2 s and 2.55 s at 24 frames a second.
    expect(filmed).toHaveLength(61 + 48 + 61);
    expect(await readFile(out, "utf8")).toBe(filmed.join(" "));
    expect(made.seconds).toBeCloseTo(170 / 24);
    expect(await readFile(made.cover, "utf8")).toBe("0:0");
  });

  test("leaves only the video and its cover behind", async () => {
    await makeVideo(list(), scene, out, { voice: fakeVoice().voice, filmer: fakeFilmer().filmer, encoder: fakeEncoder });
    expect(await left()).toEqual(["video.jpg", "video.mp4"]);
  });

  test("leaves nothing behind if the drawing fails halfway", async () => {
    const filmer: Filmer = { film: async (_job, onFrame) => { await onFrame(Buffer.from("x")); throw new Error("the browser closed"); } };
    await expect(makeVideo(list(), scene, out, { voice: fakeVoice().voice, filmer, encoder: fakeEncoder })).rejects.toThrow("the browser closed");
    expect(await left()).toEqual([]);
  });

  test("leaves nothing behind if the joining fails halfway", async () => {
    const encoder: Encoder = { encode: async (_frames, _sound, to) => { await writeFile(to, "half a vid"); throw new Error("no room left"); } };
    await expect(makeVideo(list(), scene, out, { voice: fakeVoice().voice, filmer: fakeFilmer().filmer, encoder })).rejects.toThrow("no room left");
    expect(await left()).toEqual([]);
  });

  test("refuses a list past the limits before anyone says a word", async () => {
    const { voice, said } = fakeVoice();
    await expect(makeVideo(list({ shots: [] }), scene, out, { voice, filmer: fakeFilmer().filmer, encoder: fakeEncoder })).rejects.toThrow("The video has 0 shots; it needs 1 to 12.");
    expect(said).toEqual([]);
  });

  test("refuses lines that turn out too long before drawing anything", async () => {
    const { filmer, filmed } = fakeFilmer();
    await expect(makeVideo(list(), scene, out, { voice: fakeVoice(50).voice, filmer, encoder: fakeEncoder })).rejects.toThrow("the most is 90");
    expect(filmed).toEqual([]);
  });
});
