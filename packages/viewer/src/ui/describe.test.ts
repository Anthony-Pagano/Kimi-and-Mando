import type { WorldEvent } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { Mind } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { actionWords, clockTime, eventWords, refusalWords, turnWords, unheardWords } from "./describe";
import { kimiTurn, mandoTurn, noAnswerTurn } from "./test-entries";

const noAnswer = (outcome: "failed" | "invalid", reason: string): Mind => mindOf(noAnswerTurn(0, "mando", outcome, reason));

const mindOf = (entry: ReturnType<typeof mandoTurn>): Mind => (entry.kind === "mind" ? entry.mind : (null as never));

describe("plain words", () => {
  it("splits action names into words", () => {
    expect(actionWords("scrollPhone")).toBe("scroll phone");
    expect(actionWords("checkFollowerStats")).toBe("check follower stats");
    expect(actionWords("nap")).toBe("nap");
    expect(actionWords("talkToMando")).toBe("talk to Mando");
    expect(actionWords("talkToKimi")).toBe("talk to Kimi");
    expect(actionWords("watchTv")).toBe("watch TV");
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
      { type: "contentPosted", at: 0, video: { filmedAt: 0, title: "Me and my fridge" }, outcome: "viral", coins: 300, followers: 900 },
      { type: "videoFilmed", at: 0, video: { filmedAt: 0, title: "Me and my fridge" } },
      { type: "filmingFailed", at: 0 },
      { type: "videoRefused", at: 0, video: { filmedAt: 0, title: "Me and my fridge" }, reason: "it has a link in it" },
      { type: "uploadFailed", at: 0, video: { filmedAt: 0, title: "Me and my fridge" } },
      { type: "videoSent", at: 0, video: { filmedAt: 0, title: "Me and my fridge" } },
      { type: "videoUp", at: 0, video: { filmedAt: 0, title: "Me and my fridge" } },
      { type: "videoEdited", at: 0, video: { filmedAt: 0, title: "My fridge, reviewed" }, was: "Me and my fridge" },
      { type: "videoEdited", at: 0, video: { filmedAt: 0, title: "Me and my fridge" }, was: "Me and my fridge" },
      { type: "videoLeftAlone", at: 0, video: { filmedAt: 0, title: "Me and my fridge" } },
      { type: "videoBinned", at: 0, video: { filmedAt: 0, title: "Me and my fridge" } },
    ];
    expect(events.map(eventWords)).toEqual([
      "Mando started to scroll phone (30 min)",
      "Mando finished: scroll phone",
      "Kimi started: talk to Mando",
      "Kimi finished: talk to Mando",
      "Mando found the controller, and worked out Kimi hid it",
      "A new week: Kimi's points are back to 100",
      "Followers: 120 (+4)",
      "Video posted, “Me and my fridge”: viral, 300 coins, 900 followers",
      "Mando made a video: “Me and my fridge”",
      "The footage was no good, so there's no video",
      "Instagram wouldn't take “Me and my fridge”: it has a link in it",
      "“Me and my fridge” didn't go up: the upload failed",
      "Mando posted “Me and my fridge”. It's on its way up",
      "“Me and my fridge” is up on Instagram",
      "Mando changed “Me and my fridge”. Now it's “My fridge, reviewed”",
      "Mando changed “Me and my fridge”",
      "Mando went through “Me and my fridge” and left it as it was",
      "Mando binned “Me and my fridge”",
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

describe("why his turn didn't work, for the audience", () => {
  it("keeps the world's reason where it already reads well", () => {
    for (const reason of [
      "Moving out isn't something he chooses: it happens after an eviction.",
      "He has to move out first.",
      "The fridge is empty.",
      "The controller isn't in the living area.",
      "He doesn't have his phone.",
      "The pizza shop has no more shifts today: he's already worked 2.",
      "There's food in the fridge: noodles are for when there's nothing else.",
      "He can afford a grocery run (30 coins): noodles are for when he's broke.",
      "There's no filmed video to post.",
      "Nothing's missing.",
    ]) {
      expect(refusalWords(reason)).toBe(reason);
    }
  });

  it("puts the ones written for the AI in plain words", () => {
    expect(refusalWords("Mando is busy with gamingMarathon and can't be interrupted.")).toBe("He's still busy with something else.");
    expect(refusalWords("Choose how long to scrollPhone: 10 to 120 minutes.")).toBe("He didn't decide how long.");
    for (const reason of ["shower always takes 15 minutes.", "nap must last 20 to 90 minutes.", "Lengths must be a multiple of 5 minutes."]) {
      expect(refusalWords(reason)).toBe("It can't be done in that time.");
    }
    expect(refusalWords("Not enough coins: groceryRun costs 30, he has 12.")).toBe("Not enough coins: it costs 30, he has 12.");
    expect(refusalWords("Say which video to edit: 1 to 3.")).toBe("He didn't say which video.");
    expect(refusalWords("You've been talking a while: do something instead.")).toBe("They've talked enough for now.");
    expect(refusalWords("You chose to talk to Kimi but didn't say anything.")).toBe("He didn't say anything.");
  });

  it("at least writes out the names of actions in a reason it doesn't know", () => {
    expect(refusalWords("No filmContent on Sundays.")).toBe("No film content on Sundays.");
  });
});

describe("why a line went unheard", () => {
  const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
  const doing = (action: string | null, location = "livingArea") =>
    ({ ...start, mando: { ...start.mando, location, activity: action && { action, startedAt: 0, endsAt: 1 } } }) as typeof start;
  const refused = (reason: string): Mind => mindOf(kimiTurn(1, "Hm.", "Hey!", "unheard", { outcome: "rejected", reason }));
  const started = mindOf(kimiTurn(1, "Hm.", "Hey!", "unheard"));

  it("goes by what he was doing: out, asleep or busy", () => {
    expect(unheardWords(refused("Mando is out."), doing("workShift", "away"), VISUALS)).toBe("he's out");
    expect(unheardWords(refused("Mando is asleep."), doing("sleep"), VISUALS)).toBe("he's asleep");
    expect(unheardWords(refused("Mando is asleep."), doing("nap"), VISUALS)).toBe("he's asleep");
    expect(unheardWords(refused("Mando is busy with filmContent and won't listen until it's done."), doing("filmContent"), VISUALS)).toBe("he's busy");
    // She did something else and spoke as she did: only what he's doing can have kept him from hearing.
    expect(unheardWords(started, doing("gamingMarathon"), VISUALS)).toBe("he's busy");
    expect(unheardWords(started, doing("sleep"), VISUALS)).toBe("he's asleep");
  });

  it("says it was never said when he could have heard it: the world refused the turn for something else", () => {
    expect(unheardWords(refused("Not enough points: talkToMando costs 1, you have 0."), doing("watchTv"), VISUALS)).toBe("not said");
    expect(unheardWords(refused("You've been talking a while: do something instead, or wait."), doing(null), VISUALS)).toBe("not said");
  });

  it("says the same of a line of his: she always hears him, so it was his turn that was refused", () => {
    const his = mindOf(mandoTurn(1, "Hm.", "Hey!", "unheard", { outcome: "rejected", reason: "The fridge is empty." }));
    expect(unheardWords(his, doing(null), VISUALS)).toBe("not said");
  });
});
