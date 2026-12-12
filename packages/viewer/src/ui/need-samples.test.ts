import type { Needs } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { createNeedSamples } from "./need-samples";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const start = Date.parse("2026-12-09T08:00:00+11:00");

/** Needs where every one is `value`, so a sample is easy to recognise. */
const needs = (value: number): Needs => ({ hunger: value, cleanliness: value, energy: value, boredom: value });

describe("the last game day of Mando's needs", () => {
  it("starts empty and keeps what it's given, oldest first", () => {
    const samples = createNeedSamples({ windowMs: DAY, limit: 100 });
    expect(samples.list()).toEqual([]);
    samples.add(start, needs(10));
    samples.add(start + HOUR, needs(20));
    expect(samples.list().map((sample) => sample.needs.hunger)).toEqual([10, 20]);
  });

  it("drops samples older than a game day", () => {
    const samples = createNeedSamples({ windowMs: DAY, limit: 100 });
    samples.add(start, needs(10));
    samples.add(start + HOUR, needs(20));
    samples.add(start + DAY + 2 * HOUR, needs(30));
    expect(samples.list().map((sample) => sample.at)).toEqual([start + DAY + 2 * HOUR]);
  });

  it("keeps a sample exactly a day old", () => {
    const samples = createNeedSamples({ windowMs: DAY, limit: 100 });
    samples.add(start, needs(10));
    samples.add(start + DAY, needs(20));
    expect(samples.list()).toHaveLength(2);
  });

  it("keeps at most the limit, dropping the oldest", () => {
    const samples = createNeedSamples({ windowMs: DAY, limit: 3 });
    for (let i = 0; i < 5; i++) samples.add(start + i * HOUR, needs(i));
    expect(samples.list().map((sample) => sample.needs.hunger)).toEqual([2, 3, 4]);
  });

  it("replaces a sample re-sent at the same time", () => {
    const samples = createNeedSamples({ windowMs: DAY, limit: 100 });
    samples.add(start, needs(10));
    samples.add(start, needs(15));
    expect(samples.list().map((sample) => sample.needs.hunger)).toEqual([15]);
  });

  it("lets go of everything when it's cleared", () => {
    const samples = createNeedSamples({ windowMs: DAY, limit: 100 });
    samples.add(start, needs(10));
    samples.clear();
    expect(samples.list()).toEqual([]);
    samples.add(start + HOUR, needs(20));
    expect(samples.list()).toHaveLength(1);
  });

  it("starts over if the world's time goes back (a new game)", () => {
    const samples = createNeedSamples({ windowMs: DAY, limit: 100 });
    samples.add(start, needs(10));
    samples.add(start + HOUR, needs(20));
    samples.add(start - HOUR, needs(30));
    expect(samples.list().map((sample) => sample.needs.hunger)).toEqual([30]);
  });
});
