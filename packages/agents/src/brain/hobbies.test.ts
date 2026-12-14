// What the two of them see, choose and remember about his hobbies, with scripted replies.

import type { Topic, WorldState } from "@kimi-mando/shared";
import { createWorld, findTopic } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { interestsForVideos } from "../perception/interests-in-words";
import { loadPromptSet } from "../prompt/prompt-set";
import { fakeVideoTools, kimiReply, reply, scriptedClient, videoReply } from "./fake-client";
import { eventForKimi, eventForMando } from "./describe-event";
import { runBoth } from "./run-both";

const NOON = Date.parse("2026-12-16T01:00:00Z"); // Wed 12:00 Sydney
const chess = (points: number, level: number): Topic => ({
  name: "chess", from: null, status: "interest", score: 9, touchedAt: NOON, summary: "", facts: [], ratings: [{ at: NOON, score: 9, reason: "HIS-REASON" }], milestones: [],
  hobby: { since: NOON, points, level, touchedAt: NOON, today: { date: "", research: 0, video: 0, practice: 0, cheer: 0 } },
});
const worldWith = (...topics: Topic[]): WorldState => {
  const world = createWorld(NOON);
  return { ...world, interests: { ...world.interests, topics } };
};

async function play(world: WorldState, his: string, hers: string, minutes = 70) {
  const mandoClient = scriptedClient(() => his);
  const kimiClient = scriptedClient(() => hers);
  const events: string[] = [];
  const after = await runBoth(world, { ...loadPromptSet(), videos: fakeVideoTools(videoReply("Fridge")), random: () => 0.5, minutes, mandoClient, kimiClient, onEvent: ({ type }) => events.push(type) });
  return { world: after.world, events, his: mandoClient.prompts.map(({ user }) => user), hers: kimiClient.prompts.map(({ user }) => user) };
}
const practise = (topic?: string) => JSON.stringify({ thought: "Just one game.", speech: "", action: "practiseHobby", ...(topic === undefined ? {} : { topic }) });

describe("his hobbies", () => {
  it("are offered by name, done, and remembered by both", async () => {
    const { world, his, hers } = await play(worldWith(chess(60, 2)), practise("chess"), kimiReply("wait"));
    expect(his[0]).toContain('how good you are: chess ("Hobbyist").');
    expect(his[0]).toContain('- practiseHobby (60 minutes; do some of it at home; say which hobby as the "topic": chess)');
    expect(his[0]).not.toContain("hobbyTrip");
    expect(findTopic(world, "chess")?.hobby?.points).toBe(85);
    expect(his.at(-1)).toContain("practised chess");
    expect(hers.at(-1)).toContain("Mando practised chess");
    expect(hers.at(-1)).toContain('how good he is: chess ("Hobbyist").');
  });

  it("never show either of them points, nor Kimi what he thinks of them", async () => {
    const { his, hers } = await play(worldWith(chess(137, 2)), reply("watchTv", 30), kimiReply("wait"));
    for (const text of [...his, ...hers]) expect(text).not.toContain("137");
    for (const text of hers) expect(text).not.toMatch(/HIS-REASON|\(9\)/);
  });

  it("get better when Kimi cheers him on, once a day, and only if he hears it", async () => {
    const cheer = (action: string) => JSON.stringify({ thought: "Good for him.", speech: "Your chess is coming along.", action, cheer: "chess" });
    const heard = await play(worldWith(chess(56, 1)), reply("watchTv", 30), cheer("talkToMando"));
    expect(findTopic(heard.world, "chess")?.hobby).toMatchObject({ points: 61, level: 2 });
    expect(heard.events.filter((type) => type === "hobbyLevel")).toHaveLength(1);
    const away = await play(worldWith(chess(56, 1)), reply("workShift"), cheer("talkToMando"));
    expect(away.world.mando.location).toBe("away");
    expect(findTopic(away.world, "chess")?.hobby?.points).toBe(56);
    const unheard = await play(worldWith(chess(56, 1)), reply("watchTv", 30), kimiReply("wait"));
    expect(findTopic(unheard.world, "chess")?.hobby?.points).toBe(56);
  });

  it("don't get better from words he never heard, nor from a guilt trip", async () => {
    const start = worldWith(chess(56, 1));
    const says = (action: string, cheer = "chess") => JSON.stringify({ thought: "Hm.", speech: "You and your chess.", action, cheer });
    const note = await play(start, reply("workShift"), says("leaveNote"));
    expect(note.hers.at(-1)).toContain("leaveNote");
    expect(findTopic(note.world, "chess")?.hobby?.points).toBe(56);
    const guilt = await play(start, reply("watchTv", 30), says("guiltTrip"));
    expect(guilt.hers.at(-1)).toContain("(guiltTrip)");
    expect(findTopic(guilt.world, "chess")?.hobby?.points).toBe(56);
    // As it's written in her prompt.
    const named = await play(start, reply("watchTv", 30), says("talkToMando", 'Chess ("Curious").'));
    expect(findTopic(named.world, "chess")?.hobby?.points).toBe(61);
  });

  it("are shown to Kimi in the order he found them, as the best liked first would give that away", async () => {
    const { his, hers } = await play(worldWith(chess(60, 2), { ...chess(60, 2), name: "darts", score: 10 }), reply("watchTv", 30), kimiReply("wait"));
    expect(hers[0]).toContain('how good he is: chess ("Hobbyist"), darts ("Hobbyist").');
    expect(his[0]).toMatch(/darts \(10\), chess \(9\)/);
  });

  it("make him an expert in his videos, from a high enough level", () => {
    expect(interestsForVideos(worldWith(chess(60, 2))).text).toContain("- chess, a hobby of yours");
    expect(interestsForVideos(worldWith(chess(60, 2))).text).not.toContain("know what you're talking about");
    expect(interestsForVideos(worldWith(chess(400, 4))).text).toContain("you know what you're talking about by now");
  });
});

describe("what happens to a hobby, in words", () => {
  const world = worldWith(chess(60, 2));
  it("is said to each from their own side", () => {
    const taught = { type: "actionFinished", at: NOON, action: "teachKimi", hobby: "chess" } as const;
    expect([eventForMando(taught, world), eventForKimi(taught)]).toEqual(["taught Kimi a bit of chess", "Mando taught you a bit of chess"]);
    const level = { type: "hobbyLevel", at: NOON, topic: "chess", level: 2, name: "Hobbyist", up: true } as const;
    expect(eventForKimi(level)).toBe('Mando got better at chess: "Hobbyist" now');
    expect(eventForMando({ ...level, level: 1, name: "Curious", up: false }, world)).toBe('let chess slide: back to "Curious"');
  });
});
