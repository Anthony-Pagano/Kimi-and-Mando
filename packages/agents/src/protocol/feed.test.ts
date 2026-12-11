import type { WorldEvent } from "@kimi-mando/shared";
import { createWorld, nextRentDue } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import type { TurnRecord } from "../brain/mando-turn";
import { clockFor, createFeed, mindEntry } from "./feed";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const record = (change: Partial<TurnRecord> = {}): TurnRecord => ({
  at: START,
  trigger: "heartbeat",
  thought: "Hm.",
  speech: "",
  action: { action: "wait" },
  outcome: "started",
  reason: null,
  ...change,
});

describe("mindEntry", () => {
  it("says whether speech was heard aloud, written down, unheard, or there was none", () => {
    expect(mindEntry("kimi", record({ speech: "Shift?", action: { action: "talkToMando" } }), "Shift?").words).toBe("aloud");
    expect(mindEntry("kimi", record({ speech: "Plan: shift at 2.", action: { action: "makePlan" } }), null).words).toBe("written");
    expect(mindEntry("mando", record({ speech: "Nah.", action: { action: "workShift" }, outcome: "rejected", reason: "busy" }), null).words).toBe(
      "unheard",
    );
    expect(mindEntry("kimi", record(), null).words).toBeNull();
  });

  it("carries the reply as the agent gave it, with mood and minutes when given", () => {
    const entry = mindEntry("mando", record({ thought: "Nap.", action: { action: "nap", minutes: 30 }, mood: "bored" }), null);
    expect(entry).toEqual({
      at: START,
      who: "mando",
      trigger: "heartbeat",
      response: { thought: "Nap.", speech: "", action: "nap", minutes: 30, mood: "bored" },
      outcome: "started",
      reason: null,
      words: null,
    });
  });

  it("has no reply for a garbled answer or a failed call", () => {
    expect(mindEntry("kimi", record({ thought: null, speech: null, action: null, outcome: "failed", reason: "AI request failed: 500" }), null).response).toBeNull();
  });
});

describe("clockFor", () => {
  it("gives the speed, the next rent deadline and the week number", () => {
    const w = { ...createWorld(START), record: { weeksSurvived: 2, evictions: 1 } };
    expect(clockFor(w, "fastForward")).toEqual({ speed: "fastForward", rentDueAt: nextRentDue(START), week: 4 });
  });
});

describe("createFeed", () => {
  it("makes one update per tick: that tick's events, then the turns after it", () => {
    const feed = createFeed("fastForward");
    const w = createWorld(START);
    const finished: WorldEvent = { type: "actionFinished", at: START, action: "shower" };
    feed.tick(w, [finished]);
    feed.turn("mando", record({ action: { action: "scrollPhone", minutes: 15 } }), null, w);
    feed.tick(w, []);
    const updates = feed.take();
    expect(updates).toHaveLength(1);
    expect(updates[0]?.log.map((e) => e.kind)).toEqual(["event", "mind"]);
    expect(feed.take()).toEqual([]);
    expect(feed.flush()?.log).toEqual([]);
  });

  it("keeps the last game day of history for a viewer who connects late", () => {
    const feed = createFeed("fastForward");
    const w = createWorld(START);
    const old: WorldEvent = { type: "actionFinished", at: START, action: "shower" };
    const recent: WorldEvent = { type: "actionFinished", at: START + 25 * 3_600_000, action: "nap" };
    feed.tick(w, [old]);
    feed.tick({ ...w, time: START + 25 * 3_600_000 }, [recent]);
    feed.flush(); // the backlog holds only what was already sent
    const hello = feed.hello({ ...w, time: START + 25 * 3_600_000 });
    expect(hello.type).toBe("hello");
    expect(hello.backlog).toEqual([{ kind: "event", event: recent }]);
  });
});

describe("createFeed: reflections", () => {
  it("adds a saved reflection to the tick's update and the history; one that wasn't saved never reaches the viewer", () => {
    const feed = createFeed("fastForward");
    const world = createWorld(START);
    feed.tick(world, []);
    feed.reflection({ who: "kimi", at: START, week: 1, text: "He tried, a bit.", outcome: "saved", reason: null });
    feed.reflection({ who: "mando", at: START, week: 1, text: null, outcome: "failed", reason: "AI request failed: 429" });
    const entry = { kind: "reflection", reflection: { who: "kimi", at: START, week: 1, text: "He tried, a bit." } };
    expect(feed.flush()?.log).toEqual([entry]);
    expect(feed.hello(world).backlog).toEqual([entry]);
  });
});

describe("createFeed: after a restart", () => {
  it("starts from the history it's given, so a viewer still gets the last game day", () => {
    const world = createWorld(START);
    const history = [{ kind: "event" as const, event: { type: "newWeek" as const, at: START, points: 50 } }];
    expect(createFeed("paused", history).hello(world).backlog).toEqual(history);
  });
});

describe("createFeed: the backlog holds only what was already sent", () => {
  it("a viewer connecting mid-step doesn't get that step's entries in its backlog and again in the next update", () => {
    const feed = createFeed("fastForward");
    const world = createWorld(START);
    const finished: WorldEvent = { type: "actionFinished", at: START, action: "scrollPhone" };
    feed.tick(world, [finished]);
    const midStep = feed.hello(world); // during the AI calls that follow the tick
    const update = feed.flush();
    expect(update?.log).toEqual([{ kind: "event", event: finished }]);
    expect(midStep.backlog).toEqual([]);
    expect(feed.hello(world).backlog).toEqual(update?.log);
  });
});
