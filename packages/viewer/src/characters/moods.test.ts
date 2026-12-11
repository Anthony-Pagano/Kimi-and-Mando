import { describe, expect, it } from "vitest";
import { KIMI_MOODS, MANDO_MOODS } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { DEFAULT_MOODS, moodOf, nextMoods } from "./moods";

/** A turn with a mood (or none, or a wrong one). */
function turn(who: "mando" | "kimi", mood?: unknown): LogEntry & { kind: "mind" } {
  const response = { thought: "…", speech: "", action: who === "mando" ? "scrollPhone" : "wait", ...(mood === undefined ? {} : { mood }) };
  return { kind: "mind", mind: { at: 0, who, response, trigger: "heartbeat", outcome: "started", reason: null, words: null } as never };
}

describe("moods", () => {
  it("start as bored and calm", () => {
    expect(DEFAULT_MOODS).toEqual({ mando: "bored", kimi: "calm" });
    expect(MANDO_MOODS[0]).toBe("bored");
    expect(KIMI_MOODS[0]).toBe("calm");
  });

  it("read only moods that character can have", () => {
    expect(moodOf(turn("mando", "smug").mind)).toBe("smug");
    expect(moodOf(turn("kimi", "fed up").mind)).toBe("fed up");
    // Kimi's mood on Mando, a made-up one, or not a word at all: no mood.
    expect(moodOf(turn("mando", "fed up").mind)).toBeNull();
    expect(moodOf(turn("kimi", "furious").mind)).toBeNull();
    expect(moodOf(turn("kimi", 3).mind)).toBeNull();
    expect(moodOf(turn("mando").mind)).toBeNull();
    // A turn with no answer at all (the AI call failed).
    expect(moodOf({ ...turn("mando", "smug").mind, response: null, outcome: "failed" } as never)).toBeNull();
  });

  it("take each character's latest mood, and keep the last when a turn has none", () => {
    let moods = nextMoods(DEFAULT_MOODS, [turn("mando", "guilty"), turn("kimi", "frustrated"), turn("mando", "excited")]);
    expect(moods).toEqual({ mando: "excited", kimi: "frustrated" });
    moods = nextMoods(moods, [turn("mando"), turn("kimi"), { kind: "event", event: { type: "newWeek", at: 0, points: 100 } }]);
    expect(moods).toEqual({ mando: "excited", kimi: "frustrated" });
  });
});
