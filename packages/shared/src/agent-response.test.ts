import { describe, expect, it } from "vitest";
import { mandoResponseSchema } from "./agent-response";

const valid = { thought: "Rent's days away.", speech: "", action: { action: "sleep", minutes: 480 } };
const parses = (value: unknown) => mandoResponseSchema.safeParse(value).success;

describe("mandoResponseSchema", () => {
  it("accepts a valid response", () => {
    expect(parses(valid)).toBe(true);
  });

  it("accepts choosing no action", () => {
    expect(parses({ ...valid, action: null })).toBe(true);
  });

  it("rejects actions that don't exist or aren't built yet", () => {
    expect(parses({ ...valid, action: { action: "fly" } })).toBe(false);
    expect(parses({ ...valid, action: { action: "talkToKimi" } })).toBe(false);
  });

  it("rejects lengths that aren't positive whole numbers", () => {
    for (const minutes of ["480", 2.5, 0, Number.NaN]) {
      expect(parses({ ...valid, action: { action: "sleep", minutes } })).toBe(false);
    }
  });

  it("rejects a missing thought or speech that isn't text", () => {
    expect(parses({ speech: "", action: null })).toBe(false);
    expect(parses({ ...valid, speech: 5 })).toBe(false);
  });
});
