import type { Reading, Topic, WorldState } from "@kimi-mando/shared";
import { createWorld, findTopic, interestsOf } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { fakeClient } from "../brain/fake-client";
import { EMPTY_LONG_TERM } from "../memory/long-term";
import { loadInterestPrompts } from "./interest-prompts";
import { makeUpHisMind } from "./make-up-his-mind";

const START = Date.parse("2026-12-15T20:00:00Z");
const FOUND = { summary: "Bees dance to say where the flowers are.", facts: [{ text: "A bee visits thousands of flowers a day.", page: "https://example.org" }] };
const READING: Reading = { topic: "beekeeping", about: null, startedAt: START, findings: FOUND };
const prompts = loadInterestPrompts();
const mind = (text: string) => ({ memory: { actions: [{ at: START, text }], thoughts: [] }, longTerm: EMPTY_LONG_TERM });

const interest = (name: string, score: number): Topic => ({ name, from: null, status: "interest", score, touchedAt: START, summary: "", facts: [], ratings: [{ at: START, score, reason: "Love it." }], milestones: [] });
const worldWith = (...topics: Topic[]): WorldState => {
  const world = createWorld(START);
  return { ...world, interests: { ...world.interests, online: true, topics, reading: READING } };
};
const rate = (score: number, change: object = {}) => JSON.stringify({ score, reason: "They dance. Respect.", from: null, ...change });
const want = (change: object = {}) => JSON.stringify({ want: true, words: "I'm a bee guy now.", instead: null, ...change });
const says = (speech: string) => JSON.stringify({ speech });
const keep = (yes: boolean) => JSON.stringify({ keep: yes });

async function run(world: WorldState, ...replies: (string | Error)[]) {
  const client = fakeClient(...replies);
  const answer = await makeUpHisMind(client, prompts, world, READING, FOUND, mind("HIS-MEMORY"), mind("HER-MEMORY"));
  return { answer, asked: client.prompts, world: answer.ok ? answer.response.world : world, events: answer.ok ? answer.response.events.map(({ type }) => type) : [] };
}

describe("what he makes of something he read", () => {
  it("is one call when it isn't good enough", async () => {
    const { world, events, asked } = await run(worldWith(), rate(5));
    expect(events).toEqual(["topicRated"]);
    expect(findTopic(world, "beekeeping")).toMatchObject({ score: 5, status: "meh" });
    expect(asked).toHaveLength(1);
    expect(asked[0]?.user).toContain("Bees dance");
  });

  it("with a 7 or more he says it out loud, Kimi answers, and he decides", async () => {
    const { world, events, asked } = await run(worldWith(), rate(8), want(), says("Bees cost money, Mando."), keep(true));
    expect(events).toEqual(["topicRated", "interestKept"]);
    expect(findTopic(world, "beekeeping")?.milestones).toMatchObject([{ type: "kept", words: "I'm a bee guy now.", kimi: "Bees cost money, Mando." }]);
    expect(asked).toHaveLength(4);
    expect(asked[3]?.user).toContain("Bees cost money, Mando.");
  });

  it("can be that she talked him out of it", async () => {
    const { world, events } = await run(worldWith(), rate(8), want(), says("No bees indoors."), keep(false));
    expect(events).toEqual(["topicRated", "interestPassed"]);
    expect(interestsOf(world)).toEqual([]);
  });

  it("asks nothing more when she says nothing, or he doesn't want it", async () => {
    expect((await run(worldWith(), rate(8), want(), says(""))).events).toEqual(["topicRated", "interestKept"]);
    const { events, asked } = await run(worldWith(), rate(8), want({ want: false, words: "" }));
    expect(events).toEqual(["topicRated"]);
    expect(asked).toHaveLength(2);
  });

  it("with a full list names what can go, and asks again if he picks another", async () => {
    const full = ["surfing", "chess", "darts", "yoga"].map((name) => interest(name, 9));
    const { world, asked, events } = await run(worldWith(...full, interest("pottery", 6)), rate(8), want({ instead: "chess" }), want({ instead: "Pottery" }), says(""));
    expect(asked[1]?.user).toContain("give one up: pottery.");
    expect(asked[2]?.user).toContain("at least as much");
    expect(events).toEqual(["topicRated", "interestKept"]);
    expect(findTopic(world, "pottery")?.status).toBe("dropped");
    expect(interestsOf(world)).toHaveLength(5);
  });

  it("isn't asked to swap when he likes all five better", async () => {
    const full = ["surfing", "chess", "darts", "yoga", "pottery"].map((name) => interest(name, 9));
    expect((await run(worldWith(...full), rate(8))).asked).toHaveLength(1);
  });

  it("only moves the score of something that's on his list already", async () => {
    const { world, asked } = await run(worldWith(interest("beekeeping", 8)), rate(10));
    expect(asked).toHaveLength(1);
    expect(asked[0]?.user).toContain("one of your interests");
    expect(findTopic(world, "beekeeping")).toMatchObject({ status: "interest", score: 9 });
  });

  it("settles nothing while the AI can't be reached, except that he can do without Kimi's answer", async () => {
    const down = new Error("down");
    expect((await run(worldWith(), down)).answer).toMatchObject({ ok: false, unreachable: true });
    expect((await run(worldWith(), rate(8), down)).answer).toMatchObject({ ok: false, unreachable: true });
    expect((await run(worldWith(), rate(8), want(), says("No."), down)).answer).toMatchObject({ ok: false, unreachable: true });
    expect((await run(worldWith(), rate(8), want(), down)).events).toEqual(["topicRated", "interestKept"]);
  });

  it("asks again for a score that isn't one, or a speech instead of a reason", async () => {
    const { asked, events } = await run(worldWith(), rate(11), rate(4));
    expect(asked).toHaveLength(2);
    expect(events).toEqual(["topicRated"]);
    expect((await run(worldWith(), rate(5, { reason: "word ".repeat(30) }), rate(5))).asked[1]?.user).toContain("too long");
  });
});

describe("privacy", () => {
  it("Kimi's call has what he said and nothing he thinks: no score, no reason, none of his memories", async () => {
    const { asked } = await run(worldWith(interest("chess", 7.5)), rate(8, { reason: "SECRET-REASON" }), want(), says("Hm."), keep(true));
    const hers = `${asked[2]?.system}${asked[2]?.user}`;
    expect(hers).toContain("I'm a bee guy now.");
    expect(hers).toContain("HER-MEMORY");
    for (const secret of ["SECRET-REASON", "HIS-MEMORY", "7.5", "Love it.", "out of 10"]) expect(hers, secret).not.toContain(secret);
    for (const his of [asked[0], asked[1], asked[3]]) expect(his?.user).not.toContain("HER-MEMORY");
  });

  it("nor exactly what he typed in: she only knows the topic", async () => {
    const client = fakeClient(rate(8), want(), says("Hm."), keep(true));
    await makeUpHisMind(client, prompts, worldWith(), { ...READING, about: "HIS-QUESTION" }, FOUND, mind("HIS-MEMORY"), mind("HER-MEMORY"));
    expect(client.prompts[0]?.user).toContain("HIS-QUESTION");
    expect(client.prompts[2]?.user).toContain("beekeeping");
    expect(client.prompts[2]?.user).not.toContain("HIS-QUESTION");
  });
});
