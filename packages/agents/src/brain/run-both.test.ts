import type { WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { loadPrompt } from "../prompt/load-prompt";
import { KIMI_PLACEHOLDERS, MANDO_PLACEHOLDERS, parsePromptFile } from "../prompt/prompt-file";
import { fakeClient, kimiReply, reply, scriptedClient } from "./fake-client";
import { runBoth } from "./run-both";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const MANDO_PROMPT = parsePromptFile(loadPrompt("mando"), MANDO_PLACEHOLDERS);
const KIMI_PROMPT = parsePromptFile(loadPrompt("kimi"), KIMI_PLACEHOLDERS);
const prompts = { mandoPrompt: MANDO_PROMPT, kimiPrompt: KIMI_PROMPT, random: () => 0.5 };

describe("runBoth: privacy", () => {
  it("neither agent's thoughts ever reach the other's prompt, and Mando never sees points, luck or hiding", async () => {
    // Mando chats, scrolls and searches; Kimi chats, helps and hides things. Every thought is a unique marker.
    const mandoActions = [reply("talkToKimi", undefined, "", "Morning, Kimi."), reply("scrollPhone", 15), reply("searchForItem"), reply("watchTv", 30, "", "Leave it.")];
    const kimiActions = [kimiReply("talkToMando", "Shift today?"), kimiReply("hideController"), kimiReply("setUpCamera", "Camera's ready."), kimiReply("wait")];
    const withThought = (json: string, thought: string) => JSON.stringify({ ...JSON.parse(json), thought });
    const mandoClient = scriptedClient((n) => withThought(mandoActions[n % mandoActions.length] ?? "", `MANDO-THOUGHT-${n}`));
    const kimiClient = scriptedClient((n) => withThought(kimiActions[n % kimiActions.length] ?? "", `KIMI-THOUGHT-${n}`));

    await runBoth(createWorld(START), { ...prompts, minutes: 12 * 60, mandoClient, kimiClient });

    expect(mandoClient.prompts.length).toBeGreaterThan(10);
    expect(kimiClient.prompts.length).toBeGreaterThan(10);
    for (const p of kimiClient.prompts) expect(p.system + p.user).not.toContain("MANDO-THOUGHT");
    for (const p of mandoClient.prompts) {
      expect(p.system + p.user).not.toContain("KIMI-THOUGHT");
      expect(p.user).not.toMatch(/points?\b|fortune|luck|hidden|hid\b/i);
    }
  });
});

describe("runBoth: dice", () => {
  it("Kimi's check-in times use her own dice, so her turns can't shift the world's luck", async () => {
    const worldDice = () => {
      throw new Error("Kimi drew from the world's dice");
    };
    const mandoClient = fakeClient(reply("scrollPhone", 15));
    const kimiClient = fakeClient(kimiReply("wait"));
    await runBoth(createWorld(START), { ...prompts, minutes: 30, mandoClient, kimiClient, random: worldDice, kimiRandom: () => 0.5 });
    expect(kimiClient.prompts.length).toBeGreaterThan(0);
  });
});

describe("runBoth: speech", () => {
  it("his words reach her next prompt, and hers reach his", async () => {
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "What's the plan?"), reply("scrollPhone", 15));
    const kimiClient = fakeClient(kimiReply("talkToMando", "One shift today."), kimiReply("wait"));
    await runBoth(createWorld(START), { ...prompts, minutes: 30, mandoClient, kimiClient });
    expect(kimiClient.prompts.some((p) => p.user.includes('Mando just said to you: "What\'s the plan?"'))).toBe(true);
    expect(mandoClient.prompts.some((p) => p.user.includes('Kimi just said to you: "One shift today."'))).toBe(true);
  });
});

describe("runBoth: conversation cap", () => {
  it("after six lines in a row, talking stops until someone acts", async () => {
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "Nah."));
    const kimiClient = fakeClient(kimiReply("talkToMando", "Please?"));
    const talked: string[] = [];
    await runBoth(createWorld(START), {
      ...prompts,
      minutes: 120,
      mandoClient,
      kimiClient,
      onTurn: (_who, record) => {
        if (record.outcome === "started") talked.push(record.action?.action ?? "");
      },
    });
    expect(talked).toHaveLength(6);
    expect(mandoClient.prompts.at(-1)?.user).not.toContain("- talkToKimi");
    expect(kimiClient.prompts.at(-1)?.user).not.toContain("- talkToMando");
  });
});

describe("runBoth: points", () => {
  it("Kimi's points never go below zero, however hard she pushes", async () => {
    const mandoClient = fakeClient(reply("scrollPhone", 15, "Hm.", "Yeah, yeah."));
    const kimiClient = fakeClient(kimiReply("guiltTrip", "Rent, Mando."));
    let lowest = Infinity;
    const result = await runBoth(createWorld(START), {
      ...prompts,
      minutes: 12 * 60,
      mandoClient,
      kimiClient,
      onTurn: (_who, _record, world: WorldState) => {
        lowest = Math.min(lowest, world.kimi.points);
      },
    });
    expect(lowest).toBeGreaterThanOrEqual(0);
    expect(result.world.kimi.points).toBeLessThan(3);
  });
});

describe("runBoth: calls", () => {
  it("a failing AI waits for the heartbeat even when someone has just spoken to them", async () => {
    const mandoClient = fakeClient(reply("talkToKimi", undefined, "Hm.", "Hey Kimi."), reply("scrollPhone", 30));
    const kimiClient = fakeClient(new Error("AI request failed: 429"));
    await runBoth(createWorld(START), { ...prompts, minutes: 60, mandoClient, kimiClient });
    // Her first try, then one per 15-minute heartbeat, not one every 5-minute tick.
    expect(kimiClient.prompts.length).toBeLessThanOrEqual(6);
  });

  it("while Mando sleeps, neither calls the AI every tick", async () => {
    const mandoClient = fakeClient(reply("sleep", 480));
    const kimiClient = fakeClient(kimiReply("wait"));
    await runBoth(createWorld(START), { ...prompts, minutes: 480, mandoClient, kimiClient });
    expect(mandoClient.prompts).toHaveLength(2); // falling asleep, waking up
    expect(kimiClient.prompts.length).toBeLessThanOrEqual(1 + 480 / 30 + 1); // at most every 30 minutes
  });

  it("a failing AI waits for the heartbeat instead of calling every tick", async () => {
    const mandoClient = fakeClient(new Error("AI request failed: 500"));
    const kimiClient = fakeClient(new Error("AI request failed: 500"));
    await runBoth(createWorld(START), { ...prompts, minutes: 60, mandoClient, kimiClient });
    expect(mandoClient.prompts.length).toBeLessThanOrEqual(5);
    expect(kimiClient.prompts.length).toBeLessThanOrEqual(5);
  });
});

describe("runBoth: onTick", () => {
  it("is called once per tick with that tick's world", async () => {
    const times: number[] = [];
    await runBoth(createWorld(START), {
      ...prompts,
      minutes: 30,
      mandoClient: fakeClient(reply("sleep", 480)),
      kimiClient: fakeClient(kimiReply("wait")),
      onTick: (world) => times.push(world.time),
    });
    expect(times).toEqual([1, 2, 3, 4, 5, 6].map((n) => START + n * 5 * 60_000));
  });
});
