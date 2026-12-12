import type { Clock } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { event, kimiTurn, mandoTurn, noAnswerTurn } from "../ui/test-entries";
import type { LogEntry, Mind, Moment, UpdateListener, WorldSource, WorldUpdate } from "./feed";
import { createLookBack } from "./look-back";
import { mockStartState } from "./mock-script";

const MIN = 60_000;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
/** Game time: this many minutes after the start. */
const T = (minutes: number): number => start.time + minutes * MIN;
const clock: Clock = { speed: "realTime", rentDueAt: T(5000), week: 1 };
/** The world at a time, with his hunger counting the minutes, so every moment can be told apart. */
const worldAt = (minutes: number) => ({ ...start, time: T(minutes), mando: { ...start.mando, needs: { ...start.mando.needs, hunger: minutes } } });
const needsAt = (minutes: number) => ({ at: T(minutes), needs: worldAt(minutes).mando.needs });
const moment = (minutes: number): Moment => ({ state: worldAt(minutes), clock, log: [] });
const update = (minutes: number, log: LogEntry[] = [], more: Partial<WorldUpdate> = {}): WorldUpdate => ({ state: worldAt(minutes), clock, log, ...more });
const mindOf = (entry: LogEntry): Mind => (entry as Extract<LogEntry, { kind: "mind" }>).mind;

/** A look back over a source the test drives, and everything the page is sent. */
function setUp({ historyLimit = 500 } = {}) {
  const listeners = new Set<UpdateListener>();
  const calls: string[] = [];
  const source: WorldSource = {
    subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    start: () => calls.push("start"),
    stop: () => calls.push("stop"),
  };
  const real = { now: 1000 };
  const lookBack = createLookBack(source, { hours: 24, historyLimit, realNow: () => real.now });
  const sent: WorldUpdate[] = [];
  lookBack.subscribe((each) => sent.push(each));
  let told = 0;
  lookBack.watch(() => told++);
  const send = (each: WorldUpdate): void => {
    for (const listener of listeners) listener(each);
  };
  return { lookBack, send, sent, real, calls, last: () => sent.at(-1)!, told: () => told, times: () => lookBack.moments.map(({ state }) => (state.time - start.time) / MIN) };
}

describe("watching live", () => {
  it("passes every update on as it is, and keeps each moment", () => {
    const { lookBack, send, sent, times } = setUp();
    const updates = [update(0, [], { backlog: [], past: [moment(-10), moment(-5), moment(0)] }), update(5), update(10)];
    updates.forEach(send);
    expect(sent).toHaveLength(3);
    sent.forEach((each, index) => expect(each).toBe(updates[index]));
    expect(times()).toEqual([-10, -5, 0, 5, 10]);
    expect(lookBack.at).toBeNull();
  });

  it("starts with now, if the source doesn't know what came before", () => {
    const { send, times } = setUp();
    send(update(0, [], { backlog: [] }));
    expect(times()).toEqual([0]);
  });

  it("gives a late listener the latest update, and starts and stops its source", () => {
    const { lookBack, send, calls } = setUp();
    const first = update(0);
    send(first);
    const late: WorldUpdate[] = [];
    const stop = lookBack.subscribe((each) => late.push(each));
    expect(late).toEqual([first]);
    stop();
    send(update(5));
    expect(late).toHaveLength(1);
    lookBack.start();
    lookBack.stop();
    expect(calls).toEqual(["start", "stop"]);
  });

  it("lets go of moments more than a day older than the newest, and keeps one exactly a day old", () => {
    const { send, times } = setUp();
    for (const minutes of [0, 5, 24 * 60 + 5]) send(update(minutes));
    expect(times()).toEqual([5, 24 * 60 + 5]);
  });

  it("keeps one moment for a time: a speed change sends the same one again", () => {
    const { lookBack, send, times } = setUp();
    send(update(0));
    send(update(0, [], { clock: { ...clock, speed: "paused" } }));
    expect(times()).toEqual([0]);
    expect(lookBack.moments[0]!.clock!.speed).toBe("paused");
  });

  it("starts over when time goes back: that's a new game", () => {
    const { lookBack, send, times } = setUp();
    send(update(0, [mandoTurn(T(0), "Old.")]));
    send(update(5));
    send(update(-60));
    expect(times()).toEqual([-60]);
    expect(lookBack.history).toEqual([]);
  });

  it("keeps no more history than the page shows", () => {
    const { lookBack, send } = setUp({ historyLimit: 2 });
    for (const minutes of [0, 5, 10]) send(update(minutes, [mandoTurn(T(minutes), `At ${minutes}`)]));
    expect(lookBack.history).toEqual([mandoTurn(T(5), "At 5"), mandoTurn(T(10), "At 10")]);
  });
});

