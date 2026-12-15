import { describe, expect, it } from "vitest";
import type { HobbyItem, Topic, WorldState } from "@kimi-mando/shared";
import { checkAction } from "../actions/check-action";
import { startAction } from "../actions/start-action";
import { DIALS } from "../config/dials";
import { anInterest, DAY_MS, MORNING, online } from "../test-helpers/interests";
import { runTicks, tick } from "../world/tick";
import { itemArrived, itemNotMade, itemsHere, setWorkshop, waitingFor } from "./hobby-items";

const hobby = (name: string, level: number, change: Partial<Topic> = {}): Topic =>
  anInterest(name, 9, { hobby: { since: MORNING, points: [0, 60, 180, 400, 800][level - 1] ?? 0, level, touchedAt: MORNING, today: { date: "", research: 0, video: 0, practice: 0, cheer: 0 } }, ...change });
const anItem = (name: string, place: number, change: Partial<HobbyItem> = {}): HobbyItem => ({ askedAt: MORNING - 9 * DAY_MS + place, hobby: name, level: 2, words: "a cheap one", price: 10, state: "here", place, hereAt: MORNING - 8 * DAY_MS, ...change });
const flat = (topics: Topic[], items: HobbyItem[] = [], coins = 200): WorldState => ({ ...online({ topics }), coins, workshop: { open: true, items } });
const ask = { action: "requestItem", topic: "chess", about: "a wobbly chess set" } as const;
function asked(world: WorldState, request: { action: "requestItem"; topic?: string; about?: string } = ask): WorldState {
  const started = startAction(world, request);
  if (!started.ok) throw new Error(started.reason);
  return started.world;
}

describe("asking for something", () => {
  it("costs coins, keeps a place for it, and is told once he's done", () => {
    const started = asked(flat([hobby("chess", 2)]));
    expect(started.coins).toBe(190);
    expect(started.workshop?.items).toEqual([{ askedAt: MORNING, hobby: "chess", level: 2, words: "a wobbly chess set", price: 10, state: "asked", place: 0 }]);
    const { world, events } = runTicks(started, DIALS.mandoActions.requestItem.minutes / DIALS.time.tickMinutes, () => 0.99);
    expect(events).toContainEqual({ type: "itemAsked", at: world.time, hobby: "chess", level: 2, words: "a wobbly chess set", price: 10 });
    expect(waitingFor(world)?.hobby).toBe("chess");
  });

  it("takes a good enough hobby, words for it, and somebody to make it", () => {
    expect(checkAction(flat([hobby("chess", 1)]), ask)).toContain("Hobbyist");
    expect(checkAction(flat([hobby("chess", 2)]), { ...ask, topic: "darts" })).toContain("isn't a hobby");
    expect(checkAction(flat([hobby("chess", 2)]), { ...ask, about: " " })).toContain('"about"');
    expect(checkAction(flat([hobby("chess", 2)]), { ...ask, about: "very ".repeat(16) })).toContain("15 words");
    expect(checkAction(flat([hobby("chess", 2)]), { ...ask, about: "extraordinarily ".repeat(14) })).toContain("120 characters");
    expect(checkAction(online({ topics: [hobby("chess", 2)] }), ask)).toContain("make");
    expect(checkAction({ ...flat([hobby("chess", 2)]), workshop: { open: false, items: [] } }, ask)).toContain("make");
    expect(checkAction(flat([hobby("chess", 2)]), { action: "requestItem", about: "a chess set" })).toBeNull();
  });

  it("says what he can ask for, when he asks for something that's only an interest", () => {
    const world = flat([hobby("chess", 2), anInterest("chillies")]);
    expect(checkAction(world, { ...ask, topic: "Chillies" })).toBe("Chillies isn't a hobby of his yet, only an interest. He can only ask for something for: chess.");
    expect(checkAction(flat([hobby("chess", 1), anInterest("chillies")]), { ...ask, topic: "chillies" })).toBe("chillies isn't a hobby of his yet, only an interest.");
  });

  it("never with the rent money", () => {
    expect(checkAction(flat([hobby("chess", 2)], [], 109), ask)).toContain("rent");
    expect(checkAction(flat([hobby("chess", 2)], [], 110), ask)).toBeNull();
  });

  it("once for each level, one at a time, and a few days apart", () => {
    expect(checkAction(flat([hobby("chess", 2)], [anItem("chess", 0)]), ask)).toContain("already");
    expect(checkAction(flat([hobby("chess", 3)], [anItem("chess", 0)]), ask)).toBeNull();
    const waiting = runTicks(asked(flat([hobby("chess", 2), hobby("darts", 2)])), 3, () => 0.99).world;
    expect(checkAction(waiting, { ...ask, topic: "darts" })).toContain("still waiting");
    const refused = itemNotMade(waiting, MORNING).world;
    expect(checkAction(refused, { ...ask, topic: "darts" })).toContain("3 days");
    expect(checkAction({ ...refused, time: MORNING + 3 * DAY_MS + 3 * 3_600_000 }, { ...ask, topic: "darts" })).toBeNull();
  });

  it("needs a free place for a hobby's first, and an upgrade goes where the old one is", () => {
    const three = [anItem("a", 0), anItem("b", 1), anItem("c", 2)];
    const topics = [hobby("a", 2), hobby("b", 3), hobby("c", 2), hobby("chess", 2)];
    expect(checkAction(flat(topics, three), ask)).toContain("no room");
    expect(waitingFor(asked(flat(topics, three), { ...ask, topic: "b" }))).toMatchObject({ level: 3, place: 1 });
    expect(waitingFor(asked(flat(topics, [three[0] as HobbyItem, three[2] as HobbyItem])))?.place).toBe(1);
  });
});

