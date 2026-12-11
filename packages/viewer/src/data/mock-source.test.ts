import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorldUpdate } from "./feed";
import { createMockSource } from "./mock-source";
import type { Beat } from "./mock-script";

// A tiny script, so each test can say exactly what should happen. The real
// day (MOCK_DAY) has its own tests in mock-script.test.ts.
const SCRIPT: readonly Beat[] = [
  { at: "06:45", who: "kimi", action: "wait", minutes: 0, thought: "Let him sleep.", speech: "" },
  {
    at: "08:00",
    who: "mando",
    action: "workShift",
    minutes: 240,
    room: "away",
    endRoom: "livingArea",
    thought: "Rent's rent.",
    speech: "Fine, one shift.",
  },
  {
    at: "09:00",
    who: "kimi",
    action: "leaveNote",
    minutes: 5,
    thought: "He'll see it when he's back.",
    speech: "Proud of you.",
  },
  {
    at: "13:00",
    who: "mando",
    action: "postContent",
    minutes: 5,
    room: "livingArea",
    thought: "Go, video.",
    speech: "",
    onFinish: [{ type: "contentPosted", outcome: "flop", coins: 1, followers: 2 }],
  },
  {
    at: "22:00",
    who: "mando",
    action: "sleep",
    minutes: 540,
    room: "bedroom",
    thought: "Night.",
    speech: "",
  },
];

const MIDNIGHT = Date.parse("2026-12-09T00:00:00+11:00");
const BEAT_MS = 1000;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const at = (hours: number, minutes = 0): number => MIDNIGHT + (hours * 60 + minutes) * MINUTE;

describe("createMockSource", () => {
  let updates: WorldUpdate[];
  let source: ReturnType<typeof createMockSource>;

  beforeEach(() => {
    vi.useFakeTimers();
    updates = [];
    source = createMockSource({ script: SCRIPT, firstMidnight: MIDNIGHT, beatIntervalMs: BEAT_MS });
    source.subscribe((update) => updates.push(update));
  });

  afterEach(() => {
    source.stop();
    vi.useRealTimers();
  });

  /** Starts the source and plays `beats` beats. Returns the latest update. */
  function play(beats: number): WorldUpdate {
    source.start();
    vi.advanceTimersByTime(beats * BEAT_MS);
    return updates.at(-1)!;
  }

  it("sends nothing until started", () => {
    vi.advanceTimersByTime(10 * BEAT_MS);
    expect(updates).toHaveLength(0);
  });

  it("starts with Mando asleep in the bedroom and nothing happened yet", () => {
    const first = play(0);
    expect(updates).toHaveLength(1);
    expect(first.state.mando.location).toBe("bedroom");
    expect(first.state.mando.activity?.action).toBe("sleep");
    expect(first.events).toEqual([]);
    expect(first.minds).toEqual([]);
  });

  it("plays one beat per interval, at the beat's game time", () => {
    play(1);
    expect(updates).toHaveLength(2);
    expect(updates[1]!.state.time).toBe(at(6, 45));
  });

  it("sends Kimi's silent wait as a thought only", () => {
    const update = play(1);
    expect(update.minds).toEqual([
      {
        who: "kimi",
        at: at(6, 45),
        response: { thought: "Let him sleep.", speech: "", action: "wait" },
      },
    ]);
    expect(update.events).toEqual([]);
    expect(update.state.kimi.activity).toBeNull();
  });

  it("wakes him when his sleep ends, before his next action starts", () => {
    const update = play(2);
    const [finished, started] = update.events;
    // The start state's sleep began at 22:00 the night before: 9 hours → 07:00.
    expect(finished).toEqual({ type: "actionFinished", at: at(7), action: "sleep" });
    expect(started).toEqual({ type: "actionStarted", at: at(8), action: "workShift", minutes: 240 });
  });

  it("shows a started action in the state, the events and his mind", () => {
    const update = play(2);
    expect(update.state.mando.location).toBe("away");
    expect(update.state.mando.activity).toEqual({
      action: "workShift",
      startedAt: at(8),
      endsAt: at(12),
    });
    expect(update.minds).toEqual([
      {
        who: "mando",
        at: at(8),
        response: {
          thought: "Rent's rent.",
          speech: "Fine, one shift.",
          action: "workShift",
          minutes: 240,
        },
      },
    ]);
  });

  it("gives Kimi's action her words, in the event and in her activity", () => {
    const update = play(3);
    expect(update.events).toEqual([
      { type: "kimiActionStarted", at: at(9), action: "leaveNote", words: "Proud of you." },
    ]);
    expect(update.state.kimi.activity).toEqual({
      action: "leaveNote",
      startedAt: at(9),
      endsAt: at(9, 5),
      words: "Proud of you.",
    });
  });

  it("finishes actions once their time is up, oldest first, and moves him to the end room", () => {
    const update = play(4);
    expect(update.events).toEqual([
      { type: "kimiActionFinished", at: at(9, 5), action: "leaveNote", words: "Proud of you." },
      { type: "actionFinished", at: at(12), action: "workShift" },
      { type: "actionStarted", at: at(13), action: "postContent", minutes: 5 },
    ]);
    expect(update.state.kimi.activity).toBeNull();
    expect(update.state.mando.location).toBe("livingArea");
  });

  it("sends an action's finishing events when it ends", () => {
    const update = play(5);
    expect(update.events.slice(0, 2)).toEqual([
      { type: "actionFinished", at: at(13, 5), action: "postContent" },
      {
        type: "contentPosted",
        at: at(13, 5),
        outcome: "flop",
        coins: 1,
        followers: 2,
      },
    ]);
  });

  it("loops the day, 24 hours later", () => {
    play(SCRIPT.length + 1);
    expect(updates.at(-1)!.state.time).toBe(at(6, 45) + DAY);
  });

  it("never sends time backwards, over several days", () => {
    play(SCRIPT.length * 3);
    for (let i = 1; i < updates.length; i++) {
      expect(updates[i]!.state.time).toBeGreaterThan(updates[i - 1]!.state.time);
      for (const event of updates[i]!.events) {
        expect(event.at).toBeLessThanOrEqual(updates[i]!.state.time);
        expect(event.at).toBeGreaterThan(updates[i - 1]!.state.time);
      }
    }
  });

  it("stops sending when stopped", () => {
    play(1);
    source.stop();
    vi.advanceTimersByTime(10 * BEAT_MS);
    expect(updates).toHaveLength(2);
  });

  it("stops sending to a listener that unsubscribes, and catches up a late one", () => {
    const late: WorldUpdate[] = [];
    play(1);
    const unsubscribe = source.subscribe((update) => late.push(update));
    // A late listener gets the latest update straight away, to draw the world.
    expect(late).toEqual([updates.at(-1)]);
    unsubscribe();
    vi.advanceTimersByTime(BEAT_MS);
    expect(late).toHaveLength(1);
    expect(updates).toHaveLength(3);
  });

  it("doesn't double up when started twice", () => {
    source.start();
    play(1);
    expect(updates).toHaveLength(2);
  });
});
