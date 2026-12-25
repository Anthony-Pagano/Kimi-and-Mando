import { NEW_KIMI_MIND, startRun, type Asked, type KimiMind, type RunState } from "@kimi-mando/agents";
import { createWorld } from "@kimi-mando/sim";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MoodNight } from "./mood-file";
import { openNightly, type Nightly } from "./nightly";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const BEFORE_MIDNIGHT = Date.parse("2026-12-24T12:55:00Z"); // Thu 24 Dec 23:55 Sydney

/** The run at a moment, with a mind that can be told from the others. */
const run = (time: number, thought = "x"): RunState => ({
  ...startRun(createWorld(BEFORE_MIDNIGHT)),
  world: { ...createWorld(BEFORE_MIDNIGHT), time },
  kimi: { ...NEW_KIMI_MIND, lastThoughtAt: time, memory: { actions: [], thoughts: [{ at: time, text: thought }] } },
});
const DOWN: Asked = { ok: false, reason: "AI request failed: 429", kimi: null, recentOnly: null };
const GOOD: Asked = { ok: true, kimi: { score: 60, answers: [] }, recentOnly: { score: 70, answers: [] }, problems: [] };

let nights: MoodNight[];
let said: string[];
let asked: KimiMind[];
let replies: Asked[];
let money: boolean;
let nightly: Nightly;

