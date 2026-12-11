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

  it("heartbeat: every 15 minutes while he can hear her, her slower check while he can't", () => {
    expect(kimiTrigger(world(), world({ minutesLater: 15 }), [], mind(START), false)).toBe("heartbeat");
    expect(kimiTrigger(world(), world({ minutesLater: 10 }), [], mind(START), false)).toBeNull();
    const asleep = (m: number) => world({ activity: "sleep", minutesLater: m });
    expect(kimiTrigger(asleep(0), asleep(30), [], mind(START, 45), false)).toBeNull();
    expect(kimiTrigger(asleep(0), asleep(45), [], mind(START, 45), false)).toBe("checking in while Mando can't hear you");
  });
});