describe("looking back", () => {
  const early = kimiTurn(T(-10), "Is he up?", "Morning!", "aloud");
  const his = mandoTurn(T(0), "Ugh.", "Five more minutes.", "aloud");
  const noAnswer = noAnswerTurn(T(5), "kimi", "failed", "down");
  const started = event({ type: "actionStarted", at: T(0), action: "scrollPhone", minutes: 15 });
  const later = kimiTurn(T(10), "Still in bed.");

  function aDay() {
    const all = setUp();
    all.send(update(-5, [], { backlog: [early], past: [moment(-10), moment(-5)], needsBefore: [needsAt(-10), needsAt(-5)] }));
    all.send(update(0, [his, started], { pace: 1, until: T(10) }));
    all.send(update(5, [noAnswer], { pace: 1, until: T(15) }));
    all.send(update(10, [later], { pace: 1, until: T(20) }));
    return all;
  }

  it("sends the world as it was, standing still, with only what had happened by then", () => {
    const { lookBack, last } = aDay();
    lookBack.goTo(T(5));
    expect(last()).toEqual({
      state: worldAt(5),
      clock,
      log: [],
      backlog: [early, his, started, noAnswer],
      needsBefore: [needsAt(-10), needsAt(-5), needsAt(0)],
      pace: 0,
      jump: { to: "past", turn: mindOf(his) },
    });
    expect(lookBack.at).toBe(T(5));
  });

  it("goes to the last moment at or before the time asked for, or the first there is", () => {
    const { lookBack, last } = aDay();
    lookBack.goTo(T(9));
    expect(last().state.time).toBe(T(5));
    lookBack.goTo(T(-600));
    expect(last().state.time).toBe(T(-10));
    expect(lookBack.at).toBe(T(-10));
  });

  it("shows the words of the turn asked for, instead of the latest", () => {
    const { lookBack, last } = aDay();
    lookBack.goTo(T(5), mindOf(early));
    expect(last().jump).toEqual({ to: "past", turn: mindOf(early) });
  });

  it("has no words to show before anyone has had a turn", () => {
    const { lookBack, send, last } = setUp();
    send(update(0));
    send(update(5, [his]));
    lookBack.goTo(T(0));
    // His turn is from that very moment, so it shows; a day with no turns shows none.
    expect(last().jump).toEqual({ to: "past", turn: mindOf(his) });
    const quiet = setUp();
    quiet.send(update(0));
    quiet.lookBack.goTo(T(0));
    expect(quiet.last().jump).toEqual({ to: "past", turn: null });
  });

  it("can't go anywhere before there's a world", () => {
    const { lookBack, sent } = setUp();
    lookBack.goTo(T(0));
    lookBack.goLive();
    expect(sent).toEqual([]);
    expect(lookBack.at).toBeNull();
  });

  it("stays there as the world goes on, which it keeps for later", () => {
    const { lookBack, send, sent, times } = aDay();
    lookBack.goTo(T(0));
    const before = sent.length;
    send(update(15, [mandoTurn(T(15), "Up, then.")]));
    expect(sent).toHaveLength(before);
    expect(times()).toEqual([-10, -5, 0, 5, 10, 15]);
    expect(lookBack.history.at(-1)).toEqual(mandoTurn(T(15), "Up, then."));
  });

  it("goes back to now: the newest world with all that has happened, its time run on since it came", () => {
    const { lookBack, send, last, real } = aDay();
    lookBack.goTo(T(0));
    const turn = mandoTurn(T(15), "Up, then.");
    real.now = 50_000;
    send(update(15, [turn], { pace: 1, until: T(25) }));
    real.now = 230_000;
    lookBack.goLive();
    expect(last()).toEqual({
      state: worldAt(15),
      clock,
      log: [],
      backlog: [early, his, started, noAnswer, later, turn],
      needsBefore: [-10, -5, 0, 5, 10].map(needsAt),
      pace: 1,
      until: T(25),
      ago: 180_000,
      jump: { to: "now" },
    });
    expect(lookBack.at).toBeNull();
    send(update(20));
    expect(last()).toEqual(update(20));
  });

  it("going live while live changes nothing", () => {
    const { lookBack, sent } = aDay();
    const before = sent.length;
    lookBack.goLive();
    expect(sent).toHaveLength(before);
  });

  it("starts the page afresh at now when asked, but leaves a visitor who is looking back where they are", () => {
    const { lookBack, send, sent, real, last } = setUp();
    lookBack.startAfresh();
    expect(sent).toHaveLength(0);
    send(update(0, [], { backlog: [] }));
    send(update(5, [mandoTurn(T(5), "Missed.")], { pace: 1, until: T(15) }));
    real.now += 40_000;
    lookBack.startAfresh();
    expect(last()).toMatchObject({ state: worldAt(5), log: [], pace: 1, until: T(15), ago: 40_000, jump: { to: "now" } });
    expect(last().backlog).toEqual(lookBack.history);
    expect(lookBack.at).toBeNull();

    lookBack.goTo(T(0));
    const before = sent.length;
    lookBack.startAfresh();
    expect(sent).toHaveLength(before);
    expect(lookBack.at).toBe(T(0));
  });

  it("goes live when a new game starts", () => {
    const { lookBack, send, last, times } = aDay();
    lookBack.goTo(T(0));
    send(update(-600, [], { pace: 1 }));
    expect(lookBack.at).toBeNull();
    expect(times()).toEqual([-600]);
    expect(last()).toMatchObject({ state: worldAt(-600), backlog: [], jump: { to: "now" } });
  });

  it("stays there when the connection comes back, if that moment is still known", () => {
    const { lookBack, send, sent, times } = aDay();
    lookBack.goTo(T(0));
    const before = sent.length;
    send(update(20, [], { backlog: [his, later], past: [moment(0), moment(15), moment(20)] }));
    expect(sent).toHaveLength(before);
    expect(lookBack.at).toBe(T(0));
    expect(times()).toEqual([0, 15, 20]);
    expect(lookBack.history).toEqual([his, later]);
  });

  it("goes live when the connection comes back without that moment", () => {
    const { lookBack, send, last } = aDay();
    lookBack.goTo(T(0));
    send(update(20, [], { backlog: [later], past: [moment(15), moment(20)] }));
    expect(lookBack.at).toBeNull();
    expect(last()).toMatchObject({ state: worldAt(20), backlog: [later], jump: { to: "now" } });
  });

  it("tells its watchers whenever there's another moment, or the visitor is at another one", () => {
    const { lookBack, send, told } = aDay();
    const before = told();
    lookBack.goTo(T(0));
    expect(told()).toBe(before + 1);
    send(update(15));
    expect(told()).toBe(before + 2);
    lookBack.goLive();
    expect(told()).toBe(before + 3);
  });

  it("stays where it is even once that moment is too old to be kept", () => {
    const { lookBack, send, sent, times } = aDay();
    lookBack.goTo(T(-10));
    const before = sent.length;
    send(update(24 * 60));
    expect(times()[0]).toBe(0);
    expect(lookBack.at).toBe(T(-10));
    expect(sent).toHaveLength(before);
  });
});

