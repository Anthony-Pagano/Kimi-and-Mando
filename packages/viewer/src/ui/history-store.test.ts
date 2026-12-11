import { describe, expect, it } from "vitest";
import { createHistoryStore, inTab, timeOf } from "./history-store";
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

  it("puts a backlog into the history in time order, without reporting it as new", () => {
    const store = createHistoryStore(100);
    store.add([mandoTurn(10, "now")]);
    store.addBacklog([mandoTurn(1, "long ago"), kimiTurn(5, "a while ago")]);
    expect(store.all().map(timeOf)).toEqual([1, 5, 10]);
    // The backlog's lines are known now: re-sent, they're not new.
    expect(store.add([mandoTurn(1, "long ago")])).toEqual([]);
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
    store.addBacklog([kimiTurn(0, "b")]);
    expect(calls).toBe(2);
    stop();
    store.add([mandoTurn(2, "c")]);
    expect(calls).toBe(2);
  });

  it("puts each entry in its character's tab, and world events in every tab", () => {
    const mine = mandoTurn(1, "a");
    const hers = reflection("kimi", 2, 1, "A long week.");
    const world = event({ type: "newWeek", at: 3, points: 100 });
    expect([inTab(mine, "mando"), inTab(mine, "kimi"), inTab(mine, "both")]).toEqual([true, false, true]);
    expect([inTab(hers, "mando"), inTab(hers, "kimi"), inTab(hers, "both")]).toEqual([false, true, true]);
    expect([inTab(world, "mando"), inTab(world, "kimi"), inTab(world, "both")]).toEqual([true, true, true]);
  });
});
