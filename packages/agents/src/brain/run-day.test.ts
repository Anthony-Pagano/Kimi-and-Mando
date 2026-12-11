import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { fakeClient, reply } from "./fake-client";
import { runMando } from "./run-day";

const START = Date.parse("2026-12-15T21:00:00Z");

describe("runMando", () => {
  it("doesn't think while he sleeps: 8 hours of sleep is two AI calls", async () => {
    const client = fakeClient(reply({ action: "sleep", minutes: 480 }));
    const result = await runMando(createWorld(START), { minutes: 480, client, identity: "You are Mando." });
    expect(client.prompts).toHaveLength(2);
    expect(result.turns).toBe(2);
  });

  it("a failing AI waits for the heartbeat instead of calling every tick", async () => {
    const client = fakeClient(new Error("AI request failed: 500"));
    await runMando(createWorld(START), { minutes: 60, client, identity: "You are Mando." });
    // The start, then one call per 15-minute heartbeat.
    expect(client.prompts.length).toBeLessThanOrEqual(5);
  });

  it("garbled replies also wait for the heartbeat", async () => {
    const client = fakeClient("not json");
    await runMando(createWorld(START), { minutes: 60, client, identity: "You are Mando." });
    expect(client.prompts.length).toBeLessThanOrEqual(5);
  });
});
