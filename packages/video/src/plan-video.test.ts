import { shotListSchema, type ShotList } from "@kimi-mando/shared";
import { describe, expect, test } from "vitest";
import { planVideo } from "./plan-video";
import type { Sound } from "./sound/sound";

const scene = { time: 1_797_000_000_000, mess: 35 };
const talk = (seconds: number): Sound => ({ rate: 24_000, samples: new Float32Array(Math.round(seconds * 24_000)).fill(0.5) });
const silence = (sound: Sound, from: number, to: number): boolean =>
  sound.samples.slice(Math.round(from * sound.rate), Math.round(to * sound.rate)).every((sample) => sample === 0);
const list = (...shots: object[]): ShotList =>
  shotListSchema.parse({ title: "Hi", caption: "", shots: shots.map((shot) => ({ pose: "vlog", angle: "medium", line: "Hello there.", ...shot })) });

describe("planVideo", () => {
  test("each shot lasts as long as its line, plus a breath on either side", () => {
    const { jobs, seconds } = planVideo(list({}, {}), [talk(3), talk(2)], scene);
    // 0.2 s before and 0.35 s after, in whole frames.
    expect(jobs.map((job) => job.frames)).toEqual([Math.round(3.55 * 24), Math.round(2.55 * 24)]);
    expect(seconds).toBeCloseTo((85 + 61) / 24);
    expect(jobs[0]).toMatchObject({ width: 720, height: 1280, fps: 24, time: scene.time, mess: 35 });
  });

  test("a shot where he says nothing lasts 2 seconds, with his mouth shut", () => {
    const { jobs } = planVideo(list({ line: "" }, {}), [null, talk(4)], scene);
    expect(jobs[0]!.frames).toBe(48);
    expect(jobs[0]!.mouth).toEqual(Array(48).fill(0));
    expect(jobs[0]!.captions).toEqual([]);
  });

  test("the title shows for 2.5 seconds, into the next shot if the first is shorter", () => {
    const { jobs } = planVideo(list({ line: "" }, {}, {}), [null, talk(3), talk(3)], scene);
    expect(jobs.map((job) => job.title)).toEqual([{ text: "Hi", until: 2.5 }, { text: "Hi", until: 0.5 }, null]);
  });

  test("a loud line with a sound over it is turned down, never distorted", () => {
    const loud = { rate: 24_000, samples: new Float32Array(5 * 24_000).fill(1) };
    const { sound } = planVideo(list({ sound: "ding" }), [loud], scene);
    const loudest = sound.samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    expect(loudest).toBeCloseTo(0.9);
  });

  test("the sound is as long as the pictures", () => {
    const { sound, seconds } = planVideo(list({}, {}, {}), [talk(2.01), talk(2.02), talk(2.03)], scene);
    expect(Math.abs(sound.samples.length / sound.rate - seconds)).toBeLessThan(1 / 24);
  });

  test("a pop comes as its shot starts, a drum hit once he has said his line", () => {
    const quiet = { rate: 24_000, samples: new Float32Array(5 * 24_000) };
    const pop = planVideo(list({ sound: "pop" }), [quiet], scene).sound;
    expect(silence(pop, 0, 0.1)).toBe(false);
    const drum = planVideo(list({ sound: "drumHit" }), [quiet], scene).sound;
    expect(silence(drum, 0, 5.2)).toBe(true);
    expect(silence(drum, 5.2, 5.5)).toBe(false);
  });

  test("a sound after the line is given time to finish", () => {
    const { seconds } = planVideo(list({ sound: "sadTrombone" }), [talk(5)], scene);
    expect(seconds).toBeGreaterThan(6);
  });

  test("refuses a video that's too long or too short", () => {
    expect(() => planVideo(list({}, {}), [talk(45), talk(44.9)], scene)).toThrow("The video would be 91 seconds long; the most is 90.");
    expect(() => planVideo(list({}), [talk(2)], scene)).toThrow("The video would be 2 seconds long; the least is 3.");
    expect(() => planVideo(list({}, {}), [talk(33), talk(33)], scene)).not.toThrow(); // he talks a bit slower than guessed
  });
});
