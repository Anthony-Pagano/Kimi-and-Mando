// How a thing for one of his hobbies goes from his wish to the flat, with scripted replies and a maker that does as it's told.

import type { HobbyItem, ItemMaker, Topic, WorldState } from "@kimi-mando/shared";
import { createWorld, itemsHere } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { forViewers } from "../protocol/feed";
import { loadPromptSet } from "../prompt/prompt-set";
import { eventForKimi, eventForMando } from "./describe-event";
import { fakeVideoTools, kimiReply, reply, scriptedClient, videoReply } from "./fake-client";
import { runBoth } from "./run-both";

const NOON = Date.parse("2026-12-16T01:00:00Z"); // Wed 12:00 Sydney
const chess: Topic = {
  name: "chess", from: null, status: "interest", score: 9, touchedAt: NOON, summary: "", facts: [], ratings: [], milestones: [],
  hobby: { since: NOON, points: 60, level: 2, touchedAt: NOON, today: { date: "", research: 0, video: 0, practice: 0, cheer: 0 } },
};
function hobbyist(items: HobbyItem[] = []): WorldState {
  const world = createWorld(NOON);
  return { ...world, coins: 200, interests: { ...world.interests, topics: [chess] }, ...(items.length === 0 ? {} : { workshop: { open: true, items } }) };
}
const asks = (about: string) => JSON.stringify({ thought: "I need a board.", speech: "", action: "requestItem", topic: "chess", about });

interface FakeMaker extends ItemMaker {
  readonly wanted: { item: HobbyItem; before: HobbyItem | null }[];
}
function maker(outcome: "ready" | "failed" | null, working = true): FakeMaker {
  const wanted: FakeMaker["wanted"] = [];
  return { wanted, working: () => working, want: (item, before) => void wanted.push({ item, before }), outcome: () => (wanted.length === 0 ? null : outcome) };
}

/** He says the first thing once the workshop is open, and then watches TV. */
async function play(world: WorldState, itemMaker: ItemMaker | undefined, his: string, minutes = 60) {
  const mandoClient = scriptedClient((call) => (call === 1 ? his : reply("watchTv", 10)));
  const kimiClient = scriptedClient(() => kimiReply("wait"));
  const events: string[] = [];
  const after = await runBoth(world, { ...loadPromptSet(), videos: fakeVideoTools(videoReply("Fridge")), random: () => 0.5, minutes, mandoClient, kimiClient, onEvent: ({ type }) => events.push(type), ...(itemMaker === undefined ? {} : { itemMaker }) });
  return { world: after.world, events: events.filter((type) => type.startsWith("item")), his: mandoClient.prompts.map(({ user }) => user), hers: kimiClient.prompts.map(({ user }) => user) };
}