describe("how far back it goes", () => {
  it("is as far as the world server keeps", async () => {
    // The sim's numbers, read as text with Node's file reader (the viewer doesn't depend on the sim).
    const fs = (await import("node:fs" as string)) as { readFileSync(path: URL, encoding: "utf8"): string };
    const dials = fs.readFileSync(new URL("../../../sim/src/config/dials.ts", import.meta.url), "utf8");
    expect(Number(/backlogHours: (\d+)/.exec(dials)![1])).toBe(VISUALS.lookBack.hours);
  });
});

describe("what happened in the newest moment", () => {
  const cooks = mandoTurn(T(0), "Food.", "", null, { action: "cookMeal" });
  const logs = (lookBack: { moments: readonly Moment[] }) => lookBack.moments.map(({ log }) => log);

  it("is kept as the page connects: the source gives it with the past, and then that same world as now", () => {
    const { lookBack, send } = setUp();
    send(update(0, [], { backlog: [cooks], past: [moment(-5), { ...moment(0), log: [cooks] }] }));
    expect(logs(lookBack)).toEqual([[], [cooks]]);
    expect(lookBack.history).toEqual([cooks]);
  });

  it("is kept as the same world comes again with another speed, or with more that happened in it", () => {
    const { lookBack, send } = setUp();
    send(update(0, [cooks]));
    send(update(0, [], { pace: 0 }));
    expect(logs(lookBack)).toEqual([[cooks]]);
    const tidies = kimiTurn(T(0), "Socks.", "", null, { action: "tidyApartment" });
    send(update(0, [tidies]));
    expect(logs(lookBack)).toEqual([[cooks, tidies]]);
  });

  it("isn't carried into a new game that starts at that very time", () => {
    const { lookBack, send } = setUp();
    send(update(0, [cooks]));
    send(update(0, [], { backlog: [], past: [] }));
    expect(logs(lookBack)).toEqual([[]]);
  });
});

