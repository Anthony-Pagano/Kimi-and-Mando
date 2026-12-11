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
    expect(w.content).toEqual({
      unpostedVideos: 0,
      followers: DIALS.start.followers,
      followersAtLastCheck: DIALS.start.followers,
    });
  });
});
