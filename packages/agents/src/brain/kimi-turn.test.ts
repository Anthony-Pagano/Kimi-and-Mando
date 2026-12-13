import { createWorld, startAction } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { KIMI_PLACEHOLDERS, parsePromptFile } from "../prompt/prompt-file";
import { fakeClient, kimiReply } from "./fake-client";
import { kimiTurn, NEW_KIMI_MIND } from "./kimi-turn";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const PROMPT = parsePromptFile("You are Kimi.\n<!-- CHANGING PART -->\n{{points_left}}\n{{perception}}\n{{available_actions_with_costs}}", KIMI_PLACEHOLDERS);
const OPEN = { heard: null, talkAllowed: true };
const half = () => 0.5;

describe("kimiTurn", () => {
  it("talking is free, is heard by Mando, and her thought stays in her memory", async () => {
    const w = createWorld(START);
    const client = fakeClient(kimiReply("talkToMando", "Morning! Shift today?", "Gently does it."));
    const { world, mind, record, spoken } = await kimiTurn(w, NEW_KIMI_MIND, client, PROMPT, "heartbeat", OPEN, half);
    expect(record.outcome).toBe("started");
    expect(world.kimi.points).toBe(50);
    expect(spoken).toBe("Morning! Shift today?");
    expect(mind.memory.thoughts.at(-1)?.text).toBe("Gently does it.");
    expect(mind.memory.actions.at(-1)?.text).toBe('you said "Morning! Shift today?" (talkToMando)');
    expect(mind.lastThoughtAt).toBe(START);
  });

  it("a refused action costs nothing, and she sees why next time", async () => {
    const poor = { ...createWorld(START), kimi: { points: 1, activity: null } };
    const client = fakeClient(kimiReply("hideController"), kimiReply("wait"));
    const first = await kimiTurn(poor, NEW_KIMI_MIND, client, PROMPT, "heartbeat", OPEN, half);
    expect(first.record.outcome).toBe("rejected");
    expect(first.world.kimi.points).toBe(1);
    await kimiTurn(first.world, first.mind, client, PROMPT, "heartbeat", OPEN, half);
    expect(client.prompts[1]?.user).toContain("Not enough points");
  });

  it("waiting with words is rejected: waiting is silent", async () => {
    const { record, spoken } = await kimiTurn(createWorld(START), NEW_KIMI_MIND, fakeClient(kimiReply("wait", "Fine.")), PROMPT, "heartbeat", OPEN, half);
    expect(record.outcome).toBe("rejected");
    expect(spoken).toBeNull();
  });

  it("a plan costs points, and its words are written down, not said aloud", async () => {
    const { world, spoken, mind } = await kimiTurn(createWorld(START), NEW_KIMI_MIND, fakeClient(kimiReply("makePlan", "Shift at 2.")), PROMPT, "heartbeat", OPEN, half);
    expect(spoken).toBeNull();
    expect(world.kimi.points).toBe(47);
    expect(mind.memory.actions.at(-1)?.text).toBe('you started makePlan: "Shift at 2."');
  });

  it("words with a helping action reach him only if he can hear", async () => {
    const home = await kimiTurn(createWorld(START), NEW_KIMI_MIND, fakeClient(kimiReply("layOutWorkStuff", "Shirt's by the door.")), PROMPT, "heartbeat", OPEN, half);
    expect(home.spoken).toBe("Shirt's by the door.");
    const out = startAction(createWorld(START), { action: "workShift" });
    if (!out.ok) throw new Error(out.reason);
    const away = await kimiTurn(out.world, NEW_KIMI_MIND, fakeClient(kimiReply("tidyApartment", "There.")), PROMPT, "heartbeat", OPEN, half);
    expect(away.spoken).toBeNull();
    expect(away.mind.memory.actions.map((m) => m.text)).toContain('you said "There." but Mando didn\'t hear: Mando is out.');
  });

  it("he hears her answer, and her words with a helping action, if he has just spoken to her as he left", async () => {
    const out = startAction(createWorld(START), { action: "workShift" });
    if (!out.ok) throw new Error(out.reason);
    const hearing = { heard: "Off to work.", talkAllowed: true, justSpoke: true };
    for (const answer of [kimiReply("talkToMando", "Proud of you."), kimiReply("tidyApartment", "Proud of you.")]) {
      const { record, spoken } = await kimiTurn(out.world, NEW_KIMI_MIND, fakeClient(answer), PROMPT, "Mando spoke to you", hearing, half);
      expect(record.outcome).toBe("started");
      expect(spoken).toBe("Proud of you.");
    }
  });

  it("can't keep talking once the conversation has hit its cap", async () => {
    const { record } = await kimiTurn(createWorld(START), NEW_KIMI_MIND, fakeClient(kimiReply("talkToMando", "And another thing")), PROMPT, "heartbeat", { heard: null, talkAllowed: false }, half);
    expect(record.outcome).toBe("rejected");
  });

  it("draws her next check-in for when he's out: 30 to 60 minutes, in whole ticks", async () => {
    const turn = (r: number) => kimiTurn(createWorld(START), NEW_KIMI_MIND, fakeClient(kimiReply("wait")), PROMPT, "heartbeat", OPEN, () => r);
    expect((await turn(0)).mind.nextAloneCheckMinutes).toBe(30);
    expect((await turn(0.9999)).mind.nextAloneCheckMinutes).toBe(60);
    expect((await turn(0.5)).mind.nextAloneCheckMinutes % 5).toBe(0);
  });

  it("also draws her check-in for while he sleeps: 120 to 180 minutes", async () => {
    const turn = (r: number) => kimiTurn(createWorld(START), NEW_KIMI_MIND, fakeClient(kimiReply("wait")), PROMPT, "heartbeat", OPEN, () => r);
    expect((await turn(0)).mind.nextAsleepCheckMinutes).toBe(120);
    expect((await turn(0.9999)).mind.nextAsleepCheckMinutes).toBe(180);
  });

  it("survives the AI failing", async () => {
    const w = createWorld(START);
    const { world, record } = await kimiTurn(w, NEW_KIMI_MIND, fakeClient(new Error("AI request failed: 500")), PROMPT, "heartbeat", OPEN, half);
    expect(record.outcome).toBe("failed");
    expect(world).toBe(w);
  });
});

describe("kimiTurn: mood", () => {
  it("keeps her mood in the record when she gives one", async () => {
    const withMood = JSON.stringify({ thought: "Again.", speech: "", action: "wait", mood: "fed up" });
    const { record } = await kimiTurn(createWorld(START), NEW_KIMI_MIND, fakeClient(withMood), PROMPT, "heartbeat", { heard: null, talkAllowed: true }, () => 0.5);
    expect(record.mood).toBe("fed up");
  });
});
