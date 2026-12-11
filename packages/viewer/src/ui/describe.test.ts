import type { WorldEvent } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { Mind } from "../data/feed";
import { actionWords, clockTime, eventWords, turnWords } from "./describe";
import { mandoTurn, noAnswerTurn } from "./test-entries";

const noAnswer = (outcome: "failed" | "invalid", reason: string): Mind => mindOf(noAnswerTurn(0, "mando", outcome, reason));

const mindOf = (entry: ReturnType<typeof mandoTurn>): Mind => (entry.kind === "mind" ? entry.mind : (null as never));

describe("plain words", () => {
  it("splits action names into words", () => {
    expect(actionWords("scrollPhone")).toBe("scroll phone");
    expect(actionWords("checkFollowerStats")).toBe("check follower stats");
    expect(actionWords("nap")).toBe("nap");
  });

  it("tells the time on the apartment's clock (Sydney), with the day", () => {
    // 2026-12-09 14:05 in Sydney (summer, +11:00) is 03:05 UTC.
    expect(clockTime(Date.parse("2026-12-09T03:05:00Z"), VISUALS.history.timeZone)).toBe("Wed 14:05");
    expect(clockTime(Date.parse("2026-12-08T13:00:00Z"), VISUALS.history.timeZone)).toBe("Wed 00:00");
  });

  it("describes every kind of world event", () => {
    const events: WorldEvent[] = [
      { type: "actionStarted", at: 0, action: "scrollPhone", minutes: 30 },
      { type: "actionFinished", at: 0, action: "scrollPhone" },
      { type: "kimiActionStarted", at: 0, action: "talkToMando", words: "" },
      { type: "kimiActionFinished", at: 0, action: "talkToMando", words: "" },
      { type: "itemFound", at: 0, item: "controller", searching: true, caughtKimi: true },
      { type: "newWeek", at: 0, points: 100 },
      { type: "statsChecked", at: 0, followers: 120, gained: 4 },
      { type: "contentPosted", at: 0, outcome: "viral", coins: 300, followers: 900 },
    ];
    expect(events.map(eventWords)).toEqual([
      "Mando started to scroll phone (30 min)",
      "Mando finished: scroll phone",
      "Kimi started: talk to mando",
      "Kimi finished: talk to mando",
      "Mando found the controller, and worked out Kimi hid it",
      "A new week: Kimi's points are back to 100",
      "Followers: 120 (+4)",
      "Video posted: viral, 300 coins, 900 followers",
    ]);
  });

  it("names an event kind it doesn't know yet instead of breaking", () => {
    expect(eventWords({ type: "rentPaid", at: 0 } as never)).toBe("Rent paid");
  });

  it("gives a turn's thought, speech and what became of it, and the action", () => {
    expect(turnWords(mindOf(mandoTurn(0, "Ugh.", "Later.", "aloud")))).toEqual({
      thought: "Ugh.",
      speech: { text: "Later.", words: "aloud" },
      action: "scroll phone",
      refused: null,
    });
  });

  it("leaves out speech when nothing was said", () => {
    expect(turnWords(mindOf(mandoTurn(0, "Hmm.", "", null)))!.speech).toBeNull();
    expect(turnWords(mindOf(mandoTurn(0, "Hmm.", "   ", "aloud")))!.speech).toBeNull();
  });

  it("says why a refused action was refused", () => {
    const refused = mandoTurn(0, "Food.", "", null, { outcome: "rejected", reason: "the fridge is empty", action: "eatFromFridge" });
    expect(turnWords(mindOf(refused))).toMatchObject({ action: "eat from fridge", refused: "the fridge is empty" });
  });

  it("has no words for a turn without an answer (the AI call failed, or its reply was garbled)", () => {
    expect(turnWords(noAnswer("failed", "the AI didn't answer"))).toBeNull();
    expect(turnWords(noAnswer("invalid", "the reply wasn't JSON"))).toBeNull();
  });
});
