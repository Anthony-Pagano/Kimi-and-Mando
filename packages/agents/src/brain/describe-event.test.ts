import type { WorldEvent, WorldState } from "@kimi-mando/shared";
import { createWorld, startAction } from "@kimi-mando/sim";
import { describe, expect, it } from "vitest";
import { eventForKimi, eventForLog, eventForMando } from "./describe-event";

const START = Date.parse("2026-12-15T21:00:00Z");
const home = () => createWorld(START);
const kimiDid = (action: string): WorldEvent => ({ type: "kimiActionFinished", at: START, action, words: "" }) as WorldEvent;

function away(): WorldState {
  const out = startAction(createWorld(START), { action: "workShift" });
  if (!out.ok) throw new Error(out.reason);
  return out.world;
}

describe("eventForMando", () => {
  it("never tells him she hid something", () => {
    expect(eventForMando(kimiDid("hideController"), home())).toBeNull();
    expect(eventForMando(kimiDid("hidePhone"), home())).toBeNull();
  });

  it("sees what she does at home only while he's there and awake", () => {
    expect(eventForMando(kimiDid("tidyApartment"), home())).toBe("Kimi tidied the apartment");
    expect(eventForMando(kimiDid("tidyApartment"), away())).toBeNull();
  });

  it("doesn't learn about her weekly points", () => {
    expect(eventForMando({ type: "newWeek", at: START, points: 50 }, home())).toBeNull();
  });

  it("finding an item, and sometimes working out she hid it", () => {
    const found: WorldEvent = { type: "itemFound", at: START, item: "controller", searching: true, caughtKimi: false };
    expect(eventForMando(found, home())).toBe("found the controller");
    expect(eventForMando({ ...found, caughtKimi: true }, home())).toBe("found the controller, and worked out Kimi hid it");
  });
});

describe("eventForKimi", () => {
  it("sees what Mando does, but not whether he worked out she hid it", () => {
    expect(eventForKimi({ type: "actionStarted", at: START, action: "workShift", minutes: 240 })).toBe("Mando started workShift (240 min)");
    const found: WorldEvent = { type: "itemFound", at: START, item: "phone", searching: false, caughtKimi: true };
    expect(eventForKimi(found)).toBe("Mando found the phone");
  });

  it("remembers her new week", () => {
    expect(eventForKimi({ type: "newWeek", at: START, points: 50 })).toBe("a new week began: you have 50 points");
  });
});

describe("eventForLog", () => {
  it("says everything, for the person watching", () => {
    expect(eventForLog(kimiDid("hidePhone"))).toBe("Kimi finished hidePhone");
    const found: WorldEvent = { type: "itemFound", at: START, item: "phone", searching: true, caughtKimi: true };
    expect(eventForLog(found)).toBe("Mando found the phone (searching), and worked out Kimi hid it");
  });
});
