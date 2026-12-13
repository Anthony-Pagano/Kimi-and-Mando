import type { ContentOutcome, WorldEvent } from "@kimi-mando/shared";
import { createWorld, DIALS } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import {
  bigMomentForKimi,
  bigMomentForMando,
  EMPTY_LONG_TERM,
  fightMomentForKimi,
  fightMomentForMando,
  longTermText,
  rememberBig,
  rememberEventForKimi,
  rememberEventForMando,
  rememberReflection,
  type LongTermMemory,
} from "./long-term";

const AT = Date.parse("2026-12-15T21:00:00Z"); // Wed 16 Dec 08:00 Sydney
const world = createWorld(AT);
const finished = (action: string): WorldEvent => ({ type: "actionFinished", at: AT, action } as WorldEvent);
const filmed = (filmedAt: number, title: string): WorldEvent => ({ type: "videoFilmed", at: filmedAt, video: { filmedAt, title } });
const posted = (outcome: ContentOutcome, at = AT, video = { filmedAt: AT, title: "Fridge" }): WorldEvent => ({ type: "contentPosted", at, video, outcome, coins: 1, followers: 9 });

describe("big moments", () => {
  it("Mando keeps his big actions, his posts, rent day and catching Kimi; not sleep or small things", () => {
    expect(bigMomentForMando(finished("workShift"), world)).toBe("finished workShift");
    expect(bigMomentForMando(finished("sleep"), world)).toBeNull();
    expect(bigMomentForMando(finished("scrollPhone"), world)).toBeNull();
    expect(bigMomentForMando(posted("viral"), world)).toContain("viral");
    expect(bigMomentForMando({ type: "rentPaid", at: AT, rent: 100, coinsLeft: 5 }, world)).toContain("rent came out");
    expect(bigMomentForMando({ type: "evicted", at: AT, coinsTaken: 40, followersLost: 10 }, world)).toContain("evicted");
    expect(bigMomentForMando({ type: "itemFound", at: AT, item: "controller", searching: true, caughtKimi: true }, world)).toContain("Kimi hid it");
    expect(bigMomentForMando({ type: "itemFound", at: AT, item: "controller", searching: true, caughtKimi: false }, world)).toBeNull();
  });

  it("Kimi keeps his big actions, his posts and rent day, but is never told he caught her", () => {
    expect(bigMomentForKimi(finished("workShift"))).toBe("Mando finished workShift");
    expect(bigMomentForKimi(finished("filmContent"))).toBeNull(); // the video that comes of it is kept instead
    expect(bigMomentForKimi(filmed(AT, "Fridge"))).toBe("Mando filmed a video"); // its title is his until it's up
    expect(bigMomentForKimi(finished("sleep"))).toBeNull();
    expect(bigMomentForKimi({ type: "rentPaid", at: AT, rent: 100, coinsLeft: 5 })).toContain("rent came out");
    expect(bigMomentForKimi({ type: "evicted", at: AT, coinsTaken: 40, followersLost: 10 })).toContain("evicted");
    expect(bigMomentForKimi({ type: "itemFound", at: AT, item: "phone", searching: false, caughtKimi: true })).toBeNull();
  });

  it("both keep his outings, like any big action", () => {
    for (const action of ["beachTrip", "shoppingSpree", "arcadeTrip"]) {
      expect(bigMomentForMando(finished(action), world)).toBe(`finished ${action}`);
      expect(bigMomentForKimi(finished(action))).toBe(`Mando finished ${action}`);
    }
  });

  it("a guilt trip or past failures he heard are kept, quoted, by both; other talk isn't", () => {
    expect(fightMomentForMando("guiltTrip", "Rent, Mando.")).toBe('Kimi guilt-tripped you: "Rent, Mando."');
    expect(fightMomentForMando("bringUpPastFailures", "Like last week.")).toBe('Kimi brought up your past failures: "Like last week."');
    expect(fightMomentForMando("talkToMando", "Hi.")).toBeNull();
    expect(fightMomentForKimi("guiltTrip", "Rent, Mando.")).toBe('you guilt-tripped Mando: "Rent, Mando."');
    expect(fightMomentForKimi("bringUpPastFailures", "Like last week.")).toBe('you brought up Mando\'s past failures: "Like last week."');
    expect(fightMomentForKimi("encourageOrPraise", "Nice.")).toBeNull();
  });
});

