import { LUCK_EVENTS, type WorldEvent } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import type { Mind } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { actionWords, clockTime, eventWords, noAnswerWords, refusalWords, turnWords, unheardWords } from "./describe";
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
      { type: "videoResult", at: 0, video: { filmedAt: 0, title: "Me and my fridge" }, outcome: "decent", coins: 5, views: 12000, likes: 80 },
      { type: "videoResult", at: 0, video: { filmedAt: 0, title: "Me and my fridge" }, outcome: "dead", coins: 0, views: null, likes: null },
      { type: "videosAllDied", at: 0, count: 5 },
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
      "How “Me and my fridge” did: 12,000 views, decent, 5 coins",
      "How “Me and my fridge” did: dead, 0 coins",
      "Mando's last 5 videos all died",
    ]);
  });

  it("tells how rent day went", () => {
    expect(eventWords({ type: "rentPaid", at: 0, rent: 100, coinsLeft: 12 })).toBe("Rent paid: 100 coins. He has 12 left");
    expect(eventWords({ type: "evicted", at: 0, coinsTaken: 91, followersLost: 21 })).toBe("Evicted: he couldn't pay the rent. It cost him 91 coins and 21 followers");
    expect(eventWords({ type: "evicted", at: 0, coinsTaken: 1, followersLost: 0 })).toBe("Evicted: he couldn't pay the rent. It cost him 1 coin");
  });

  it("tells what he looked up, with his score and his reason", () => {
    const rated = { type: "topicRated", at: 0, topic: "beekeeping", score: 4, reason: "Cool, but I'm not wearing that hat." } as const;
    expect(eventWords(rated)).toBe("Mando looked up beekeeping: 4 out of 10. “Cool, but I'm not wearing that hat.”");
    expect(eventWords({ ...rated, about: "bees on city roofs" })).toBe("Mando looked up beekeeping (bees on city roofs): 4 out of 10. “Cool, but I'm not wearing that hat.”");
    // Nothing is quoted when he gave no reason.
    expect(eventWords({ ...rated, reason: " " })).toBe("Mando looked up beekeeping: 4 out of 10");
    expect(eventWords({ type: "researchFailed", at: 0, topic: "beekeeping", why: "noInternet" })).toBe("Mando tried to look up beekeeping, but the internet was down");
    expect(eventWords({ type: "researchFailed", at: 0, topic: "beekeeping", why: "nothingGood" })).toBe("Mando looked up beekeeping and found nothing good");
  });

  it("tells what he's into, what he said about it, and what Kimi answered", () => {
    const kept = { type: "interestKept", at: 0, topic: "stargazing", words: "It's free and I can lie down.", kimi: "It's dark out there. Take a jumper." } as const;
    expect(eventWords(kept)).toBe("Mando is into stargazing now: “It's free and I can lie down.” Kimi: “It's dark out there. Take a jumper.”");
    expect(eventWords({ ...kept, kimi: "" })).toBe("Mando is into stargazing now: “It's free and I can lie down.”");
    expect(eventWords({ ...kept, words: "" })).toBe("Mando is into stargazing now. Kimi: “It's dark out there. Take a jumper.”");
    expect(eventWords({ ...kept, words: "", kimi: "" })).toBe("Mando is into stargazing now");
    expect(eventWords({ ...kept, kimi: "", instead: "origami" })).toBe("Mando is into stargazing now, and gave up origami for it: “It's free and I can lie down.”");
    const passed = { ...kept, type: "interestPassed" } as const;
    expect(eventWords(passed)).toBe("Mando nearly got into stargazing, but left it: “It's free and I can lie down.” Kimi: “It's dark out there. Take a jumper.”");
    expect(eventWords({ ...passed, words: "", kimi: "" })).toBe("Mando nearly got into stargazing, but left it");
    expect(eventWords({ type: "interestFaded", at: 0, topic: "stargazing" })).toBe("Mando has lost interest in stargazing");
  });

  it("tells how his hobbies go", () => {
    expect(eventWords({ type: "hobbyStarted", at: 0, topic: "stargazing" })).toBe("Mando has a hobby now: stargazing");
    const level = { type: "hobbyLevel", at: 0, topic: "stargazing", level: 3, name: "Into it", up: true } as const;
    expect(eventWords(level)).toBe("Mando got better at stargazing: level 3, “Into it”");
    expect(eventWords({ ...level, level: 2, name: "Hobbyist", up: false })).toBe("Mando let stargazing slide: back to level 2, “Hobbyist”");
  });

  it("says which hobby a turn was about", () => {
    const action = (name: string, topic?: string) => turnWords(mindOf(mandoTurn(0, "Hm.", "", null, { action: name, ...(topic === undefined ? {} : { topic }) })))!.action;
    expect(action("practiseHobby", "chess")).toBe("practise chess");
    expect(action("hobbyTrip", "surfing")).toBe("go out for surfing");
    expect(action("teachKimi", "chess")).toBe("teach Kimi chess");
    expect(action("practiseHobby")).toBe("practise hobby");
    expect(action("practiseHobby", "  ")).toBe("practise hobby");
    expect(action("research", "chess")).toBe("research");
  });

  it("tells what he ordered for a hobby, when it came, and when it didn't", () => {
    const ordered = { at: 0, hobby: "surfing", words: "a cheap foam board", price: 10 } as const;
    expect(eventWords({ ...ordered, type: "itemAsked", level: 2 })).toBe("Mando ordered something for surfing: “a cheap foam board”, for 10 coins");
    expect(eventWords({ type: "itemArrived", at: 0, hobby: "surfing", level: 2, words: "a cheap foam board" })).toBe("Mando's new thing for surfing is here: “a cheap foam board”");
    expect(eventWords({ ...ordered, type: "itemNotMade" })).toBe("What Mando ordered for surfing didn't work out: “a cheap foam board”. He has his 10 coins back");
  });

  it("tells what just happened to him, and never calls it luck", () => {
    expect(eventWords({ type: "luckEvent", at: 0, name: "findsMoneyInCouch", coins: 8 })).toBe("Mando found money in the couch: +8 coins");
    expect(eventWords({ type: "luckEvent", at: 0, name: "parkingFine", coins: -1 })).toBe("Mando got a parking fine: −1 coin");
    for (const name of LUCK_EVENTS) {
      const words = eventWords({ type: "luckEvent", at: 0, name, coins: 5 });
      expect(words).not.toMatch(/luck|Something happened|[a-z][A-Z]/);
    }
    // One newer than this viewer.
    expect(eventWords({ type: "luckEvent", at: 0, name: "findsARing" as never, coins: 5 })).toBe("Something happened to Mando: +5 coins");
  });

  it("names an event kind it doesn't know yet instead of breaking", () => {
    expect(eventWords({ type: "catArrived", at: 0 } as never)).toBe("Cat arrived");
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
    // What's shown then is in plain words, whatever the AI service or the check of the reply said.
    expect(noAnswerWords(noAnswer("failed", "429 rate_limit_error"))).toBe("the AI couldn't be reached");
    expect(noAnswerWords(noAnswer("invalid", "Your reply didn't match the format: ✖ Invalid option → at action"))).toBe("the AI's reply was garbled");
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
      "He has no hobby yet.",
      `He isn't good enough at chess for that: it takes "Into it", and he's "Curious".`,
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
    expect(refusalWords('Say what to look up, as the "topic".')).toBe("He didn't say what to look up.");
    expect(refusalWords("A topic is a few words: at most 60 characters.")).toBe("That's too long to look up.");
    expect(refusalWords('He looked up beekeeping on Wed 9 Dec and gave it 4 out of 10: "Not my hat." To do it anyway, he has to add "again": true.')).toBe('He looked up beekeeping on Wed 9 Dec and gave it 4 out of 10: "Not my hat."');
    expect(refusalWords("Not enough coins: shoppingSpree costs 10, he has 4.")).toBe("Not enough coins: it costs 10, he has 4.");
    expect(refusalWords('Say which hobby, as the "topic": chess, surfing.')).toBe("He didn't say which hobby.");
    expect(refusalWords("You've been talking a while: do something instead.")).toBe("They've talked enough for now.");
    expect(refusalWords("You chose to talk to Kimi but didn't say anything.")).toBe("He didn't say anything.");
  });

  it("puts hers in plain words too", () => {
    expect(refusalWords("Mando is busy with movingOut and won't listen until it's done.")).toBe("He's busy and won't listen.");
    expect(refusalWords("You're busy with makePlan until it's done.")).toBe("She's still busy with something else.");
    expect(refusalWords("Not enough points: makePlan costs 2, you have 0.")).toBe("Not enough points: it costs 2, she has 0.");
    expect(refusalWords("Waiting is silent: to be heard, choose talkToMando when it's on your list. It's free.")).toBe("She can't say something and wait in silence.");
    expect(refusalWords("leaveNote needs words: put them in speech.")).toBe("She didn't put it into words.");
    expect(refusalWords("You've been talking a while: do something instead, or wait.")).toBe("They've talked enough for now.");
    expect(refusalWords("Mando's home: talk to him instead of leaving a note.")).toBe("Mando's home, so she can just tell him.");
    expect(refusalWords("He already has your idea; wait until he films it.")).toBe("He already has her idea.");
    expect(refusalWords("He's filming right now; your idea is for his next video.")).toBe("He's filming right now; her idea is for his next video.");
    expect(refusalWords("He has a filmed video to post first; your idea is for the next one.")).toBe("He has a filmed video to post first; her idea is for the next one.");
    for (const reason of [
      "Mando is out.",
      "Mando is asleep.",
      "The camera's already set up.",
      "His work clothes are already laid out.",
      "There's no unprepped meal in the fridge.",
      "The controller's already hidden.",
      "He's using the controller right now.",
      "His phone's already hidden.",
      "He has his phone on him.",
    ]) {
      expect(refusalWords(reason)).toBe(reason);
    }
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

  it("says he's leaving while he's only just going out", () => {
    const { at } = refused("Mando is out.");
    const out = (startedAt: number) => {
      const state = doing("workShift", "away");
      return { ...state, mando: { ...state.mando, activity: { ...state.mando.activity!, startedAt } } };
    };
    expect(unheardWords(refused("Mando is out."), out(at), VISUALS)).toBe("he's leaving");
    expect(unheardWords(refused("Mando is out."), out(at - 5 * 60_000), VISUALS)).toBe("he's out");
  });

  it("says it was never said when he could have heard it: the world refused the turn for something else", () => {
    expect(unheardWords(refused("Not enough points: guiltTrip costs 4, you have 0."), doing("watchTv"), VISUALS)).toBe("not said");
    expect(unheardWords(refused("You've been talking a while: do something instead, or wait."), doing(null), VISUALS)).toBe("not said");
  });

  it("says the same of a line of his: she always hears him, so it was his turn that was refused", () => {
    const his = mindOf(mandoTurn(1, "Hm.", "Hey!", "unheard", { outcome: "rejected", reason: "The fridge is empty." }));
    expect(unheardWords(his, doing(null), VISUALS)).toBe("not said");
  });
});
