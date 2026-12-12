import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { LogEntry, UpdateListener, WorldSource, WorldUpdate } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { followWorld } from "./follow-world";
import { createHistoryStore } from "./history-store";
import { kimiTurn, mandoTurn } from "./test-entries";

const state = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

/** A source that sends whatever the test tells it to. */
function fakeSource() {
  const listeners = new Set<UpdateListener>();
  const source: WorldSource = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {},
    stop() {},
  };
  const send = (log: LogEntry[], backlog?: LogEntry[]): void => {
    for (const listener of listeners) listener({ state, log, ...(backlog ? { backlog } : {}) });
  };
  return { source, send };
}

describe("following the world", () => {
  it("passes on only entries not seen before, to the characters and the bubbles", () => {
    const { source, send } = fakeSource();
    const history = createHistoryStore(VISUALS.history.limit);
    const applied: WorldUpdate[] = [];
    const shown: (readonly LogEntry[])[] = [];
    followWorld(source, history, {
      director: { apply: (update) => applied.push(update), catchUp: () => {} },
      bubbles: { show: (update) => shown.push(update.log) },
    });

    const line = kimiTurn(1, "Come on.", "Rent's due Monday.", "aloud");
    send([line]);
    // The same update again (a reconnect re-sends the latest): the state still
    // goes through, but no line is new, so Kimi doesn't react twice.
    send([line]);
    send([line, mandoTurn(2, "Ugh.")]);

    expect(applied.map((update) => update.log.length)).toEqual([1, 0, 1]);
    expect(applied.every((update) => update.state === state)).toBe(true);
    expect(shown.map((entries) => entries.length)).toEqual([1, 0, 1]);
    expect(history.all()).toHaveLength(2);
  });

  it("on connecting, makes the backlog the history and only catches up the moods: nothing pops up", () => {
    const { source, send } = fakeSource();
    const history = createHistoryStore(VISUALS.history.limit);
    const applied: WorldUpdate[] = [];
    const shown: (readonly LogEntry[])[] = [];
    const caughtUp: (readonly LogEntry[])[] = [];
    followWorld(source, history, {
      director: { apply: (update) => applied.push(update), catchUp: (entries) => caughtUp.push(entries) },
      bubbles: { show: (update) => shown.push(update.log) },
    });
    send([mandoTurn(1, "Before the connection dropped.")]);

    const backlog = [mandoTurn(5, "Earlier today."), kimiTurn(6, "Rent's due Monday.", "Rent!", "aloud")];
    send([], backlog);
    expect(history.all()).toEqual(backlog);
    expect(caughtUp).toEqual([backlog]);
    // The world itself still goes through, with nothing new to react to.
    expect(applied.at(-1)!.log).toEqual([]);
    expect(shown.at(-1)).toEqual([]);
    // Lines from the backlog re-sent in an update are not new.
    send([backlog[1]!, mandoTurn(7, "Fine.")]);
    expect(applied.at(-1)!.log).toEqual([mandoTurn(7, "Fine.")]);
  });
});