describe("when it's made", () => {
  it("is in the flat, and the one before it isn't", () => {
    const { world, events } = itemArrived(asked(flat([hobby("chess", 3)], [anItem("chess", 0)])), MORNING);
    expect(events).toEqual([{ type: "itemArrived", at: MORNING, hobby: "chess", level: 3, words: "a wobbly chess set" }]);
    expect(world.workshop?.items.map(({ state }) => state)).toEqual(["replaced", "here"]);
    expect(itemsHere(world)).toMatchObject([{ level: 3, place: 0, hereAt: MORNING }]);
  });

  it("or he gets his coins back", () => {
    const { world, events } = itemNotMade(asked(flat([hobby("chess", 2)])), MORNING);
    expect(world.coins).toBe(200);
    expect(world.workshop?.items).toEqual([]);
    expect(events).toEqual([{ type: "itemNotMade", at: MORNING, hobby: "chess", words: "a wobbly chess set", price: 10 }]);
  });

  it("is packed away when the hobby is over; one that was still being made is paid back", () => {
    const over = flat([anInterest("chess", 9)], [anItem("chess", 0)]);
    expect(tick(over, () => 0.99).world.workshop?.items[0]?.state).toBe("stored");
    const waiting = asked(flat([hobby("chess", 2)]));
    const { world, events } = itemArrived({ ...waiting, interests: { ...waiting.interests, topics: [] } }, MORNING);
    expect(world.workshop?.items).toEqual([]);
    expect(world.coins).toBe(200);
    expect(events).toMatchObject([{ type: "itemNotMade", price: 10 }]);
  });

  it("and if it becomes a hobby again he can start over", () => {
    expect(checkAction(flat([hobby("chess", 2)], [anItem("chess", 0, { state: "stored" })]), ask)).toBeNull();
  });
});

describe("doing a hobby", () => {
  it("needs its thing in the flat, once things can be made", () => {
    const practise = { action: "practiseHobby", topic: "chess" } as const;
    expect(checkAction(flat([hobby("chess", 2)]), practise)).toContain("nothing to do it with");
    // Nothing is made for a hobby he's only curious about, so he makes do.
    expect(checkAction(flat([hobby("chess", 1)]), practise)).toBeNull();
    expect(checkAction(flat([hobby("chess", 2)], [anItem("chess", 0)]), practise)).toBeNull();
    expect(checkAction(online({ topics: [hobby("chess", 2)] }), practise)).toBeNull();
    // It can be a day before the author has seen it. Until then he makes do.
    const { world } = runTicks(asked(flat([hobby("chess", 2), hobby("darts", 2)])), 3, () => 0.99);
    expect(checkAction(world, practise)).toBeNull();
    expect(checkAction(world, { ...practise, topic: "darts" })).toContain("nothing to do it with");
  });
});

describe("the workshop", () => {
  it("opens and closes, and a game without one stays as it was", () => {
    const world = online();
    expect(setWorkshop(world, false)).toBe(world);
    expect(setWorkshop(world, true).workshop).toEqual({ open: true, items: [] });
    const open = flat([], [anItem("chess", 0)]);
    expect(setWorkshop(open, true)).toBe(open);
    expect(setWorkshop(open, false).workshop).toMatchObject({ open: false, items: [{ hobby: "chess" }] });
  });
});
