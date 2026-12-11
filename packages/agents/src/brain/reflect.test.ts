import { createWorld, DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_LONG_TERM, rememberBig } from "../memory/long-term";
import { EMPTY_MEMORY, rememberThought } from "../memory/short-term";
import { loadPrompt } from "../prompt/load-prompt";
import { parsePromptFile, REFLECTION_PLACEHOLDERS } from "../prompt/prompt-file";
import { fakeClient } from "./fake-client";
import { reflect } from "./reflect";

const MONDAY = Date.parse("2026-12-20T13:00:00Z"); // Mon 21 Dec 00:00 Sydney
const world = createWorld(MONDAY);
const PROMPT = parsePromptFile(loadPrompt("reflection-mando"), REFLECTION_PLACEHOLDERS);
const mind = {
  memory: rememberThought(EMPTY_MEMORY, { at: MONDAY - 60_000, text: "Rent's covered, barely." }),
  longTerm: rememberBig(EMPTY_LONG_TERM, { at: MONDAY - 3_600_000, text: "finished workShift" }),
};
const ENDED = "rent came out: 100 coins, you have 4 left";

describe("reflect", () => {
  it("saves a valid reply as the week's reflection, and the prompt holds the week from its own memory", async () => {
    const client = fakeClient('{"reflection": "  Scraped through. Kimi was relentless, but fine.  "}');
    const { longTerm, record } = await reflect("mando", mind, client, PROMPT, world, 1, ENDED);
    expect(longTerm.reflections).toEqual([{ week: 1, at: MONDAY, text: "Scraped through. Kimi was relentless, but fine." }]);
    expect(longTerm.events).toEqual(mind.longTerm.events);
    expect(record).toEqual({ who: "mando", at: MONDAY, week: 1, text: "Scraped through. Kimi was relentless, but fine.", outcome: "saved", reason: null });
    const prompt = client.prompts[0];
    expect(prompt?.user).toContain("Week 1 is over. rent came out: 100 coins, you have 4 left");
    expect(prompt?.user).toContain("Rent's covered, barely.");
    expect(prompt?.user).toContain("finished workShift");
  });

  it("saves nothing for junk, an empty or an over-long reply, and says why", async () => {
    for (const reply of ["no JSON here", '{"reflection": "   "}', JSON.stringify({ reflection: "a".repeat(DIALS.memory.reflectionMaxChars + 1) })]) {
      const { longTerm, record } = await reflect("mando", mind, fakeClient(reply), PROMPT, world, 1, ENDED);
      expect(longTerm).toBe(mind.longTerm);
      expect(record.outcome).toBe("invalid");
      expect(record.text).toBeNull();
      expect(record.reason).not.toBeNull();
    }
  });

  it("saves nothing when the AI call fails", async () => {
    const { longTerm, record } = await reflect("kimi", mind, fakeClient(new Error("AI request failed: 429")), PROMPT, world, 2, ENDED);
    expect(longTerm).toBe(mind.longTerm);
    expect(record).toMatchObject({ who: "kimi", week: 2, outcome: "failed", text: null, reason: "AI request failed: 429" });
  });

  it("both draft reflection prompts parse with the reflection placeholders", () => {
    expect(() => parsePromptFile(loadPrompt("reflection-kimi"), REFLECTION_PLACEHOLDERS)).not.toThrow();
    expect(PROMPT.system).not.toContain("DRAFT");
  });
});
