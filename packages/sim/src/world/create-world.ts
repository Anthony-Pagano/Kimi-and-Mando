// A brand-new game's world. Starting numbers come from DIALS.start
// (docs/design/premise-and-world.md, "Starting values").

import type { EpochMs, WorldState } from "@kimi-mando/shared";
import { sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { weeklyPoints } from "../kimi/kimi-catalogue";

export function createWorld(startTime: EpochMs): WorldState {
  const start = DIALS.start;
  return {
    time: startTime,
    coins: start.coins,
    fortune: DIALS.fortune.starting,
    mando: {
      // He usually starts the day in bed with his phone.
      location: "bedroom",
      activity: null,
      wokeAt: null,
      shiftsToday: { date: sydneyDate(startTime), count: 0 },
      belief: start.belief,
      needs: {
        hunger: start.hunger,
        cleanliness: start.cleanliness,
        energy: start.energy,
        boredom: start.boredom,
      },
    },
    kimi: { points: weeklyPoints(DIALS.fortune.starting), activity: null },
    help: { note: null, plan: null, contentIdea: null, cameraSetUp: false, workStuffLaidOut: false },
    apartment: {
      mess: start.apartmentMess,
      fridge: { meals: start.fridgeMeals, preppedMeals: 0 },
    },
    items: { controller: "livingArea", phone: "withMando" },
    content: {
      unpostedVideos: 0,
      followers: start.followers,
      followersAtLastCheck: start.followers,
      ideaVideos: 0,
    },
  };
}
