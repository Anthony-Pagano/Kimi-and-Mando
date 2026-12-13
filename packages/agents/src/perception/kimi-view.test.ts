import type { PostedVideo, WorldState } from "@kimi-mando/shared";
import { createWorld, DIALS, startAction, sydneyDate } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { EMPTY_LONG_TERM, rememberReflection } from "../memory/long-term";
import { EMPTY_MEMORY } from "../memory/short-term";
import { KIMI_PLACEHOLDERS } from "../prompt/prompt-file";
import { kimiOptions, kimiPromptValues } from "./kimi-view";
import type { Situation } from "./situation";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney
const fresh = () => createWorld(START);
const quiet: Situation = { heard: null, talkAllowed: true, lastRejection: null };
const values = (w: WorldState, situation: Partial<Situation> = {}) => kimiPromptValues(w, EMPTY_MEMORY, EMPTY_LONG_TERM, { ...quiet, ...situation });

describe("kimiPromptValues", () => {
  it("fills every placeholder in her prompt", () => {
    expect(Object.keys(values(fresh())).sort()).toEqual([...KIMI_PLACEHOLDERS].sort());
  });

  it("shows her points, his money and followers, and where he is", () => {
    const v = values(fresh());
    expect(v.points_left).toBe("50");
    expect(v.mando_money).toBe("30");
    expect(v.follower_count).toBe("100");
    expect(v.mando_location).toBe("bedroom");
    expect(v.mando_activity).toBe("not doing anything right now");
    expect(v.apartment_state).toContain("6 meals");
  });

  it("never tells her what his videos are about in his own words, or that one is like another", () => {
    const w = fresh();
    const list = { title: "Fridge", shots: [], caption: "" };
    const draft = { filmedAt: 1, mess: 0, fromKimisIdea: false, list, idea: "SECRET", tooMuchLike: { filmedAt: 2, title: "SECRET" } };
    const posted = { filmedAt: 3, postedAt: 3, upAt: START, views: null, likes: null, result: null, list, idea: "SECRET" };
    const told = JSON.stringify(values({ ...w, content: { ...w.content, drafts: [draft], posting: draft, posted: [posted] } }));
    expect(told).toContain("Fridge");
    expect(told).not.toContain("SECRET");
  });

  it("knows when the shop has no more shifts for him today", () => {
    const w = fresh();
    const done = { ...w, mando: { ...w.mando, shiftsToday: { date: sydneyDate(START), count: 2 } } };
    expect(DIALS.economy.maxShiftsPerDay).toBe(2);
    expect(values(done).perception).toContain("He's worked 2 shifts today; the pizza shop has no more for him until tomorrow.");
    expect(values(fresh()).perception).not.toContain("no more for him");
  });

  it("always knows the shop's limit and how many shifts he's had today", () => {
    expect(values(fresh()).perception).toContain("He's worked 0 shifts today; the pizza shop gives him at most 2 a day.");
    const w = fresh();
    const one = { ...w, mando: { ...w.mando, shiftsToday: { date: sydneyDate(START), count: 1 } } };
    expect(values(one).perception).toContain("He's worked 1 shift today; the pizza shop gives him at most 2 a day.");
  });

  it("at 0 points she can still talk to him and wait, but not do anything for him", () => {
    const broke = values({ ...fresh(), kimi: { points: 0, activity: null } }).available_actions_with_costs;
    expect(broke.split("\n")).toEqual([
      "- wait (free): say nothing and do nothing for now",
      "- talkToMando (free, 5 minutes)",
      "- encourageOrPraise (free, 5 minutes)",
    ]);
  });

  it("shows the scoreboard", () => {
    const w = { ...fresh(), record: { weeksSurvived: 3, evictions: 1 } };
    expect(values(w).perception).toContain("Weeks he's made rent: 3. Times evicted: 1.");
  });

  it("knows where hidden things are, because she hid them", () => {
    expect(values({ ...fresh(), items: { controller: "hidden", phone: "withMando" } }).perception).toContain("you hid it");
  });

  it("with him starting something big as he speaks, she's told he'll still hear one answer, and offered to talk", () => {
    const asleep = startAction(fresh(), { action: "sleep", minutes: 480 });
    if (!asleep.ok) throw new Error(asleep.reason);
    const note = "He'll still hear one answer before he gets going.";
    const now = values(asleep.world, { heard: "Night, Kimi.", justSpoke: true });
    expect(now.perception).toContain(`Mando just said to you: "Night, Kimi." ${note}`);
    expect(now.available_actions_with_costs).toContain("- talkToMando");
    // Said a while ago: he's asleep by now.
    const later = values(asleep.world, { heard: "Night, Kimi." });
    expect(later.perception).not.toContain(note);
    expect(later.available_actions_with_costs).not.toContain("- talkToMando");
    // Idle, he hears her anyway.
    expect(values(fresh(), { heard: "Hey.", justSpoke: true }).perception).not.toContain(note);
  });

  it("shows what Mando just said to her, and why her last choice didn't work", () => {
    const v = values(fresh(), { heard: "Yeah nah.", lastRejection: "Mando is asleep." });
    expect(v.perception).toContain('Mando just said to you: "Yeah nah."');
    expect(v.perception).toContain("Your last choice didn't work: Mando is asleep.");
  });

  it("lists actions with their costs, and explains the writing ones", () => {
    const list = values(fresh()).available_actions_with_costs;
    expect(list).toContain("- talkToMando (free, 5 minutes)");
    expect(list).toContain("- hideController (6 points, 5 minutes)");
    expect(list).toContain("- wait (free): say nothing and do nothing for now");
    expect(list).toContain("- makePlan (3 points, 30 minutes): your speech is written down as the plan");
  });
});

