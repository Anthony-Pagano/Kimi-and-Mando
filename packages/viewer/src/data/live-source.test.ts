import { PROTOCOL_VERSION, type Clock, type PastMoment } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VISUALS } from "../config/visuals";
import { kimiTurn, mandoTurn } from "../ui/test-entries";
import type { WorldUpdate } from "./feed";
import { createLiveSource, livePace, openedLate, readMessage, type Connection, type SocketLike } from "./live-source";
import { mockStartState } from "./mock-script";

const state = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const clock: Clock = { speed: "fastForward", rentDueAt: 0, week: 1 };
const hello = (backlog: unknown[] = [], protocol = PROTOCOL_VERSION): string => JSON.stringify({ type: "hello", protocol, state, clock, backlog });
const update = (log: unknown[], speed: Clock["speed"] = "fastForward"): string => JSON.stringify({ type: "update", state, clock: { ...clock, speed }, log });

/** A stand-in socket the test drives: it opens, receives and closes when told. */
class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((message: { data: unknown }) => void) | null = null;
  onclose: ((event?: { code: number }) => void) | null = null;
  readyState = 0;
  sent: string[] = [];
  closed = false;
  constructor(readonly url: string) {}
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    this.closed = true;
    this.readyState = 3;
    this.onclose?.();
  }
  /** The server end: open, say something, or drop. */
  opens(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  says(data: string): void {
    this.onmessage?.({ data });
  }
  drops(code?: number): void {
    this.readyState = 3;
    this.onclose?.(code === undefined ? undefined : { code });
  }
}

/** The real time the source reads (a stand-in for the page's clock), in milliseconds. */
let realNow = 0;
/** The time on the visitor's own clock. */
let clockNow = 0;

