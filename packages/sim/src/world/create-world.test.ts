import { describe, expect, it } from "vitest";
import { DIALS } from "../config/dials";
import { createWorld } from "./create-world";

const START = Date.parse("2026-12-15T21:00:00Z"); // Wed 08:00 Sydney

describe("createWorld", () => {
  it("starts from the dials", () => {
    const w = createWorld(START);
    expect(w.time).toBe(START);
    expect(w.coins).toBe(DIALS.start.coins);
    expect(w.fortune).toBe(DIALS.fortune.starting);
    expect(w.mando).toEqual({
      location: "bedroom",
      activity: null,
      wokeAt: null,
      shiftsToday: { date: "2026-12-16", count: 0 },
      movingOutPending: false,
      belief: DIALS.start.belief,
      needs: {
        hunger: DIALS.start.hunger,
        cleanliness: DIALS.start.cleanliness,
        energy: DIALS.start.energy,
        boredom: DIALS.start.boredom,
      },
    });
    expect(w.apartment).toEqual({
      mess: DIALS.start.apartmentMess,
      fridge: { meals: DIALS.start.fridgeMeals, preppedMeals: 0 },
    });
    expect(w.items).toEqual({ controller: "livingArea", phone: "withMando" });
    expect(w.record).toEqual({ weeksSurvived: 0, evictions: 0 });
    expect(w.content).toEqual({
      footage: null,
      drafts: [],
      posting: null,
      editing: null,
      live: null,
      posted: [],
      earnedThisWeek: 0,
      deadInARow: 0,
      followers: DIALS.start.followers,
      followersAtLastCheck: DIALS.start.followers,
    });
  });

  it("gives Kimi her first week's points, nothing to do yet, and no help in place", () => {
    const w = createWorld(START);
    expect(w.kimi).toEqual({ points: 50, activity: null });
    expect(w.help).toEqual({ note: null, plan: null, contentIdea: null, cameraSetUp: false, workStuffLaidOut: false });
  });
});
