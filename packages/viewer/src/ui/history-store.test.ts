import { describe, expect, it } from "vitest";
import { timeOf } from "../data/feed";
import { createHistoryStore, inTab } from "./history-store";
import { event, kimiTurn, mandoTurn, reflection } from "./test-entries";

describe("the history store", () => {
  it("reports only entries it hasn't seen before", () => {
    const store = createHistoryStore(100);
    const first = [mandoTurn(1, "a"), kimiTurn(2, "b")];
    expect(store.add(first)).toEqual(first);
    // The same update again (a re-sent update): nothing new.
    expect(store.add(first)).toEqual([]);
    const third = mandoTurn(3, "c");
    expect(store.add([...first, third])).toEqual([third]);
    expect(store.all()).toHaveLength(3);
  });

  it("tells apart two lines that differ only in time", () => {
    const store = createHistoryStore(100);
    store.add([mandoTurn(1, "same")]);
    expect(store.add([mandoTurn(2, "same")])).toHaveLength(1);
  });

  it("starts over from a backlog: it becomes the whole history, in time order", () => {
    const store = createHistoryStore(100);
    store.add([mandoTurn(10, "from before the connection dropped")]);
    store.restart([kimiTurn(5, "a while ago"), mandoTurn(1, "long ago")]);
    expect(store.all().map(timeOf)).toEqual([1, 5]);
    // The backlog's lines are known now: re-sent, they're not new. The old line is forgotten.
    expect(store.add([mandoTurn(1, "long ago")])).toEqual([]);
    expect(store.add([mandoTurn(10, "from before the connection dropped")])).toHaveLength(1);
  });

  it("keeps at most `limit` entries, dropping the oldest", () => {
    const store = createHistoryStore(3);
    store.add([1, 2, 3, 4, 5].map((at) => mandoTurn(at, `t${at}`)));
    expect(store.all().map(timeOf)).toEqual([3, 4, 5]);
  });

  it("tells listeners when entries arrive, not when nothing's new", () => {
    const store = createHistoryStore(10);
    let calls = 0;
    const stop = store.subscribe(() => calls++);
    store.add([mandoTurn(1, "a")]);
    store.add([mandoTurn(1, "a")]);
    store.restart([kimiTurn(0, "b"), mandoTurn(1, "a")]);
    expect(calls).toBe(2);
    // A restart is one change, told once, even with nothing in it.
    store.restart([]);
    expect(calls).toBe(3);
    stop();
    store.add([mandoTurn(2, "c")]);
    expect(calls).toBe(3);
  });

  it("puts each entry in its character's tab, and world events in every tab", () => {
    const mine = mandoTurn(1, "a");
    const hers = reflection("kimi", 2, 1, "A long week.");
    const world = event({ type: "newWeek", at: 3, points: 100 });
    expect([inTab(mine, "mando"), inTab(mine, "kimi"), inTab(mine, "both")]).toEqual([true, false, true]);
    expect([inTab(hers, "mando"), inTab(hers, "kimi"), inTab(hers, "both")]).toEqual([false, true, true]);
    expect([inTab(world, "mando"), inTab(world, "kimi"), inTab(world, "both")]).toEqual([true, true, true]);
  });

  it("recognises a re-sent entry written down a little differently", () => {
    const store = createHistoryStore(100);
    const turn = mandoTurn(1, "Hm.", "Hi.", "aloud");
    store.add([turn]);
    // Same turn, fields in another order and with an extra optional field.
    const mind = turn.kind === "mind" ? turn.mind : (null as never);
    const reordered = { mind: { words: mind.words, reason: mind.reason, outcome: mind.outcome, response: { ...mind.response, mood: "bored" }, who: mind.who, at: mind.at }, kind: "mind" } as never;
    expect(store.add([reordered])).toEqual([]);
    const news = event({ type: "newWeek", at: 5, points: 100 });
    store.add([news]);
    expect(store.add([{ event: { points: 100, at: 5, type: "newWeek" }, kind: "event" }])).toEqual([]);
  });

  it("ignores a re-sent entry older than everything a full history keeps", () => {
    const store = createHistoryStore(3);
    store.add([1, 2, 3, 4].map((at) => mandoTurn(at, `t${at}`)));
    // t1 was dropped when t4 came: sent again, it isn't new.
    expect(store.add([mandoTurn(1, "t1")])).toEqual([]);
    expect(store.all().map(timeOf)).toEqual([2, 3, 4]);
  });
});
