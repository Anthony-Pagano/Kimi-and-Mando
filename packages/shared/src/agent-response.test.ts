import { describe, expect, it } from "vitest";
import { mandoResponseSchema } from "./agent-response";

// The shape prompts/mando.md asks for: { thought, speech, action, minutes? }.
const valid = { thought: "Rent's days away.", speech: "", action: "sleep", minutes: 480 };
const parses = (value: unknown) => mandoResponseSchema.safeParse(value).success;

describe("mandoResponseSchema", () => {
  it("accepts a valid response, with or without minutes", () => {
    expect(parses(valid)).toBe(true);
    expect(parses({ thought: "Shower.", speech: "", action: "shower" })).toBe(true);
  });

  it("treats minutes: null or 0 as not given (models write both for \"not applicable\")", () => {
    for (const minutes of [null, 0]) {
      const result = mandoResponseSchema.safeParse({ ...valid, action: "shower", minutes });
      expect(result.success && result.data.minutes).toBe(undefined);
    }
  });

  it("rejects actions that don't exist or aren't built yet, and a missing action", () => {
    expect(parses({ ...valid, action: "fly" })).toBe(false);
    expect(parses({ ...valid, action: "talkToKimi" })).toBe(false);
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