beforeEach(() => {
  [nights, said, asked, replies, money] = [[], [], [], [], true];
  nightly = openNightly({
    ask: async (mind) => {
      asked.push(mind);
      return replies.shift() ?? GOOD;
    },
    keep: (night) => nights.push(night),
    settings: { timesANight: 1, waitsMs: [1, 1], noMoneyWaitMs: 1, stopWaitMs: 1_000 },
    hasMoney: () => money,
    say: (line) => said.push(line),
  });
});
afterEach(() => nightly.stop());
/** Long enough for everything above to be done many times over. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
const thoughts = () => asked.map(({ memory }) => memory.thoughts[0]?.text);

describe("asking her every night", () => {
  it("asks once when the day ends, with her mind from before midnight", async () => {
    nightly.watch(run(BEFORE_MIDNIGHT - 5 * MINUTE, "earlier"));
    nightly.watch(run(BEFORE_MIDNIGHT, "last of the day"));
    await settle();
    expect(asked).toHaveLength(0);
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE, "a new day"));
    nightly.watch(run(BEFORE_MIDNIGHT + 10 * MINUTE, "still that day"));
    await settle();
    expect(thoughts()).toEqual(["last of the day"]);
    expect(nights).toEqual([{ date: "2026-12-24", kimi: [{ score: 60, answers: [] }], recentOnly: [{ score: 70, answers: [] }] }]);
  });

  it("asks about every day it catches up on, one after the other", async () => {
    for (let day = 0; day < 4; day++) nightly.watch(run(BEFORE_MIDNIGHT + day * DAY, `day ${day}`));
    await settle();
    expect(thoughts()).toEqual(["day 0", "day 1", "day 2"]);
    expect(nights.map(({ date }) => date)).toEqual(["2026-12-24", "2026-12-25", "2026-12-26"]);
  });

  it("doesn't ask about a day that she hasn't lived yet", async () => {
    nightly.watch(startRun(createWorld(BEFORE_MIDNIGHT)));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE));
    await settle();
    expect(asked).toHaveLength(0);
  });

  it("tries again later when the AI can't be reached, with the same mind, and gives up in the end", async () => {
    replies = [DOWN];
    nightly.watch(run(BEFORE_MIDNIGHT, "that night"));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE, "later"));
    await settle();
    expect(thoughts()).toEqual(["that night", "that night"]);
    expect(nights).toHaveLength(1);

    replies = [DOWN, DOWN, DOWN];
    nightly.watch(run(BEFORE_MIDNIGHT + DAY + 5 * MINUTE));
    await settle();
    expect(asked).toHaveLength(5);
    expect(nights).toHaveLength(1); // a gap, not a zero
    expect(said.join("\n")).toMatch(/2026-12-25.*429/);
    nightly.watch(run(BEFORE_MIDNIGHT + 2 * DAY + 5 * MINUTE));
    await settle();
    expect(nights.map(({ date }) => date)).toEqual(["2026-12-24", "2026-12-26"]);
  });

  it("waits while today's AI money is used up", async () => {
    money = false;
    nightly.watch(run(BEFORE_MIDNIGHT));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE));
    await settle();
    expect(asked).toHaveLength(0);
    money = true;
    await vi.waitFor(() => expect(nights).toHaveLength(1));
  });

  it("keeps a night with one of the two missing, and says why; with both missing it's a gap", async () => {
    replies = [{ ok: true, kimi: null, recentOnly: { score: 70, answers: [] }, problems: ["it wasn't JSON"] }, { ok: true, kimi: null, recentOnly: null, problems: ["no", "no"] }];
    for (let day = 0; day < 3; day++) nightly.watch(run(BEFORE_MIDNIGHT + day * DAY));
    await settle();
    expect(nights).toEqual([{ date: "2026-12-24", kimi: [], recentOnly: [{ score: 70, answers: [] }] }]);
    expect(said[0]).toContain("it wasn't JSON");
  });

  it("keeps the one that did answer when it gives up on a night", async () => {
    replies = [DOWN, DOWN, { ...DOWN, kimi: { score: 60, answers: [] } }];
    nightly.watch(run(BEFORE_MIDNIGHT));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE));
    await settle();
    expect(nights).toEqual([{ date: "2026-12-24", kimi: [{ score: 60, answers: [] }], recentOnly: [] }]);
  });

  /** An AI that only answers when told to. */
  const slow = (stopWaitMs: number) => {
    const waiting: (() => void)[] = [];
    nightly = openNightly({
      ask: (mind) => (asked.push(mind), new Promise((resolve) => waiting.push(() => resolve(GOOD)))),
      keep: (night) => nights.push(night),
      settings: { timesANight: 1, waitsMs: [], noMoneyWaitMs: 1, stopWaitMs },
      hasMoney: () => true,
      say: () => {},
    });
    return { answer: () => waiting.shift()?.() };
  };

  /** She's asked three times about a night. `night` is what's kept of it in the end. */
  const threeTimes = (waitsMs = [1, 1]) => {
    let night: MoodNight | null = null;
    nightly = openNightly({
      ask: async (mind) => (asked.push(mind), replies.shift() ?? GOOD),
      keep: (kept) => (night = kept),
      settings: { timesANight: 3, waitsMs, noMoneyWaitMs: 1, stopWaitMs: 1_000 },
      hasMoney: () => money,
      say: (line) => said.push(line),
    });
    nightly.watch(run(BEFORE_MIDNIGHT, "that night"));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE, "later"));
    return () => night;
  };
  const scored = (kimi: number | null, recentOnly: number | null): Asked => ({ ok: true, kimi: kimi === null ? null : { score: kimi, answers: [] }, recentOnly: recentOnly === null ? null : { score: recentOnly, answers: [] }, problems: [] });
  const scores = (night: MoodNight | null) => [night?.kimi.map(({ score }) => score), night?.recentOnly.map(({ score }) => score)];

  it("asks as many times as it's set to, with the same mind, and keeps every usable answer", async () => {
    replies = [scored(20, 40), scored(30, null), scored(25, 50)];
    const night = threeTimes();
    await settle();
    expect(thoughts()).toEqual(["that night", "that night", "that night"]);
    expect(scores(night())).toEqual([[20, 30, 25], [40, 50]]);
  });

  it("asks only the times that are left after the AI couldn't be reached, and keeps what there is when it gives up", async () => {
    replies = [scored(20, 40), DOWN, scored(30, 50), scored(25, 45)];
    let night = threeTimes();
    await settle();
    expect(asked).toHaveLength(4);
    expect(scores(night())).toEqual([[20, 30, 25], [40, 50, 45]]);
    await nightly.stop();

    replies = [scored(20, 40), DOWN, DOWN, DOWN];
    night = threeTimes();
    await settle();
    expect(asked).toHaveLength(4 + 4);
    expect(scores(night())).toEqual([[20], [40]]);
  });

  it("has kept the first answers if it's stopped before the last", async () => {
    replies = [scored(20, 40), DOWN];
    const night = threeTimes([DAY]);
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    expect(scores(night())).toEqual([[20], [40]]); // already, before anything has ended
    await nightly.stop();
    expect(scores(night())).toEqual([[20], [40]]);
  });

  it("looks at the money before every time, not only the first", async () => {
    replies = [scored(20, 40)];
    const night = threeTimes();
    money = false; // it's used up by the first
    await settle();
    expect([asked.length, scores(night())]).toEqual([1, [[20], [40]]]);
    money = true;
    await vi.waitFor(() => expect(asked).toHaveLength(3));
  });

  it("counts the failures of the whole night, so a shaky AI can't make it ask for ever", async () => {
    replies = [DOWN, scored(20, 40), DOWN, scored(30, 50), DOWN];
    const night = threeTimes();
    await settle();
    expect([asked.length, scores(night())]).toEqual([5, [[20, 30], [40, 50]]]);
  });

  it("never asks about two days at the same time", async () => {
    const { answer } = slow(1);
    for (let day = 0; day < 3; day++) nightly.watch(run(BEFORE_MIDNIGHT + day * DAY));
    await settle();
    expect(asked).toHaveLength(1);
    answer();
    await settle();
    expect(asked).toHaveLength(2);
  });

  it("keeps an answer that's on its way when it's stopped, but doesn't wait long for it", async () => {
    const patient = slow(5_000);
    nightly.watch(run(BEFORE_MIDNIGHT));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE));
    const stopped = nightly.stop();
    patient.answer();
    await stopped;
    expect(nights).toHaveLength(1);

    slow(1);
    nightly.watch(run(BEFORE_MIDNIGHT));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE));
    await nightly.stop(); // or this test runs out of time
    expect(nights).toHaveLength(1);
  });

  it("stops at once, even in the middle of a wait", async () => {
    nightly = openNightly({ ask: async (mind) => (asked.push(mind), DOWN), keep: () => {}, settings: { timesANight: 1, waitsMs: [DAY], noMoneyWaitMs: DAY, stopWaitMs: DAY }, hasMoney: () => true, say: () => {} });
    nightly.watch(run(BEFORE_MIDNIGHT));
    nightly.watch(run(BEFORE_MIDNIGHT + 5 * MINUTE));
    await settle();
    await nightly.stop();
    expect(asked).toHaveLength(1);
  });
});
