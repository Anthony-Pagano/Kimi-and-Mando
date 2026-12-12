import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import type { TurnRecord } from "../brain/mando-turn";
import { addRuleBreaks, countEvent, countReflection, countTurn, emptyStats, freshBreaks, summaryLines } from "./run-summary";

const START = Date.parse("2026-12-15T20:00:00Z");
const turn = (action: string, outcome: TurnRecord["outcome"] = "started"): TurnRecord => ({
  at: START,
  trigger: "heartbeat",
  thought: "Hm.",
  speech: "",
  action: { action },
  outcome,
  reason: null,
});

describe("countTurn", () => {
  it("counts outcomes per agent, and the actions that went ahead", () => {
    let stats = emptyStats();
    stats = countTurn(stats, "mando", turn("workShift"));
    stats = countTurn(stats, "mando", turn("gamingMarathon", "rejected"));
    stats = countTurn(stats, "kimi", turn("wait"));
    stats = countTurn(stats, "kimi", turn("wait"));
    expect(stats.turns.mando).toEqual({ started: 1, rejected: 1, invalid: 0, failed: 0 });
    expect(stats.mandoActions).toEqual({ workShift: 1 });
    expect(stats.kimiActions).toEqual({ wait: 2 });
  });
});

describe("summaryLines", () => {
  const start = createWorld(START);
  const end = { ...start, coins: 61, content: { ...start.content, followers: 113 }, kimi: { points: 39, activity: null } };

  it("reports money, followers, points, work, videos and calls", () => {
    let stats = emptyStats();
    for (const action of ["workShift", "filmContent", "filmContent", "postContent"]) stats = countTurn(stats, "mando", turn(action));
    stats = countTurn(stats, "mando", turn("", "invalid"));
    stats = countTurn(stats, "kimi", turn("talkToMando"));
    stats = countTurn(stats, "kimi", turn("", "failed"));
    const text = summaryLines(stats, start, end, 372).join("\n");
    expect(text).toContain("Coins: 30 → 61. Followers: 100 → 113. Kimi's points: 50 → 39.");
    expect(text).toContain("Mando worked 1 shift and 0 late-night grinds, filmed 2 videos, edited 0 and posted 1.");
    expect(text).toContain("AI calls: 7 (Mando 5, Kimi 2). Rejected actions: 0. Invalid replies: 1. Failed calls: 1.");
    expect(text).toContain("Kimi did: talkToMando 1");
    expect(text).toContain("Rules broken: none.");
    expect(text).toContain("Real time: 6m 12s.");
  });

  it("lists every rule break on its own line", () => {
    const stats = addRuleBreaks(emptyStats(), [
      { rule: "points", detail: "Kimi has -1 points." },
      { rule: "coins", detail: "Mando has -5 coins." },
    ]);
    const lines = summaryLines(stats, start, end, 1);
    expect(lines).toContain("Rules broken: 2.");
    expect(lines).toContain("  - Kimi has -1 points.");
    expect(lines).toContain("  - Mando has -5 coins.");
  });

  it("a break that lasts is new only once, even as its numbers change", () => {
    const hunger = (value: number) => ({ rule: "hunger", detail: `Mando's hunger is ${value}.` });
    expect(freshBreaks(new Set(), [hunger(101)])).toEqual([hunger(101)]);
    expect(freshBreaks(new Set(["hunger"]), [hunger(102)])).toEqual([]);
  });

  it("reports rent days and what happened to him", () => {
    expect(summaryLines(emptyStats(), start, end, 1)).toContain("Rent days: none yet.");
    expect(summaryLines(emptyStats(), start, end, 1)).toContain("Things that happened to him: none.");
    let stats = emptyStats();
    stats = countEvent(stats, { type: "rentPaid", at: START, rent: 100, coinsLeft: 7 });
    stats = countEvent(stats, { type: "evicted", at: START, coinsTaken: 40, followersLost: 20 });
    stats = countEvent(stats, { type: "luckWeekRolled", at: START, week: "drought" });
    stats = countEvent(stats, { type: "luckEvent", at: START, name: "findsMoneyInCouch", coins: 7 });
    stats = countEvent(stats, { type: "luckEvent", at: START, name: "parkingFine", coins: -10 });
    const lines = summaryLines(stats, start, end, 1);
    expect(lines).toContain("Rent days: 1 paid, 1 evicted. Weeks rolled: drought.");
    expect(lines).toContain("Things that happened to him: findsMoneyInCouch +7, parkingFine -10.");
  });

  it("counts the weekly reflections, saved or not", () => {
    expect(summaryLines(emptyStats(), start, end, 1)).toContain("Reflections: none yet.");
    const reflection = { who: "mando" as const, at: START, week: 1, reason: null };
    let stats = countReflection(emptyStats(), { ...reflection, text: "Fine week.", outcome: "saved" });
    stats = countReflection(stats, { ...reflection, who: "kimi", text: null, outcome: "invalid", reason: "empty" });
    expect(summaryLines(stats, start, end, 1)).toContain("Reflections: 1 saved, 1 not saved.");
  });

  it("real time never reads 60 seconds", () => {
    expect(summaryLines(emptyStats(), start, end, 359.6)).toContain("Real time: 6m 0s.");
  });
});
