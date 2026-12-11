import type { Needs, WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { describeConfidence, describeMess, describeNeeds, isGroggy } from "./feelings";

const needs = (n: Partial<Needs>): Needs => ({ hunger: 80, cleanliness: 80, energy: 80, boredom: 20, ...n });
const line = (n: Partial<Needs>, index: number) => describeNeeds(needs(n), "words")[index];

describe("describeNeeds", () => {
  it("hunger: starving below 15, hungry below 40", () => {
    expect(line({ hunger: 14 }, 0)).toBe("Hunger: starving");
    expect(line({ hunger: 15 }, 0)).toBe("Hunger: hungry");
    expect(line({ hunger: 40 }, 0)).toBe("Hunger: not hungry");
  });

  it("boredom: restless above 50, too bored to face work above 75, unbearable above 90", () => {
    expect(line({ boredom: 50 }, 3)).toBe("Boredom: content");
    expect(line({ boredom: 51 }, 3)).toBe("Boredom: restless");
    expect(line({ boredom: 76 }, 3)).toBe("Boredom: too bored to face work");
    expect(line({ boredom: 91 }, 3)).toBe("Boredom: unbearably bored");
  });

  it("cleanliness and energy follow their thresholds", () => {
    expect(line({ cleanliness: 39 }, 1)).toBe("Cleanliness: grubby, wants a shower");
    expect(line({ energy: 14 }, 2)).toBe("Energy: exhausted");
    expect(line({ energy: 29 }, 2)).toBe("Energy: tired");
    expect(line({ energy: 30 }, 2)).toBe("Energy: fine");
  });

  it("shows numbers or both when asked", () => {
    expect(describeNeeds(needs({ hunger: 34 }), "numbers")[0]).toBe("Hunger: 34/100");
    expect(describeNeeds(needs({ hunger: 34.4 }), "both")[0]).toBe("Hunger: hungry (34/100)");
  });
});

describe("isGroggy", () => {
  const START = Date.parse("2026-12-15T21:00:00Z");
  const wokeMinutesAgo = (minutes: number | null): WorldState => {
    const w = createWorld(START);
    return { ...w, mando: { ...w.mando, wokeAt: minutes === null ? null : START - minutes * 60_000 } };
  };

  it("is true for the first hour after waking", () => {
    expect(isGroggy(wokeMinutesAgo(30))).toBe(true);
    expect(isGroggy(wokeMinutesAgo(61))).toBe(false);
    expect(isGroggy(wokeMinutesAgo(null))).toBe(false);
  });
});

describe("describeConfidence", () => {
  it("starts confident (belief 60, fortune 0.6 gives 64)", () => {
    expect(describeConfidence(60, 0.6)).toBe("confident");
  });

  it("low fortune makes him easier to worry (belief 60, fortune 0 gives 40)", () => {
    expect(describeConfidence(60, 0)).toBe("worried about money");
  });
});

describe("describeMess", () => {
  it("tidy, messy above 50, filthy above 80", () => {
    expect(describeMess(50)).toBe("tidy");
    expect(describeMess(51)).toBe("messy");
    expect(describeMess(81)).toBe("filthy");
  });
});
