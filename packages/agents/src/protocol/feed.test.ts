import type { WorldEvent } from "@kimi-mando/shared";
import { createWorld, nextRentDue } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import type { TurnRecord } from "../brain/mando-turn";
import { clockFor, createFeed, forViewers, mindEntry } from "./feed";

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
    feed.tick(w);
    feed.event(finished, w);
    feed.turn("mando", record({ action: { action: "scrollPhone", minutes: 15 } }), null, w);
    feed.tick(w);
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
    feed.tick(w);
    feed.event(old, w);
    const later = { ...w, time: START + 25 * 3_600_000 };
    feed.tick(later);
    feed.event(recent, later);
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
    feed.tick(world);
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
    feed.tick(world);
    feed.event(finished, world);
    const midStep = feed.hello(world); // during the AI calls that follow the tick
    const update = feed.flush();
    expect(update?.log).toEqual([{ kind: "event", event: finished }]);
    expect(midStep.backlog).toEqual([]);
    expect(feed.hello(world).backlog).toEqual(update?.log);
  });
});

describe("createFeed: the last game day, step by step", () => {
  const HOUR = 3_600_000;
  const world = createWorld(START);
  const at = (hours: number) => ({ ...world, time: START + hours * HOUR });
  const finished: WorldEvent = { type: "actionFinished", at: START, action: "shower" };

  it("gives a new viewer the world, the clock and the log of every update sent, oldest first", () => {
    const feed = createFeed("fastForward");
    feed.tick(at(0));
    feed.event(finished, at(0));
    feed.tick(at(1));
    feed.flush();
    expect(feed.hello(at(1)).past).toEqual([
      { state: at(0), clock: clockFor(at(0), "fastForward"), log: [{ kind: "event", event: finished }] },
      { state: at(1), clock: clockFor(at(1), "fastForward"), log: [] },
    ]);
  });

  it("lets go of moments more than a game day old, and keeps one exactly a day old", () => {
    const feed = createFeed("fastForward");
    for (const hours of [0, 1, 25]) feed.tick(at(hours));
    feed.flush();
    expect(feed.past().map((moment) => moment.state.time)).toEqual([at(1).time, at(25).time]);
  });

  it("starts from the moments it's given, without those that are too old by now", () => {
    const given = [at(0), at(2)].map((state) => ({ state, clock: clockFor(state, "realTime"), log: [] }));
    expect(createFeed("realTime", [], given).hello(at(2)).past).toEqual(given);
    expect(createFeed("realTime", [], given).hello(at(25)).past).toEqual([given[1]]);
  });

  it("leaves out a step that's still going: it comes in the next update", () => {
    const feed = createFeed("fastForward");
    feed.tick(at(0));
    feed.event(finished, at(0));
    expect(feed.hello(at(0)).past).toEqual([]);
    feed.flush();
    expect(feed.hello(at(0)).past).toHaveLength(1);
  });
});

describe("forViewers", () => {
  it("never gives away what a video is about before it's up", () => {
    const world = createWorld(0, true);
    const draft = { filmedAt: 1, mess: 0, fromKimisIdea: false, idea: "THE JOKE", tooMuchLike: { filmedAt: 2, title: "Night five" }, list: { title: "Fridge", shots: [], caption: "THE JOKE" } };
    const { live } = world.content;
    const sent = forViewers({ ...world, content: { ...world.content, drafts: [draft], posting: draft, live: { ...live!, goingUp: [draft] } } });
    expect(JSON.stringify(sent)).not.toMatch(/THE JOKE|Night five/);
  });

  it("leaves out the videos that are up: ten of them, in every step of a day, would be most of what's sent", () => {
    const world = createWorld(0, true);
    const posted = [{ filmedAt: 1, postedAt: 1, upAt: 1, list: { title: "Fridge", shots: [], caption: "" }, views: 3, likes: 1, result: null }];
    expect(forViewers({ ...world, content: { ...world.content, posted } }).content.posted).toEqual([]);
  });
});

describe("forViewers: what he looked up", () => {
  it("isn't in every update, as it only ever grows: the history says what he made of it", () => {
    const world = createWorld(START);
    const topic = { name: "bees", from: null, status: "meh" as const, score: 4, touchedAt: START, summary: "", facts: [], ratings: [], milestones: [] };
    expect(forViewers({ ...world, interests: { ...world.interests, online: true, topics: [topic] } })).toEqual(forViewers(world));
  });
});
