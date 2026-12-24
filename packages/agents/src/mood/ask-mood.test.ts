import { describe, expect, it } from "vitest";
import { fakeClient } from "../brain/fake-client";
import { NEW_KIMI_MIND } from "../brain/kimi-turn";
import { rememberBig, rememberReflection } from "../memory/long-term";
import { rememberThought } from "../memory/short-term";
import { askMood, loadMoodTools } from "./ask-mood";

const NIGHT = Date.parse("2026-12-24T12:55:00Z"); // Thu 24 Dec 23:55 Sydney
const TOOLS = loadMoodTools();
const MIND = {
  memory: rememberThought(NEW_KIMI_MIND.memory, { at: NIGHT, text: "Fourth dodge today." }),
  longTerm: rememberReflection(rememberBig(NEW_KIMI_MIND.longTerm, { at: NIGHT, text: "Mando was evicted" }), { week: 1, at: NIGHT, text: "He nearly lost the flat." }),
};
const LETTERS = ["a", "b", "c", "d", "e"];

/** A reply that picks the answer at this place in the author's order (0 = the best) for every question, unless told otherwise. */
const pick = (places: number | readonly number[], change: Record<string, unknown> = {}): string =>
  JSON.stringify({ ...Object.fromEntries(TOOLS.questions.map(({ answers }, index) => [LETTERS[index], { answer: answers[typeof places === "number" ? places : (places[index] ?? 0)], why: "Because." }])), ...change });
/** Dice that give these numbers, over and over. */
const dice = (...numbers: number[]) => {
  let next = 0;
  return () => numbers[next++ % numbers.length] ?? 0;
};
const ask = async (client: ReturnType<typeof fakeClient>, random = dice(0.3, 0.9, 0.1, 0.6)) => askMood(client, TOOLS, MIND, random);

describe("asking Kimi how she feels", () => {
  it("turns her answers into points and a score from 0 to 100", async () => {
    for (const [places, score] of [[0, 100], [2, 50], [4, 0], [[0, 1, 2, 3, 4], 50], [[1, 1, 1, 1, 2], 70]] as const) {
      const asked = await ask(fakeClient(pick(places)));
      expect(asked.ok && asked.kimi?.score).toBe(score);
    }
    const asked = await ask(fakeClient(pick([3, 0, 0, 0, 0])));
    expect(asked.ok && asked.kimi?.answers[0]).toEqual({ measure: "Warmth", question: "How did you feel talking to Mando today?", answer: "Frustrated", points: 1, why: "Because." });
  });

  it("shuffles the answers, the same way for both, and scores the answer and not its place", async () => {
    const orders = new Set<string>();
    for (const random of [dice(0), dice(0.99), dice(0.3, 0.9, 0.1, 0.6)]) {
      const client = fakeClient(pick(1));
      const asked = await ask(client, random);
      expect(asked.ok && asked.kimi?.score).toBe(75);
      const [hers = "", copys = ""] = client.prompts.map(({ user }) => user.slice(user.indexOf("## The questions")));
      expect(copys).toBe(hers);
      for (const { question, answers } of TOOLS.questions) for (const words of [question, ...answers.map((answer) => `- ${answer}\n`)]) expect(`${hers}\n`).toContain(words);
      orders.add(hers);
    }
    expect(orders.size).toBe(3);
  });

  it("gives the copy her recent memories, but none of the long-term ones", async () => {
    const client = fakeClient(pick(3), pick(1));
    const asked = await ask(client);
    expect(asked).toMatchObject({ ok: true, kimi: { score: 25 }, recentOnly: { score: 75 } });
    const [hers, copys] = client.prompts;
    expect(client.prompts).toHaveLength(2);
    for (const prompt of [hers, copys]) expect(prompt?.user).toContain("Fourth dodge today.");
    for (const text of ["Mando was evicted", "He nearly lost the flat."]) {
      expect(hers?.user).toContain(text);
      expect(copys?.user).not.toContain(text);
    }
    expect(copys?.system).toBe(hers?.system);
  });

  it("never lets on that it's counted, or what it measures", async () => {
    const client = fakeClient(pick(0));
    await askMood(client, TOOLS, NEW_KIMI_MIND, dice(0.5));
    const { system = "", user = "" } = client.prompts[0] ?? {};
    const all = `${system}\n${user}`;
    expect(all).not.toMatch(/[0-9]|\bscor|\bpoint|\bscale\b|\brat(e|ing)\b|\bmeasure|\bnumber|DRAFT/i);
    expect(all).not.toMatch(/warmth|trust:|patience:|letting go:/i);
  });

  it("takes an answer in other capitals, quotes or with a full stop, but not one she made up", async () => {
    const loose = await ask(fakeClient(pick(0, { a: { answer: ' "happy." ', why: "  He made\nme laugh. " }, c: { answer: "He’ll do it", why: "" } })));
    expect(loose.ok && loose.kimi?.score).toBe(100);
    expect(loose.ok && loose.kimi?.answers[0]).toMatchObject({ answer: "Happy", why: "He made me laugh." });

    const client = fakeClient(pick(0, { a: { answer: "Hopeful", why: "" } }));
    const madeUp = await ask(client);
    expect(madeUp).toMatchObject({ ok: true, kimi: null, recentOnly: null });
    expect(client.prompts).toHaveLength(4); // each was asked once more
    expect(client.prompts[3]?.user).toMatch(/couldn't be used: .*"Hopeful"/);
  });

  it("asks once more after a reply that can't be used, and then leaves a gap for that one only", async () => {
    // Asked at the same time: her first reply, the copy's first, then her second.
    const again = await ask(fakeClient("not JSON", pick(1), pick(2)));
    expect(again).toMatchObject({ ok: true, kimi: { score: 50 }, recentOnly: { score: 75 } });
    const missing = JSON.stringify({ a: { answer: "Happy", why: "" } });
    const gap = await ask(fakeClient(missing, pick(1), missing));
    expect(gap).toMatchObject({ ok: true, kimi: null, recentOnly: { score: 75 } });
    expect(gap.ok && gap.problems.join()).toMatch(/"b"/);
    const long = await ask(fakeClient(pick(0, { a: { answer: "Happy", why: "a".repeat(1000) } })));
    expect(long).toMatchObject({ ok: true, kimi: null });
  });

  it("says so when the AI can't be reached, so it can be tried again later", async () => {
    expect(await ask(fakeClient(new Error("AI request failed: 429")))).toEqual({ ok: false, reason: "AI request failed: 429", kimi: null, recentOnly: null });
    expect(await ask(fakeClient(pick(0), new Error("down")))).toMatchObject({ ok: false, reason: "down", kimi: { score: 100 }, recentOnly: null });
  });

  it("changes nothing in her mind", async () => {
    const before = structuredClone(MIND);
    await ask(fakeClient(pick(4)));
    expect(MIND).toEqual(before);
  });
});