function setUp() {
  realNow = 0;
  const sockets: FakeSocket[] = [];
  const source = createLiveSource({
    url: "ws://127.0.0.1:9999/",
    retrySeconds: 3,
    fullRetrySeconds: 30,
    displayClock: VISUALS.displayClock,
    realNow: () => realNow,
    clockNow: () => clockNow,
    open: (url) => {
      const socket = new FakeSocket(url);
      sockets.push(socket);
      return socket;
    },
  });
  const updates: WorldUpdate[] = [];
  source.subscribe((each) => updates.push(each));
  const connections: Connection[] = [];
  source.watchConnection((each) => connections.push(each));
  const last = (): FakeSocket => sockets.at(-1)!;
  return { source, sockets, updates, connections, last };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the live world source", () => {
  it("connects to the address, and passes on the hello's world, clock and backlog", () => {
    const { source, sockets, updates, last } = setUp();
    source.start();
    expect(sockets.map((socket) => socket.url)).toEqual(["ws://127.0.0.1:9999/"]);
    last().opens();
    const backlog = [mandoTurn(1, "Earlier.")];
    last().says(hello(backlog));
    expect(updates).toEqual([{ state, clock, log: [], backlog, pace: expect.any(Number), until: expect.any(Number) }]);
    expect(source.connection).toBe("live");
  });

  it("passes on how his needs went over the last game day, oldest first, from the hello's past", () => {
    const { source, updates, last } = setUp();
    source.start();
    last().opens();
    const moment = (minutesAgo: number, energy: number): PastMoment => ({
      state: { ...state, time: state.time - minutesAgo * 60_000, mando: { ...state.mando, needs: { ...state.mando.needs, energy } } },
      clock,
      log: [],
    });
    const past = [moment(10, 80), moment(5, 70), moment(0, 60)];
    last().says(JSON.stringify({ ...JSON.parse(hello()), past }));
    expect(updates[0]!.needsBefore).toEqual(past.map((each) => ({ at: each.state.time, needs: each.state.mando.needs })));
    // The moments themselves go along, for looking back.
    expect(updates[0]!.past).toEqual(past);
    // Only with the hello: after it, each update says how he is now.
    last().says(update([]));
    expect(updates[1]!.needsBefore).toBeUndefined();
    expect(updates[1]!.past).toBeUndefined();
  });

  it("tells a world with no past yet (a new game) from a server that sends none", () => {
    const { source, updates, last } = setUp();
    source.start();
    last().opens();
    last().says(hello());
    last().says(JSON.stringify({ ...JSON.parse(hello()), past: [] }));
    expect(updates.map(({ needsBefore }) => needsBefore)).toEqual([undefined, []]);
  });

  it("passes on each update's world, clock and log, and nothing before the hello", () => {
    const { source, updates, last } = setUp();
    source.start();
    last().opens();
    last().says(update([mandoTurn(1, "Too early.")]));
    expect(updates).toEqual([]);
    last().says(hello());
    const log = [mandoTurn(2, "Ugh."), kimiTurn(3, "Rent!", "Rent!", "aloud")];
    last().says(update(log));
    // An update with an empty log: only the clock changed (a speed change).
    last().says(update([], "paused"));
    expect(updates.slice(1)).toEqual([
      { state, clock, log, pace: expect.any(Number), until: expect.any(Number) },
      { state, clock: { ...clock, speed: "paused" }, log: [], pace: 0, until: expect.any(Number) },
    ]);
  });

  it("skips anything it can't read, and carries on", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { source, updates, last } = setUp();
    source.start();
    last().opens();
    last().says(hello());
    for (const junk of ["not json", "{}", JSON.stringify({ type: "update", state, clock }), JSON.stringify({ type: "shout" })]) last().says(junk);
    expect(warn).toHaveBeenCalledTimes(4);
    last().says(update([mandoTurn(1, "Still here.")]));
    expect(updates).toHaveLength(2);
  });

  it("reads messages by their outline", () => {
    expect(readMessage(hello())).toMatchObject({ kind: "message", message: { type: "hello" } });
    expect(readMessage(update([]))).toMatchObject({ kind: "message", message: { type: "update" } });
    expect(readMessage(42)).toEqual({ kind: "unreadable" });
    expect(readMessage(JSON.stringify({ type: "hello", protocol: PROTOCOL_VERSION, state, clock }))).toEqual({ kind: "unreadable" });
    expect(readMessage(JSON.stringify({ type: "update", state: null, clock, log: [] }))).toEqual({ kind: "unreadable" });
    // Another protocol's hello is recognised by its version alone, however the rest of it looks.
    expect(readMessage(JSON.stringify({ type: "hello", protocol: PROTOCOL_VERSION + 1, world: {} }))).toEqual({
      kind: "otherProtocol",
      protocol: PROTOCOL_VERSION + 1,
    });
  });

  it("tries again every few seconds when the connection drops, and catches up from the next hello", () => {
    const { source, sockets, updates, connections, last } = setUp();
    source.start();
    last().opens();
    last().says(hello());
    last().drops();
    expect(source.connection).toBe("connecting");
    vi.advanceTimersByTime(2999);
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(2);
    // The server is still down: it fails, and tries again.
    last().drops();
    vi.advanceTimersByTime(3000);
    expect(sockets).toHaveLength(3);
    last().opens();
    // Updates on the new connection wait for its hello.
    last().says(update([mandoTurn(5, "Missed.")]));
    expect(updates).toHaveLength(1);
    const backlog = [mandoTurn(5, "Missed.")];
    last().says(hello(backlog));
    expect(updates.at(-1)!.backlog).toEqual(backlog);
    expect(connections).toEqual(["live", "connecting", "live"]);
  });

  it("gives up on a server speaking another protocol, and says why", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { source, sockets, updates, last } = setUp();
    source.start();
    last().opens();
    last().says(hello([], PROTOCOL_VERSION + 1));
    expect(updates).toEqual([]);
    expect(source.connection).toBe("incompatible");
    expect(error).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
  });

  it("gives up on an address that isn't a WebSocket address, and says so", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const source = createLiveSource({
      url: "not an address",
      retrySeconds: 3,
      fullRetrySeconds: 30,
      displayClock: VISUALS.displayClock,
      open: () => {
        throw new SyntaxError("The URL 'not an address' is invalid.");
      },
    });
    expect(() => source.start()).not.toThrow();
    expect(source.connection).toBe("badAddress");
    expect(error).toHaveBeenCalledWith(expect.stringContaining("not an address"), expect.anything());
  });

  it("ignores an old connection that closes late, after a stop and start", () => {
    const { source, sockets, last } = setUp();
    source.start();
    const old = last();
    // Like a browser, the old socket says it has closed only later.
    old.close = () => {
      old.closed = true;
    };
    source.stop();
    source.start();
    last().opens();
    last().says(hello());
    old.drops();
    expect(source.connection).toBe("live");
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(2);
    // Nor do its late messages count.
    old.says(update([mandoTurn(9, "From the old connection.")]));
    source.setSpeed("paused");
    expect(last().sent).toHaveLength(1);
  });

  it("says when the apartment is full, and tries again less often", () => {
    const { source, sockets, last } = setUp();
    source.start();
    last().opens();
    last().drops(1013);
    expect(source.connection).toBe("full");
    vi.advanceTimersByTime(29_000);
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(1_000);
    expect(sockets).toHaveLength(2);
    expect(source.connection).toBe("full"); // still, until there's a place
    last().opens();
    last().says(hello());
    expect(source.connection).toBe("live");
    last().drops();
    vi.advanceTimersByTime(3_000);
    expect(sockets).toHaveLength(3); // an ordinary drop is tried again soon
  });

  it("stops: closes, and doesn't try again", () => {
    const { source, sockets, last } = setUp();
    source.start();
    last().opens();
    source.stop();
    expect(sockets[0]!.closed).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
  });

  it("sends a speed change only while connected and greeted", () => {
    const { source, last } = setUp();
    source.start();
    source.setSpeed("paused");
    last().opens();
    source.setSpeed("paused");
    last().says(hello());
    source.setSpeed("realTime");
    expect(last().sent).toEqual([JSON.stringify({ type: "setSpeed", speed: "realTime" })]);
    last().drops();
    source.setSpeed("fastForward");
    expect(last().sent).toHaveLength(1);
  });

  it("gives a late listener the world as it is now, without the history", () => {
    const { source, last } = setUp();
    source.start();
    last().opens();
    last().says(hello([mandoTurn(1, "Earlier.")]));
    const late: WorldUpdate[] = [];
    source.subscribe((each) => late.push(each));
    expect(late).toEqual([{ state, clock, log: [] }]);
  });

  it("says how fast game time runs: as the clock says, or measured in fast-forward", () => {
    expect(livePace([], "realTime")).toBe(1);
    expect(livePace([{ gameMs: 0, realMs: 0 }], "paused")).toBe(0);
    // Too few updates to measure yet: stand still rather than guess.
    expect(livePace([{ gameMs: 0, realMs: 0 }], "fastForward")).toBe(0);
    // 10 game minutes in 2 real seconds, over three updates.
    const history = [
      { gameMs: 0, realMs: 0 },
      { gameMs: 300_000, realMs: 1000 },
      { gameMs: 600_000, realMs: 2000 },
    ];
    expect(livePace(history, "fastForward")).toBe(300);
  });

  it("gives each update a pace, and a limit a little past its time", () => {
    const { source, updates, last } = setUp();
    source.start();
    last().opens();
    last().says(hello());
    const limit = state.time + VISUALS.displayClock.maxAheadMinutes * 60_000;
    expect(updates.at(-1)).toMatchObject({ pace: 0, until: limit });
    realNow = 1000;
    last().says(update([], "realTime"));
    expect(updates.at(-1)).toMatchObject({ pace: 1, until: limit });
  });

  it("in real time, says how long ago the world was like this as the page opens on it, but not at the steps after", () => {
    const { source, updates, last } = setUp();
    clockNow = state.time + 3 * 60_000;
    source.start();
    last().opens();
    last().says(JSON.stringify({ ...JSON.parse(hello()), clock: { ...clock, speed: "realTime" } }));
    expect(updates.at(-1)!.ago).toBe(3 * 60_000);
    last().says(update([], "realTime"));
    expect(updates.at(-1)).not.toHaveProperty("ago");
    // The connection dropped and is back: it's somewhere between two steps again.
    last().drops();
    vi.advanceTimersByTime(3000);
    last().opens();
    clockNow += 60_000;
    last().says(JSON.stringify({ ...JSON.parse(hello()), clock: { ...clock, speed: "realTime" } }));
    expect(updates.at(-1)!.ago).toBe(4 * 60_000);
  });

  it("goes by the visitor's clock for one step at most, and not at all if it's plainly wrong", () => {
    const late = (minutes: number, speed: Clock["speed"] = "realTime"): number => openedLate(0, speed, minutes * 60_000, VISUALS.displayClock) / 60_000;
    expect(late(2)).toBe(2);
    // The next step is a little slow to come (the AI is thinking).
    expect(late(5.5)).toBe(5);
    expect(late(-60)).toBe(0);
    expect(late(60)).toBe(0);
    expect(late(2, "fastForward")).toBe(0);
    expect(late(2, "paused")).toBe(0);
  });

  describe("the pace in fast-forward", () => {
    /** Says an update at `minutes` past the start, arriving at `seconds` of real time. */
    function tick(socket: FakeSocket, minutes: number, seconds: number, speed: Clock["speed"] = "fastForward"): void {
      realNow = seconds * 1000;
      socket.says(JSON.stringify({ type: "update", state: { ...state, time: state.time + minutes * 60_000 }, clock: { ...clock, speed }, log: [] }));
    }

    it("is measured from the updates as they arrive", () => {
      const { source, updates, last } = setUp();
      source.start();
      last().opens();
      last().says(hello());
      tick(last(), 5, 1);
      expect(updates.at(-1)!.pace).toBe(300);
      // Twice as slow from here on: once the quick ones are out of the sample, so is the pace.
      for (const step of [1, 2, 3, 4]) tick(last(), 5 + 5 * step, 1 + 2 * step);
      expect(updates.at(-1)!.pace).toBe(150);
    });

    it("leaves out the time it was paused", () => {
      const { source, updates, last } = setUp();
      source.start();
      last().opens();
      last().says(hello());
      tick(last(), 5, 1);
      tick(last(), 5, 2, "paused");
      expect(updates.at(-1)!.pace).toBe(0);
      // A minute later, on again: nothing to measure yet, then the real pace straight away.
      tick(last(), 5, 60);
      expect(updates.at(-1)!.pace).toBe(0);
      tick(last(), 10, 61);
      expect(updates.at(-1)!.pace).toBe(300);
    });

    it("leaves out the time it was disconnected", () => {
      const { source, updates, last } = setUp();
      source.start();
      last().opens();
      last().says(hello());
      tick(last(), 5, 1);
      last().drops();
      vi.advanceTimersByTime(3000);
      realNow = 60_000;
      last().opens();
      last().says(hello());
      tick(last(), 5, 61);
      expect(updates.at(-1)!.pace).toBe(300);
    });
  });
});
