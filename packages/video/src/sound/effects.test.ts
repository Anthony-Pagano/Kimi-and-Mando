import { SHOT_SOUNDS, type ShotSound } from "@kimi-mando/shared";
import { describe, expect, test } from "vitest";
import { makeEffect } from "./effects";

const NAMES = SHOT_SOUNDS.filter((name): name is Exclude<ShotSound, "none"> => name !== "none");

describe("makeEffect", () => {
  test.each(NAMES)("%s is a short sound that never clips", (name) => {
    const { samples, rate } = makeEffect(name, 24_000);
    const loudest = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    expect(rate).toBe(24_000);
    expect(samples.length / rate).toBeLessThan(2);
    expect(loudest).toBeGreaterThan(0.2);
    expect(loudest).toBeLessThanOrEqual(1);
  });

  test("is the same every time, so a video made twice is the same", () => {
    expect(makeEffect("recordScratch", 8000)).toEqual(makeEffect("recordScratch", 8000));
  });
});
