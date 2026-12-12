// A film job for the tests, with only what a test cares about changed.

import { shotSchema, type FilmJob } from "@kimi-mando/shared";

export function testJob(shot: object = {}, change: Partial<FilmJob> = {}): FilmJob {
  const frames = change.frames ?? 48;
  return {
    shot: shotSchema.parse({ pose: "vlog", angle: "medium", line: "Hi.", ...shot }),
    title: null,
    time: Date.parse("2026-12-16T15:00:00+11:00"),
    mess: 20,
    frames,
    fps: 24,
    width: 720,
    height: 1280,
    pace: 1,
    mouth: Array<number>(frames).fill(0),
    captions: [],
    ...change,
  };
}