describe("a thing for his hobby", () => {
  it("is asked for, made, put in the flat, and noticed by both", async () => {
    const making = maker("ready");
    const { world, events, his, hers } = await play(hobbyist(), making, asks("a wobbly wooden chess set"));
    expect(his[1]).toContain('- requestItem (15 minutes; have something made for the flat that goes with a hobby; say which hobby as the "topic": chess (you pay 10 coins); say what it should be as the "about")');
    expect(making.wanted[0]).toMatchObject({ item: { hobby: "chess", words: "a wobbly wooden chess set" }, before: null });
    expect(events).toEqual(["itemAsked", "itemArrived"]);
    expect(itemsHere(world)).toHaveLength(1);
    expect(world.coins).toBe(190);
    expect(his.at(-1)).toContain("In the flat, for your hobbies: a wobbly wooden chess set (chess).");
    expect(hers.at(-1)).toContain("In the flat, for his hobbies: a wobbly wooden chess set (chess).");
  });

  it("is what he's told he's missing, as long as he has nothing for a hobby", async () => {
    const line = "You have nothing in the flat to do this with yet: chess. With requestItem you get something made for it.";
    const { his } = await play(hobbyist(), maker(null), asks("a chess set"));
    expect(his[1]).toContain(line);
    expect(his.at(-1)).not.toContain("nothing in the flat to do this with");
    const closed = await play(hobbyist(), undefined, asks("a chess set"));
    expect(closed.his.join()).not.toContain("nothing in the flat to do this with");
  });

  it("isn't offered without somebody to make it", async () => {
    for (const none of [undefined, maker(null, false)]) {
      const { events, his } = await play(hobbyist(), none, asks("a chess set"));
      expect(his.join()).not.toContain("requestItem (");
      expect(events).toEqual([]);
    }
  });

  it("is waited for, and paid back when it can't be made", async () => {
    const waiting = await play(hobbyist(), maker(null), asks("a chess set"));
    expect(waiting.his.at(-1)).toContain("You're waiting for something you asked for, for chess: a chess set.");
    const failed = await play(hobbyist(), maker("failed"), asks("a chess set"));
    expect(failed.events).toEqual(["itemAsked", "itemNotMade"]);
    expect(failed.world.coins).toBe(200);
    expect(failed.his.at(-1)).toContain("got your 10 coins back");
  });

  it("is paid back once the hobby is over, however long the maker takes", async () => {
    const item: HobbyItem = { askedAt: 5, hobby: "darts", level: 2, words: "a dart board", price: 10, state: "asked", place: 0 };
    const { world, events } = await play(hobbyist([item]), maker(null), reply("watchTv", 10));
    expect(events).toEqual(["itemNotMade"]);
    expect(world.coins).toBe(210);
  });

  it("makes him think when it turns up", async () => {
    // After asking he has nothing on, as his replies make no sense.
    const mandoClient = scriptedClient((call) => (call === 0 ? reply("watchTv", 10) : call === 1 ? asks("a chess set") : "Hm?"));
    const { wanted, ...ready } = maker("ready");
    const triggers: string[] = [];
    const itemMaker: ItemMaker = { ...ready, outcome: (item) => (wanted.length > 1 ? ready.outcome(item) : null) };
    await runBoth(hobbyist(), { ...loadPromptSet(), videos: fakeVideoTools(videoReply("Fridge")), random: () => 0.5, minutes: 60, mandoClient, kimiClient: scriptedClient(() => kimiReply("wait")), itemMaker, onTurn: (who, { trigger }) => who === "mando" && triggers.push(trigger) });
    expect(triggers).toContain("something you asked for turned up");
  });

  it("goes to the maker with the one it replaces", async () => {
    const old: HobbyItem = { askedAt: 5, hobby: "chess", level: 1, words: "a cheap one", price: 10, state: "here", place: 0, hereAt: 6 };
    const making = maker(null);
    await play(hobbyist([old]), making, asks("a better one"));
    expect(making.wanted[0]?.before).toEqual(old);
  });

  it("isn't asked for in words Instagram wouldn't take: they're for everyone to see", async () => {
    const { events, his } = await play(hobbyist(), maker("ready"), asks("a fucking big board"));
    expect(events).toEqual([]);
    expect(his.at(-2) ?? "").toMatch(/Ask for something else|requestItem/);
  });

  it("is only sent to viewers once it's in the flat", () => {
    const item = (state: HobbyItem["state"]): HobbyItem => ({ askedAt: 1, hobby: "chess", level: 2, words: state, price: 10, state, place: 0 });
    expect(forViewers(hobbyist([item("asked"), item("here"), item("replaced"), item("stored")])).workshop).toEqual({ open: true, items: [item("here")] });
    expect(forViewers(hobbyist())).not.toHaveProperty("workshop");
  });

  it("is told to each from their own side", () => {
    const arrived = { type: "itemArrived", at: NOON, hobby: "chess", level: 2, words: "a chess set" } as const;
    expect([eventForMando(arrived, hobbyist()), eventForKimi(arrived)]).toEqual(["what you asked for turned up, for chess: a chess set", "something new turned up in the flat for Mando's chess: a chess set"]);
    const failed = { type: "itemNotMade", at: NOON, hobby: "chess", words: "a chess set", price: 10 } as const;
    expect(eventForKimi(failed)).toBe("Mando got his 10 coins back: what he asked for, for chess, didn't work out: a chess set");
  });
});