describe("a posted video", () => {
  const texts = (memory: LongTermMemory) => memory.events.map((e) => e.text);
  const his = (events: readonly WorldEvent[]) => events.reduce((m, e) => rememberEventForMando(m, e, world), EMPTY_LONG_TERM);
  const hers = (events: readonly WorldEvent[]) => events.reduce(rememberEventForKimi, EMPTY_LONG_TERM);

  it("its post takes the place of the filming, for both of them", () => {
    const events = [filmed(AT, "Fridge"), finished("workShift"), posted("dead", AT + 1)];
    expect(texts(his(events))).toEqual(["finished workShift", 'filmed and posted "Fridge": dead, +1 coins, +9 followers']);
    expect(texts(hers(events))).toEqual(["Mando finished workShift", 'Mando filmed and posted "Fridge": dead, +1 coins, +9 followers']);
  });

  it("a video still waiting to be posted is still remembered as filmed", () => {
    const events = [filmed(AT, "Fridge"), filmed(AT + 1, "Couch"), posted("decent")];
    expect(texts(his(events))).toEqual(['filmed a video: "Couch"', 'filmed and posted "Fridge": decent, +1 coins, +9 followers']);
  });

  it("edits and bins are routine too, so they can't push out a fight", () => {
    const video = { filmedAt: AT, title: "Fridge" };
    for (const event of [{ type: "videoEdited", at: AT, video, was: "Couch" }, { type: "videoBinned", at: AT, video }] as const) {
      expect(his([filmed(AT, "Couch"), event]).events).toMatchObject([{ routine: true, video: AT }]);
    }
  });

  const result = (outcome: ContentOutcome, views: number | null = 312): WorldEvent => ({ type: "videoResult", at: AT + 2, video: { filmedAt: AT, title: "Fridge" }, outcome, coins: 0, views, likes: 4 });

  it("only big and viral ones are key moments; the rest are routine, like the filming was", () => {
    for (const [outcome, routine] of [["dead", true], ["eh", true], ["decent", true], ["big", undefined], ["viral", undefined]] as const) {
      expect([outcome, his([posted(outcome)]).events[0]?.routine, his([result(outcome)]).events[0]?.routine]).toEqual([outcome, routine, routine]);
    }
  });

  it("in a live game, the result takes the place of its going up, for both of them", () => {
    const up: WorldEvent = { type: "videoUp", at: AT + 1, video: { filmedAt: AT, title: "Fridge" } };
    expect(texts(his([filmed(AT, "Fridge"), up, result("dead")]))).toEqual(['filmed and posted "Fridge": 312 views after 2 days, dead, +0 coins']);
    expect(texts(hers([filmed(AT, "Fridge"), up, result("dead")]))).toEqual(['Mando filmed and posted "Fridge": 312 views after 2 days, dead, +0 coins']);
  });

  it("five dead in a row is a key moment, on top of the videos themselves", () => {
    const died: WorldEvent = { type: "videosAllDied", at: AT + 2, count: 5 };
    expect(his([result("dead"), died]).events).toMatchObject([{ routine: true }, { text: "your last 5 videos all died" }]);
    expect(hers([result("dead"), died]).events).toMatchObject([{ routine: true }, { text: "Mando's last 5 videos all died" }]);
    expect(his([died]).events[0]?.routine).toBeUndefined();
  });
});

describe("longTermText: key moments and routine ones", () => {
  it("a month of shifts never pushes out a lie or a fight; only the latest few routine ones show", () => {
    let memory = rememberBig(EMPTY_LONG_TERM, { at: AT, text: "THE LIE" });
    for (let i = 1; i <= 30; i++) memory = rememberBig(memory, { at: AT + i * 3_600_000, text: `shift ${i}`, routine: true });
    const text = longTermText(memory);
    expect(text).toContain("THE LIE");
    const shown = text.split("\n").filter((line) => line.includes(": shift "));
    expect(shown).toHaveLength(DIALS.memory.routineShown);
    expect(shown.at(-1)).toMatch(/shift 30$/);
    expect(text.indexOf("THE LIE")).toBeLessThan(text.indexOf("shift 30")); // oldest first
  });

  it("a reflection written over several lines shows on one line", () => {
    const memory = rememberReflection(EMPTY_LONG_TERM, { week: 2, at: AT, text: "Bad week.\n\nReally   bad." });
    expect(longTermText(memory)).toContain('- Week 2: "Bad week. Really bad."');
  });
});

describe("longTermText", () => {
  it("says nothing yet when empty", () => {
    expect(longTermText(EMPTY_LONG_TERM)).toBe("- nothing yet");
  });

  it("shows reflections, then dated big moments, oldest first", () => {
    let memory = rememberBig(EMPTY_LONG_TERM, { at: AT, text: "finished workShift" });
    memory = rememberReflection(memory, { week: 1, at: AT + 1, text: "A rough week." });
    expect(longTermText(memory)).toBe('Looking back on each week:\n- Week 1: "A rough week."\nBig moments:\n- Wed 16 Dec 08:00: finished workShift');
  });

  it("shows only the latest few, but keeps everything", () => {
    let memory = EMPTY_LONG_TERM;
    const events = DIALS.memory.longTermShown + 5;
    const weeks = DIALS.memory.reflectionsShown + 3;
    for (let i = 0; i < events; i++) memory = rememberBig(memory, { at: AT + i * 60_000, text: `moment ${i}` });
    for (let w = 1; w <= weeks; w++) memory = rememberReflection(memory, { week: w, at: AT, text: `week ${w}` });
    expect(memory.events).toHaveLength(events);
    expect(memory.reflections).toHaveLength(weeks);
    const text = longTermText(memory);
    expect(text).not.toContain("moment 4:");
    expect(text).not.toMatch(/moment 4$/m);
    expect(text).toMatch(/moment 5$/m);
    expect(text).toMatch(new RegExp(`moment ${events - 1}$`, "m"));
    expect(text).not.toContain(`Week 3:`);
    expect(text).toContain(`Week 4:`);
    expect(text).toContain(`Week ${weeks}:`);
  });
});
