import { describe, expect, it } from "vitest";
import { parseKimiResponse, parseMandoResponse } from "./parse-response";

const valid = JSON.stringify({ thought: "Ugh, Wednesday.", speech: "", action: "shower" });

describe("parseMandoResponse", () => {
  it("accepts a valid reply, with or without a code fence", () => {
    expect(parseMandoResponse(valid)).toMatchObject({ ok: true, response: { action: "shower" } });
    expect(parseMandoResponse("```json\n" + valid + "\n```").ok).toBe(true);
  });

  it("rejects replies that aren't valid, with a reason, without throwing", () => {
    const bad = [
      "Sure! I'll shower.",
      "[]",
      JSON.stringify({ thought: "hm", speech: "", action: "fly" }),
      JSON.stringify({ thought: "hm", speech: "", action: "sleep", minutes: "480" }),
    ];
    for (const text of bad) {
      const result = parseMandoResponse(text);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason.length).toBeGreaterThan(0);
    }
  });
});

describe("parseKimiResponse", () => {
  it("accepts her shape and rejects an action that isn't hers, with a reason", () => {
    const hers = JSON.stringify({ thought: "Patience.", speech: "Morning!", action: "talkToMando" });
    expect(parseKimiResponse(hers)).toMatchObject({ ok: true, response: { action: "talkToMando" } });
    const notHers = parseKimiResponse(JSON.stringify({ thought: "hm", speech: "", action: "workShift" }));
    expect(notHers.ok).toBe(false);
    if (!notHers.ok) expect(notHers.reason).toMatch(/action/);
  });
});
