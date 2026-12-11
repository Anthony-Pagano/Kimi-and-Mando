import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { fakeClient, reply } from "./fake-client";
import { parsePromptFile } from "../prompt/prompt-file";
import { mandoTurn, NEW_MIND } from "./mando-turn";

const START = Date.parse("2026-12-15T21:00:00Z");
const PROMPT = parsePromptFile("You are Mando.\n<!-- CHANGING PART -->\n{{perception}}\n{{available_actions}}");

describe("mandoTurn", () => {
  it("starts the chosen action and remembers the thought", async () => {
    const w = createWorld(START);
    const client = fakeClient(reply("shower", undefined, "Shower time."));
    const { world, mind, record } = await mandoTurn(w, NEW_MIND, client, PROMPT, "heartbeat");
    expect(record.outcome).toBe("started");
    expect(world.mando.activity?.action).toBe("shower");
    expect(mind.memory.thoughts.at(-1)?.text).toBe("Shower time.");
    expect(mind.lastThoughtAt).toBe(START);
  });

  it("rejects an impossible choice and shows the reason in his next prompt", async () => {
    const w = createWorld(START);
    const hidden = { ...w, items: { ...w.items, controller: "hidden" as const } };
    const client = fakeClient(reply("gamingMarathon", 180), reply("shower"));
    const first = await mandoTurn(hidden, NEW_MIND, client, PROMPT, "heartbeat");
    expect(first.record.outcome).toBe("rejected");
    expect(first.world).toBe(hidden);
    await mandoTurn(first.world, first.mind, client, PROMPT, "heartbeat");
    expect(client.prompts[1]?.user).toContain("controller isn't in the living area");
  });

  it("treats a garbled reply as invalid and changes nothing", async () => {
    const w = createWorld(START);
    const { world, record } = await mandoTurn(w, NEW_MIND, fakeClient("I think I'll shower"), PROMPT, "heartbeat");
    expect(record.outcome).toBe("invalid");
    expect(record.reason).toEqual(expect.any(String));
    expect(world).toBe(w);
  });

  it("survives the AI failing", async () => {
    const w = createWorld(START);
    const { world, record } = await mandoTurn(w, NEW_MIND, fakeClient(new Error("AI request failed: 500")), PROMPT, "heartbeat");
    expect(record.outcome).toBe("failed");
    expect(world).toBe(w);
  });

});
