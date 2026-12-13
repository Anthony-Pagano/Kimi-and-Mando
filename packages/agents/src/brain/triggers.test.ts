import type { Activity, MandoActionName, Needs, WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { kimiTrigger, thinkingTrigger } from "./triggers";
import { NEW_KIMI_MIND } from "./kimi-turn";
import { startAction, startKimiAction } from "@kimi-mando/sim";

const START = Date.parse("2026-12-15T21:00:00Z");
const MINUTE = 60_000;

function world(change: { activity?: MandoActionName; needs?: Partial<Needs>; minutesLater?: number } = {}): WorldState {
  const w = createWorld(START);
  const time = START + (change.minutesLater ?? 0) * MINUTE;
  const activity: Activity | null =
    change.activity === undefined ? null : { action: change.activity, startedAt: START, endsAt: START + 600 * MINUTE };
  return { ...w, time, mando: { ...w.mando, activity, needs: { ...w.mando.needs, ...change.needs } } };
}

describe("thinkingTrigger", () => {
  it("never while asleep or during a shift, even with a heartbeat due", () => {
    expect(thinkingTrigger(world({ activity: "sleep" }), world({ activity: "sleep", minutesLater: 60 }), [], START)).toBeNull();
    expect(thinkingTrigger(world({ activity: "workShift" }), world({ activity: "workShift", minutesLater: 60 }), [], START)).toBeNull();
  });

  it("right after an action finishes", () => {
    const after = world({ minutesLater: 15 });
    const events = [{ type: "actionFinished" as const, at: after.time, action: "shower" as const }];
    expect(thinkingTrigger(world({ activity: "shower" }), after, events, after.time - MINUTE)).toBe("finished shower");
  });

  it("when a feeling changes", () => {
    const before = world({ needs: { hunger: 41 } });
    const after = world({ needs: { hunger: 39 }, minutesLater: 5 });
    expect(thinkingTrigger(before, after, [], after.time - MINUTE)).toBe("now feels hungry");
  });

  it("on the heartbeat: after 15 idle minutes, not after 10", () => {
    const after = world({ minutesLater: 30 });
    expect(thinkingTrigger(after, after, [], after.time - 15 * MINUTE)).toBe("heartbeat");
    expect(thinkingTrigger(after, after, [], after.time - 10 * MINUTE)).toBeNull();
    expect(thinkingTrigger(after, after, [], null)).toBe("heartbeat");
  });
});

describe("triggers: the weekly cycle", () => {
  const couch = [{ type: "luckEvent" as const, at: START, name: "findsMoneyInCouch" as const, coins: 7 }];
  const rent = [{ type: "rentPaid" as const, at: START, rent: 100, coinsLeft: 30 }];

  it("something happening to him makes both of them think, if they're free", () => {
    expect(thinkingTrigger(world(), world(), couch, START)).toBe("something happened");
    expect(kimiTrigger(world(), world(), couch, { ...NEW_KIMI_MIND, lastThoughtAt: START }, false)).toBe("something happened to Mando");
  });

  it("a video's result makes both of them think, if they're free; a video going up doesn't", () => {
    const video = { filmedAt: 1, title: "Fridge" };
    const result = [{ type: "videoResult" as const, at: START, video, outcome: "dead" as const, coins: 0, views: 12, likes: 0 }];
    const mind = { ...NEW_KIMI_MIND, lastThoughtAt: START };
    expect(thinkingTrigger(world(), world(), result, START)).toBe("a video's result came in");
    expect(kimiTrigger(world(), world(), result, mind, false)).toBe("the result of Mando's video came in");
    expect(thinkingTrigger(world({ activity: "sleep" }), world({ activity: "sleep" }), result, START)).toBeNull();
    const up = [{ type: "videoUp" as const, at: START, video }];
    expect(thinkingTrigger(world(), world(), up, START)).toBeNull();
    expect(kimiTrigger(world(), world(), up, mind, false)).toBeNull();
  });

  it("rent day makes both of them think, if they're free", () => {
    expect(thinkingTrigger(world(), world(), rent, START)).toBe("rent day");
    expect(kimiTrigger(world(), world(), rent, { ...NEW_KIMI_MIND, lastThoughtAt: START }, false)).toBe("rent day");
  });
});

describe("thinkingTrigger: hearing Kimi", () => {
  it("he thinks when Kimi speaks to him while he's idle", () => {
    expect(thinkingTrigger(world(), world({ minutesLater: 5 }), [], START, true)).toBe("Kimi spoke to you");
    expect(thinkingTrigger(world({ activity: "shower" }), world({ activity: "shower", minutesLater: 5 }), [], START, true)).toBeNull();
  });
});

describe("kimiTrigger", () => {
  const mind = (lastThoughtAt: number | null, nextAloneCheckMinutes = 45) => ({ ...NEW_KIMI_MIND, lastThoughtAt, nextAloneCheckMinutes });
  const later = (w: WorldState, minutes: number): WorldState => ({ ...w, time: w.time + minutes * MINUTE });

  it("when Mando speaks to her", () => {
    expect(kimiTrigger(world(), world({ minutesLater: 5 }), [], mind(START), true)).toBe("Mando spoke to you");
  });

  it("never while she's busy", () => {
    const busy = startKimiAction(createWorld(START), { action: "tidyApartment", words: "" });
    if (!busy.ok) throw new Error(busy.reason);
    expect(kimiTrigger(busy.world, later(busy.world, 30), [], mind(null), true)).toBeNull();
  });

  it("when her own action finishes, and when his big action finishes", () => {
    const w = world({ minutesLater: 15 });
    expect(kimiTrigger(world(), w, [{ type: "kimiActionFinished", at: w.time, action: "setUpCamera", words: "" }], mind(w.time), false)).toBe("you finished setUpCamera");
    expect(kimiTrigger(world(), w, [{ type: "actionFinished", at: w.time, action: "gamingMarathon" }], mind(w.time), false)).toBe("Mando finished gamingMarathon");
    // A small action finishing isn't worth a call.
    expect(kimiTrigger(world(), w, [{ type: "actionFinished", at: w.time, action: "shower" }], mind(w.time), false)).toBeNull();
  });

  it("when he gets home", () => {
    const out = startAction(createWorld(START), { action: "workShift" });
    if (!out.ok) throw new Error(out.reason);
    expect(kimiTrigger(out.world, later(createWorld(START), 240), [], mind(START + 240 * MINUTE), false)).toBe("Mando got home");
  });

  it("heartbeat: every 15 minutes while he can hear her, her slower check while he's out or busy", () => {
    expect(kimiTrigger(world(), world({ minutesLater: 15 }), [], mind(START), false)).toBe("heartbeat");
    expect(kimiTrigger(world(), world({ minutesLater: 10 }), [], mind(START), false)).toBeNull();
    const gaming = (m: number) => world({ activity: "gamingMarathon", minutesLater: m });
    expect(kimiTrigger(gaming(0), gaming(30), [], mind(START, 45), false)).toBeNull();
    expect(kimiTrigger(gaming(0), gaming(45), [], mind(START, 45), false)).toBe("checking in while Mando can't hear you");
  });

  it("while he's asleep she checks in far less: her drawn 2 to 3 hours", () => {
    const asleep = (m: number) => world({ activity: "sleep", minutesLater: m });
    const sleepyMind = { ...mind(START, 45), nextAsleepCheckMinutes: 150 };
    expect(kimiTrigger(asleep(0), asleep(60), [], sleepyMind, false)).toBeNull();
    expect(kimiTrigger(asleep(0), asleep(150), [], sleepyMind, false)).toBe("checking in while Mando is asleep");
  });

  it("finishing her own talk doesn't call her again while he's mid-action and can't answer yet", () => {
    const tv = (m: number) => world({ activity: "watchTv", minutesLater: m });
    const talked = [{ type: "kimiActionFinished" as const, at: tv(5).time, action: "talkToMando" as const, words: "Hey." }];
    expect(kimiTrigger(tv(0), tv(5), talked, mind(START), false)).toBeNull();
    // Other finished actions still count, and so does his reply.
    const tidied = [{ type: "kimiActionFinished" as const, at: tv(5).time, action: "tidyApartment" as const, words: "" }];
    expect(kimiTrigger(tv(0), tv(5), tidied, mind(START), false)).toBe("you finished tidyApartment");
    expect(kimiTrigger(tv(0), tv(5), talked, mind(START), true)).toBe("Mando spoke to you");
  });
});

describe("kimiTrigger: her own fun", () => {
  const danced = (at: number) => [{ type: "kimiActionFinished" as const, at, action: "danceAround" as const, words: "" }];
  const mind = { ...NEW_KIMI_MIND, lastThoughtAt: START, nextAloneCheckMinutes: 45 };

  it("doesn't call her as it ends while he's out: her next check comes when it would have", () => {
    const out = startAction(createWorld(START), { action: "workShift" });
    if (!out.ok) throw new Error(out.reason);
    const at = (minutes: number): WorldState => ({ ...out.world, time: START + minutes * MINUTE });
    expect(kimiTrigger(at(25), at(30), danced(at(30).time), mind, false)).toBeNull();
    expect(kimiTrigger(at(40), at(45), [], mind, false)).toBe("checking in while Mando can't hear you");
  });

  it("calls her because he's home, if that's what ended it", () => {
    const out = startAction(createWorld(START), { action: "workShift" });
    if (!out.ok) throw new Error(out.reason);
    const home = { ...createWorld(START), time: START + 10 * MINUTE };
    const events = [{ type: "actionFinished" as const, at: home.time, action: "workShift" as const }, ...danced(home.time)];
    expect(kimiTrigger(out.world, home, events, mind, false)).toBe("Mando finished workShift");
    expect(kimiTrigger(out.world, home, danced(home.time), mind, false)).toBe("Mando got home");
  });
});
