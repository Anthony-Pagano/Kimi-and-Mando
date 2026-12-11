import type { Activity, MandoActionName, Needs, WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { thinkingTrigger } from "./triggers";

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
