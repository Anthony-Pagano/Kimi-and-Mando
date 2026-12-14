import { describe, expect, it } from "vitest";
import { kimiResponseSchema, mandoResponseSchema, ratingSchema, wantSchema } from "./agent-response";

// The shape prompts/mando.md asks for: { thought, speech, action, minutes? }.
const valid = { thought: "Rent's days away.", speech: "", action: "sleep", minutes: 480 };
const parses = (value: unknown) => mandoResponseSchema.safeParse(value).success;

describe("mandoResponseSchema", () => {
  it("accepts a valid response, with or without minutes", () => {
    expect(parses(valid)).toBe(true);
    expect(parses({ thought: "Shower.", speech: "", action: "shower" })).toBe(true);
  });

  it("may say which video to post; null or 0 is not given", () => {
    const reply = { thought: "Post it.", speech: "", action: "postContent" };
    expect(mandoResponseSchema.parse({ ...reply, video: 2 }).video).toBe(2);
    for (const video of [null, 0]) expect(mandoResponseSchema.parse({ ...reply, video }).video).toBeUndefined();
    expect(mandoResponseSchema.safeParse({ ...reply, video: "Fridge" }).success).toBe(false);
  });

  it("treats minutes: null or 0 as not given (models write both for \"not applicable\")", () => {
    for (const minutes of [null, 0]) {
      const result = mandoResponseSchema.safeParse({ ...valid, action: "shower", minutes });
      expect(result.success && result.data.minutes).toBe(undefined);
    }
  });

  it("rejects actions that don't exist or aren't his, and a missing action", () => {
    expect(parses({ ...valid, action: "fly" })).toBe(false);
    expect(parses({ ...valid, action: "talkToMando" })).toBe(false); // Kimi's, not his
    expect(parses({ thought: "hm", speech: "" })).toBe(false);
  });

  it("rejects lengths that aren't positive whole numbers", () => {
    for (const minutes of ["480", 2.5, -5, Number.NaN]) {
      expect(parses({ ...valid, minutes })).toBe(false);
    }
  });

  it("rejects a missing thought or speech that isn't text", () => {
    expect(parses({ speech: "", action: "shower" })).toBe(false);
    expect(parses({ ...valid, speech: 5 })).toBe(false);
  });
});

describe("kimiResponseSchema", () => {
  // The shape prompts/kimi.md asks for: { thought, speech, action }.
  const ok = (value: unknown) => kimiResponseSchema.safeParse(value).success;

  it("accepts her shape", () => {
    expect(ok({ thought: "He's stalling.", speech: "", action: "wait" })).toBe(true);
    expect(ok({ thought: "Try kindness.", speech: "Nice video!", action: "encourageOrPraise" })).toBe(true);
  });

  it("rejects actions that aren't hers, and a missing thought", () => {
    expect(ok({ thought: "hm", speech: "", action: "observeMando" })).toBe(false);
    expect(ok({ thought: "hm", speech: "", action: "workShift" })).toBe(false);
    expect(ok({ speech: "", action: "wait" })).toBe(false);
  });
});

describe("moods (optional, for the viewer)", () => {
  it("keeps a known mood, and treats a missing or unknown one as no mood, never as a bad reply", () => {
    expect(mandoResponseSchema.parse({ ...valid, mood: "smug" }).mood).toBe("smug");
    expect(mandoResponseSchema.parse(valid).mood).toBeUndefined();
    expect(mandoResponseSchema.parse({ ...valid, mood: "furious" }).mood).toBeUndefined();
    const kimi = { thought: "Again?", speech: "", action: "wait" };
    expect(kimiResponseSchema.parse({ ...kimi, mood: "fed up" }).mood).toBe("fed up");
    expect(kimiResponseSchema.parse({ ...kimi, mood: "smug" }).mood).toBeUndefined();
  });
});

describe("looking something up", () => {
  const asked = { thought: "Bees?", speech: "", action: "research" };
  it("takes a topic, what about it, and whether it's again, all of which may be left out", () => {
    expect(mandoResponseSchema.parse({ ...asked, topic: "bees", about: "their dances", again: true })).toMatchObject({ topic: "bees", about: "their dances", again: true });
    expect(mandoResponseSchema.parse({ ...asked, topic: null, about: null, again: null })).toEqual(asked);
  });

  it("takes a score from 0 to 10, and null in any way models write it", () => {
    expect(ratingSchema.safeParse({ score: 11, reason: "x", from: null }).success).toBe(false);
    expect(ratingSchema.safeParse({ score: 5, reason: " ", from: null }).success).toBe(false);
    for (const from of [null, undefined, "", "null", "None"]) expect(ratingSchema.parse({ score: 5, reason: "x", from }).from).toBeNull();
    expect(wantSchema.parse({ want: true, words: "Yes.", instead: "darts" }).instead).toBe("darts");
  });
});
