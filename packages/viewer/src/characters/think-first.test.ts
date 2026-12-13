import type { WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { WorldUpdate } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { event, kimiTurn, mandoTurn, noAnswerTurn } from "../ui/test-entries";
import { createThinkFirst } from "./think-first";

const MINUTE = 60_000;
const base = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const T = base.time;

type Doing = NonNullable<WorldState["mando"]["activity"]>["action"];
/** A world `minutes` on, where he does this since then. */
function world(minutes: number, action: Doing | null, location: WorldState["mando"]["location"] = "bedroom", change: Partial<WorldState> = {}): WorldState {
  const time = T + minutes * MINUTE;
  return { ...base, ...change, time, mando: { ...base.mando, location, activity: action === null ? null : { action, startedAt: time, endsAt: time + 30 * MINUTE } } };
}
/** The same, with her doing this since then. */
const withKimi = (state: WorldState): WorldState => ({ ...state, kimi: { ...state.kimi, activity: { action: "talkToMando", startedAt: state.time, endsAt: state.time + 5 * MINUTE, words: "Up!" } } });

function setUp(opening: WorldState) {
  const applied: WorldUpdate[] = [];
  const clock = { ms: 0 };
  const first = createThinkFirst({ apply: (update) => applied.push(update), catchUp: () => {} }, () => clock.ms);
  first.apply({ state: opening, log: [] });
  const doing = () => ({ his: applied.at(-1)!.state.mando.activity?.action ?? null, at: applied.at(-1)!.state.mando.location, hers: applied.at(-1)!.state.kimi.activity?.action ?? null });
  return { first, applied, clock, doing };
}

describe("thinking first", () => {
  it("leaves him at what he was doing until his thought has been read, and then he begins", () => {
    const { first, applied, clock, doing } = setUp(world(0, "scrollPhone"));
    const next = world(30, "cookMeal", "kitchen");
    const turn = mandoTurn(next.time, "Hungry.");
    first.apply({ state: next, log: [turn], pace: 1 });
    expect(doing()).toMatchObject({ his: "scrollPhone", at: "bedroom" });
    // His mood comes with the thought.
    expect(applied.at(-1)!.log).toEqual([turn]);
    expect(applied.at(-1)!.state.time).toBe(next.time);
    clock.ms = 4000;
    first.begins("mando", next.time);
    expect(doing()).toMatchObject({ his: "cookMeal", at: "kitchen" });
    // It's told late, and nothing is told twice.
    expect(applied.at(-1)).toMatchObject({ ago: 4000, log: [], pace: 1 });
    expect(first.world).toEqual(next);
  });

  it("holds back only the one who's thinking", () => {
    const { first, doing } = setUp(world(0, "scrollPhone"));
    const next = withKimi(world(30, "watchTv", "livingArea"));
    first.apply({ state: next, log: [mandoTurn(next.time, "Telly."), kimiTurn(next.time, "Again.")] });
    expect(doing()).toEqual({ his: "scrollPhone", at: "bedroom", hers: null });
    first.begins("mando", next.time);
    expect(doing()).toEqual({ his: "watchTv", at: "livingArea", hers: null });
    first.begins("kimi", next.time);
    expect(doing()).toEqual({ his: "watchTv", at: "livingArea", hers: "talkToMando" });
  });

  it("lets her finish nothing early: what she was at before her turn goes on", () => {
    const { first, doing } = setUp(world(0, "scrollPhone"));
    const going = withKimi(world(10, "scrollPhone"));
    first.apply({ state: going, log: [] });
    const later = { ...going, time: going.time + 5 * MINUTE };
    first.apply({ state: later, log: [kimiTurn(later.time, "Hm.")] });
    expect(doing().hers).toBe("talkToMando");
  });

  it("goes on holding him back as the world moves on, with the home as it was till he begins", () => {
    const { first, applied, doing } = setUp(world(0, "scrollPhone", "bedroom", { coins: 40 }));
    const next = world(30, "cookMeal", "kitchen", { coins: 25 });
    first.apply({ state: next, log: [mandoTurn(next.time, "Hungry.")] });
    expect(applied.at(-1)!.state.coins).toBe(40);
    first.apply({ state: { ...next, time: next.time + 5 * MINUTE }, log: [] });
    expect(doing().his).toBe("scrollPhone");
    expect(applied.at(-1)!.state.time).toBe(next.time + 5 * MINUTE);
    first.begins("mando", next.time);
    expect(doing().his).toBe("cookMeal");
    expect(applied.at(-1)!.state.coins).toBe(25);
  });

  it("has him come in first when he's been out, and think there", () => {
    const { first, doing } = setUp(world(0, "workShift", "away"));
    const next = world(240, "watchTv", "livingArea");
    first.apply({ state: next, log: [event({ type: "actionFinished", at: next.time, action: "workShift" }), mandoTurn(next.time, "Done.")] });
    expect(doing()).toMatchObject({ his: null, at: "livingArea" });
    first.apply({ state: { ...next, time: next.time + 5 * MINUTE }, log: [] });
    expect(doing()).toMatchObject({ his: null, at: "livingArea" });
    first.begins("mando", next.time);
    expect(doing().his).toBe("watchTv");
  });

  it("has him at what he chose last when his next turn comes before that thought was read, so he never falls behind for good", () => {
    const { first, doing } = setUp(world(0, "scrollPhone"));
    const [second, third] = [world(5, "nap"), world(10, "watchTv", "livingArea")];
    first.apply({ state: second, log: [mandoTurn(second.time, "Nap.")] });
    first.apply({ state: third, log: [mandoTurn(third.time, "Telly.")] });
    expect(doing().his).toBe("nap");
    // That older thought's end changes nothing any more.
    first.begins("mando", second.time);
    expect(doing().his).toBe("nap");
    first.begins("mando", third.time);
    expect(doing().his).toBe("watchTv");
  });

  it("leaves out of sight what she has hidden meanwhile", () => {
    const { first, applied } = setUp(world(0, "scrollPhone"));
    const items = { ...base.items, controller: "hidden" as const };
    const next = world(30, "watchTv", "livingArea", { items });
    first.apply({ state: next, log: [mandoTurn(next.time, "Telly.")] });
    expect(applied.at(-1)!.state.items).toEqual(items);
  });

  it("doesn't have him go on searching for what he has just found", () => {
    const { first, doing } = setUp(world(0, "searchForItem", "livingArea"));
    const next = world(15, "scrollPhone", "livingArea");
    first.apply({ state: next, log: [event({ type: "itemFound", at: next.time, item: "phone", searching: true, caughtKimi: false }), mandoTurn(next.time, "There!")] });
    expect(doing()).toMatchObject({ his: null, at: "livingArea" });
    first.begins("mando", next.time);
    expect(doing().his).toBe("scrollPhone");
  });

  it("waits for nobody after a jump, for a turn without an answer, or once they've moved out", () => {
    const { first, doing } = setUp(world(0, "scrollPhone"));
    const next = world(30, "cookMeal", "kitchen");
    first.apply({ state: next, log: [mandoTurn(next.time, "Hungry.")] });
    first.apply({ state: next, log: [], jump: { to: "now" } });
    expect(doing().his).toBe("cookMeal");
    const failed = world(60, "nap");
    first.apply({ state: failed, log: [noAnswerTurn(failed.time, "mando", "failed", "timed out")] });
    expect(doing().his).toBe("nap");
    first.apply({ state: world(90, "movingOut"), log: [] });
    const moved = world(120, "watchTv", "livingArea");
    first.apply({ state: moved, log: [mandoTurn(moved.time, "New place.")] });
    expect(doing().his).toBe("watchTv");
  });
});