describe("a world that was told late", () => {
  it("is as late again on the way back to live, and the time since on top of that", () => {
    const { lookBack, send, real, last } = setUp();
    send(update(-5, [], { backlog: [] }));
    send(update(0, [], { pace: 1, ago: 120_000 }));
    lookBack.goTo(T(-5));
    real.now += 60_000;
    lookBack.goLive();
    expect(last().ago).toBe(180_000);
  });
});

describe("his needs before a moment, on a page that has been open for more than a day", () => {
  it("are all there for the whole day before it, with no hole between what the source told and what the page kept", () => {
    const { lookBack, send, last } = setUp();
    const HOUR = 60;
    const past = Array.from({ length: 25 }, (_, index) => moment((index - 24) * HOUR));
    send(update(0, [], { backlog: [], past, needsBefore: past.slice(0, -1).map(({ state }) => ({ at: state.time, needs: state.mando.needs })) }));
    for (let hour = 1; hour <= 30; hour++) send(update(hour * HOUR));
    // 12 hours ago: the day before that began 36 hours ago.
    lookBack.goTo(T(18 * HOUR));
    const times = last().needsBefore!.map(({ at }) => (at - start.time) / MIN / HOUR);
    for (let hour = -6; hour < 18; hour++) expect(times).toContain(hour);
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
  });

  it("aren't kept for longer than any moment can ask for", () => {
    const { lookBack, send, last } = setUp();
    for (let hour = 0; hour <= 100; hour++) send(update(hour * 60));
    lookBack.goTo(T(100 * 60));
    expect(last().needsBefore!.length).toBeLessThanOrEqual(49);
  });
});