describe("kimiOptions", () => {
  it("only offers what she can do now", () => {
    const options = kimiOptions(fresh(), true);
    expect(options).toContain("talkToMando");
    expect(options).not.toContain("leaveNote"); // he's home
    expect(options).not.toContain("hidePhone"); // it's on him
    expect(options).toContain("wait");
  });

  it("drops talking once the conversation has gone on too long", () => {
    const options = kimiOptions(fresh(), false);
    for (const talking of ["talkToMando", "encourageOrPraise", "guiltTrip", "bringUpPastFailures"]) {
      expect(options).not.toContain(talking);
    }
    expect(options).toContain("wait");
  });

  it("drops what she can't afford", () => {
    expect(kimiOptions({ ...fresh(), kimi: { points: 1, activity: null } }, true)).not.toContain("makePlan");
  });

  it("shows him asleep, and offers a note only while he's out", () => {
    const asleep = startAction(fresh(), { action: "sleep", minutes: 480 });
    if (!asleep.ok) throw new Error(asleep.reason);
    expect(values(asleep.world).mando_activity).toMatch(/^asleep until \d\d:\d\d$/);
    const out = startAction(fresh(), { action: "workShift" });
    if (!out.ok) throw new Error(out.reason);
    expect(kimiOptions(out.world, true)).toContain("leaveNote");
  });
});

describe("what Kimi sees while he's out for fun", () => {
  it("is what she sees on a grocery run: that he's out, the action's name and until when; she can leave a note, not talk", () => {
    const prompts = [{ action: "groceryRun" }, { action: "shoppingSpree" }, { action: "beachTrip", minutes: 60 }, { action: "arcadeTrip", minutes: 60 }] as const;
    for (const request of prompts) {
      const out = startAction(fresh(), request);
      if (!out.ok) throw new Error(out.reason);
      const v = values(out.world);
      expect(v.mando_location).toBe("outside world");
      expect(v.mando_activity).toBe(`busy with ${request.action} until 09:00`);
      expect(kimiOptions(out.world, true)).toContain("leaveNote");
      expect(kimiOptions(out.world, true)).not.toContain("talkToMando");
    }
  });
});

describe("long-term memory in Kimi's prompt", () => {
  it("fills {{long_term_memories}} from her own long-term memory", () => {
    const longTerm = rememberReflection(EMPTY_LONG_TERM, { week: 1, at: 0, text: "He made rent. I pushed hard." });
    expect(kimiPromptValues(fresh(), EMPTY_MEMORY, longTerm, quiet).long_term_memories).toContain('Week 1: "He made rent. I pushed hard."');
  });
});

describe("her own fun, in her list", () => {
  it("is there while he's out, free, with how long it takes and that it's only for fun", () => {
    const out = startAction(fresh(), { action: "groceryRun" });
    if (!out.ok) throw new Error(out.reason);
    const list = values(out.world).available_actions_with_costs.split("\n");
    for (const action of ["playHisGame", "danceAround", "napOnHisBed"]) {
      expect(list).toContain(`- ${action} (free, 30 minutes): just for fun while he's out; it ends when he gets home`);
      expect(values(fresh()).available_actions_with_costs).not.toContain(action);
    }
    expect(list).toContain("- wait (free): say nothing and do nothing for now");
  });
});

describe("his videos that are up, as Kimi sees them", () => {
  const video = (n: number, more: Partial<PostedVideo> = {}): PostedVideo => ({
    filmedAt: n, postedAt: n, upAt: START, views: null, likes: null, result: null,
    list: { title: `Video ${n}`, caption: `caption ${n}`, shots: [shot(`line ${n}`, `SCREEN ${n}`), shot("", "")] },
    ...more,
  });
  const shot = (line: string, onScreen: string) => ({ pose: "vlog", angle: "wide", face: "smug", line, onScreen, move: "still", sound: "none", speed: "normal" }) as const;
  const seen = (live: boolean, ...posted: PostedVideo[]): string => {
    const w = createWorld(START, live);
    return values({ ...w, content: { ...w.content, posted } }).perception;
  };

  it("are the last three with how they did, and every word of the newest", () => {
    const text = seen(true, video(1, { result: "eh", views: 1_500 }), video(2, { result: "dead", views: 1 }), video(3, { result: "dead" }), video(4));
    expect(text).not.toContain("Video 1");
    expect(text).toContain('- "Video 2": 1 view: dead');
    expect(text).toContain('- "Video 3": dead');
    expect(text).toContain('- "Video 4": up since Wed 16 Dec 08:00. How it does is settled on Fri 18 Dec 08:00, and only then does it pay');
    expect(text).toContain('In "Video 4" he says: "line 4". On screen: "SCREEN 4". Caption: "caption 4".');
    expect(text).not.toContain("line 3");
  });

  it("in practice have their result at once", () => {
    expect(seen(false, video(1, { result: "decent" }))).toContain('- "Video 1": decent');
    expect(seen(false)).not.toContain("latest videos");
  });
});
