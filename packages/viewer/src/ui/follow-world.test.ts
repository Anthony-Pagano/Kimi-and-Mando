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
  const send = (log: LogEntry[]): void => {
    for (const listener of listeners) listener({ state, log });
  };
  return { source, send };
}

describe("following the world", () => {
  it("passes on only entries not seen before, to the characters and the bubbles", () => {
    const { source, send } = fakeSource();
    const history = createHistoryStore(VISUALS.history.limit);
    const applied: WorldUpdate[] = [];
    const shown: (readonly LogEntry[])[] = [];
    followWorld(source, history, { director: { apply: (update) => applied.push(update) }, bubbles: { show: (entries) => shown.push(entries) } });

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
});
