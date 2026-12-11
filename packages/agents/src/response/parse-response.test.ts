import { describe, expect, it } from "vitest";
import { parseMandoResponse } from "./parse-response";

const valid = JSON.stringify({ thought: "Ugh, Wednesday.", speech: "", action: { action: "shower" } });

describe("parseMandoResponse", () => {
  it("accepts a valid reply, with or without a code fence", () => {
    expect(parseMandoResponse(valid)).toMatchObject({ ok: true, response: { action: { action: "shower" } } });
    expect(parseMandoResponse("```json\n" + valid + "\n```").ok).toBe(true);
  });

  it("rejects replies that aren't valid, with a reason, without throwing", () => {
    const bad = [
      "Sure! I'll shower.",
      "[]",
      JSON.stringify({ thought: "hm", speech: "", action: { action: "fly" } }),
      JSON.stringify({ thought: "hm", speech: "", action: { action: "sleep", minutes: "480" } }),
    ];
    for (const text of bad) {
      const result = parseMandoResponse(text);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason.length).toBeGreaterThan(0);
    }
  });
});
