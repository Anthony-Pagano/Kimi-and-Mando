import type { Draft, Topic, WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_LONG_TERM } from "../memory/long-term";
import { EMPTY_MEMORY } from "../memory/short-term";
import { aboutFrom, interestsForVideos } from "./interests-in-words";
import { kimiPromptValues } from "./kimi-view";
import { availableOptions, mandoPromptValues } from "./mando-view";

const START = Date.parse("2026-12-15T20:00:00Z");
const topic = (name: string, change: Partial<Topic> = {}): Topic => ({
  name, from: null, status: "interest", score: 8, touchedAt: START, summary: "", facts: [], ratings: [{ at: START, score: 8, reason: "HIS-REASON" }], milestones: [], ...change,
});
function worldWith(topics: Topic[], change: Partial<WorldState["interests"]> = {}): WorldState {
  const world = createWorld(START);
  return { ...world, interests: { ...world.interests, online: true, topics, ...change } };
}
const NOTHING = { heard: null, talkAllowed: true, lastRejection: null };
const mando = (world: WorldState) => mandoPromptValues(world, EMPTY_MEMORY, EMPTY_LONG_TERM, NOTHING, "words");
const kimi = (world: WorldState) => kimiPromptValues(world, EMPTY_MEMORY, EMPTY_LONG_TERM, NOTHING).perception;

describe("what Mando sees", () => {
  it("is his interests and scores, what he didn't keep, the headlines, and one idea", () => {
    const world = worldWith([topic("chess", { score: 6.75 }), topic("bees", { status: "meh", score: 4 })], { news: { date: "2026-12-16", topics: ["a giant pumpkin"] } });
    const { perception, available_actions } = mando(world);
    expect(perception).toContain("Your interests, and how much you like them out of 10: chess (6.8).");
    expect(perception).toContain("You also looked up: bees (4).");
    expect(perception).toContain("People are talking about: a giant pumpkin.");
    expect(perception).toMatch(/Something you've never looked into: .+\./);
    expect(available_actions).toMatch(/- research \(45 minutes; look into something online/);
    // Or "yo-yo tricks" becomes a topic of its own, and does nothing for his yo-yos.
    expect(available_actions).toContain('for more about one of your interests, its name as it is and the rest in "about"');
  });

  it("keeps ideas for things to look up for when he can", () => {
    const offline = worldWith([topic("chess"), topic("bees", { status: "meh" })], { online: false });
    expect(availableOptions(offline).map(({ action }) => action)).not.toContain("research");
    const { perception } = mando(offline);
    expect(perception).toContain("chess (8)");
    expect(perception).not.toMatch(/also looked up|never looked into/);
  });
});

describe("what Kimi sees", () => {
  it("is the names only", () => {
    const seen = kimi(worldWith([topic("chess"), topic("bees", { status: "meh", score: 4 })], { news: { date: "2026-12-16", topics: ["a giant pumpkin"] } }));
    expect(seen).toContain("What he's into: chess.");
    expect(seen).toContain("Other things he has looked up: bees.");
    expect(seen).not.toMatch(/HIS-REASON|\(8\)|\(4\)|pumpkin/);
  });

  it("doesn't give away which he likes best: they're in the order he found them", () => {
    expect(kimi(worldWith([topic("chess", { score: 7 }), topic("bees", { score: 9 }), topic("darts", { score: 8 })]))).toContain("What he's into: chess, bees, darts.");
  });

  it("has the last few he looked up, also when he'd looked one up long ago already", () => {
    const old = Array.from({ length: 12 }, (_, i) => topic(`thing ${i}`, { status: "meh", touchedAt: START - (i + 1) * 60_000 }));
    const world = worldWith([topic("kites", { status: "faded", touchedAt: START }), ...old.reverse()]);
    expect(kimi(world)).toMatch(/looked up: .*kites\./);
    expect(mando(world).perception).toMatch(/also looked up: .*kites \(8\)\./);
  });

  it("is nothing when he has nothing", () => {
    expect(kimi(worldWith([]))).not.toMatch(/into:|looked up/);
  });
});

describe("what he has to go on for a video", () => {
  const facts = [{ text: "Old news.", page: "x", usedAt: 1 }, { text: "Queens move any way they like.", page: "x" }];
  const choices = interestsForVideos(worldWith([topic("chess", { facts }), topic("surfing", { score: 7 }), topic("bees", { status: "meh", facts })]));

  it("is his interests and the facts he hasn't used", () => {
    expect(choices.text).toBe("## What you're into right now\n\n- chess\n  - fact 1: Queens move any way they like.\n- surfing");
    expect(interestsForVideos(worldWith([])).text).toBe("");
  });

  it("leaves out a fact that's in a video he hasn't posted yet, or that's on its way up", () => {
    const world = worldWith([topic("chess", { facts })]);
    const video = { about: { topic: "chess", fact: "Queens move any way they like." } } as Draft;
    const waiting: Partial<WorldState["content"]>[] = [{ drafts: [video] }, { posting: video }, { live: { working: true, goingUp: [video] } as unknown as WorldState["content"]["live"] }];
    for (const content of waiting) expect(interestsForVideos({ ...world, content: { ...world.content, ...content } }).facts).toEqual([]);
  });

  it("is kept track of from his reply, and anything that isn't his counts as nothing", () => {
    const chess = { topic: "chess", fact: "Queens move any way they like." };
    expect(aboutFrom(choices, null, 1)).toEqual(chess);
    expect(aboutFrom(choices, "surfing", 1)).toEqual(chess);
    expect(aboutFrom(choices, "Surfing", null)).toEqual({ topic: "surfing", fact: null });
    expect(aboutFrom(choices, "bees", 7)).toBeNull();
    expect(aboutFrom(choices, undefined, undefined)).toBeNull();
  });
});
