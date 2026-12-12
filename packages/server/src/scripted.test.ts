import { kimiResponseSchema, mandoResponseSchema, reflectionSchema, shotListSchema, videoCheckSchema, videoIdeaSchema } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { checkShotList } from "@kimi-mando/sim";
import { KIMI_SCRIPT, MANDO_SCRIPT, scriptedAgents, VIDEO_SCRIPT } from "./scripted";

describe("the scripted agents", () => {
  it("every line is a valid reply and a valid reflection, with a mood for the viewer", () => {
    for (const line of MANDO_SCRIPT) {
      const data: unknown = JSON.parse(line);
      expect(mandoResponseSchema.parse(data).mood).toBeDefined();
      expect(reflectionSchema.safeParse(data).success).toBe(true);
    }
    for (const line of KIMI_SCRIPT) {
      const data: unknown = JSON.parse(line);
      expect(kimiResponseSchema.parse(data).mood).toBeDefined();
      expect(reflectionSchema.safeParse(data).success).toBe(true);
    }
  });

  it("every video can be made, and may go up", () => {
    for (const line of VIDEO_SCRIPT) {
      const data: unknown = JSON.parse(line);
      expect(videoIdeaSchema.safeParse(data).success).toBe(true);
      expect(checkShotList(shotListSchema.parse(data))).toBeNull();
      expect(videoCheckSchema.parse(data).ok).toBe(true);
    }
  });

  it("go round their script, so a long run keeps varying", async () => {
    const { mandoClient } = scriptedAgents();
    const prompt = { system: "", user: "" };
    const replies = [];
    for (let i = 0; i <= MANDO_SCRIPT.length; i++) replies.push(await mandoClient.complete(prompt));
    expect(replies.at(-1)).toBe(MANDO_SCRIPT[0]);
    expect(new Set(replies).size).toBe(MANDO_SCRIPT.length);
  });
});
