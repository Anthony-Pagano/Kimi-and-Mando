import { shotListSchema, type PostedVideo } from "@kimi-mando/shared";
import { createWorld, DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { pastVideos } from "./past-videos";

const START = Date.parse("2026-12-15T21:00:00Z");
const video = (n: number, more: Partial<PostedVideo> = {}): PostedVideo => ({
  filmedAt: n, postedAt: n, upAt: START, views: null, likes: null, result: null,
  list: shotListSchema.parse({ title: `Video ${n}`, caption: "", shots: [{ pose: "vlog", angle: "wide", line: "" }, { pose: "vlog", angle: "wide", line: `First words of ${n}.` }, { pose: "vlog", angle: "wide", line: "The end." }] }),
  ...more,
});
const of = (posted: PostedVideo[], notes = [{ postedAt: 1, text: "Fridges work." }]) => pastVideos({ ...createWorld(START, true), content: { ...createWorld(START, true).content, posted } }, notes);

describe("his past videos, as he sees them when he writes", () => {
  it("are nothing before the first one is up", () => expect(of([])).toBe(""));

  it("never say that a result doesn't fit its views: those can go on growing after it's settled", () => {
    expect(of([video(1, { views: 40_000, likes: 900, result: "dead" })])).toContain("dead when it was settled, though by now it has 40,000 views, 900 likes.");
  });

  it("are only the last few, however many are up", () => {
    const text = of(Array.from({ length: 100 }, (_, i) => video(i + 1)));
    expect(text.match(/^- /gm)).toHaveLength(DIALS.video.postedKept);
    expect(text).toContain('"Video 100"');
  });

  it("have how each began, how it did, and what he wrote down about it", () => {
    const text = of([video(1, { views: 12_000, likes: 80, result: "decent" }), video(2, { views: 40, likes: 1 }), video(3, { result: "dead" })]);
    expect(text).toContain('- "Video 1" (about 5 seconds, starting "First words of 1."): 12,000 views, 80 likes: decent. Your note: "Fridges work."');
    expect(text).toContain('- "Video 2" (about 5 seconds, starting "First words of 2."): too early to say.'); // its views are for when he checks
    expect(text).toContain('- "Video 3" (about 5 seconds, starting "First words of 3."): dead.');
    expect(text).toContain("eh from 1,000 views, decent from 10,000, big from 100,000, viral from 1,000,000");
  });
});
