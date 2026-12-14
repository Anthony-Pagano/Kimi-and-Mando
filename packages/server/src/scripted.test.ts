import { keepSchema, kimiResponseSchema, mandoResponseSchema, nudgeSchema, ratingSchema, wantSchema, reflectionSchema, shotListSchema, videoCheckSchema, videoIdeaSchema } from "@kimi-mando/shared";
import { checkShotList, lengthRange } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { INTEREST_SCRIPT, KIMI_SCRIPT, MANDO_SCRIPT, scriptedAgents, VIDEO_SCRIPT } from "./scripted";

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

  it("has him find an interest, with a reply that does for every question", () => {
    for (const line of INTEREST_SCRIPT) for (const schema of [ratingSchema, wantSchema, nudgeSchema, keepSchema]) expect(schema.safeParse(JSON.parse(line)).success).toBe(true);
    expect(MANDO_SCRIPT.map((line) => mandoResponseSchema.parse(JSON.parse(line))).find(({ action }) => action === "research")?.topic).toBeDefined();
  });

  it("has Mando go on each of his outings, for a length the world allows", () => {
    const asked = MANDO_SCRIPT.map((line) => mandoResponseSchema.parse(JSON.parse(line)));
    for (const outing of ["beachTrip", "shoppingSpree", "arcadeTrip"] as const) {
      const reply = asked.find(({ action }) => action === outing);
      expect(reply, outing).toBeDefined();
      const { min, max } = lengthRange(outing);
      const minutes = reply!.minutes ?? (min === max ? min : 0);
      expect(minutes, outing).toBeGreaterThanOrEqual(min);
      expect(minutes, outing).toBeLessThanOrEqual(max);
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
