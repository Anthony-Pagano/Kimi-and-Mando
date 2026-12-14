// A brand-new game's world. Starting numbers come from DIALS.start
// (docs/design/premise-and-world.md, "Starting values").

import { NO_INTERESTS, type EpochMs, type KimiHelp, type WorldState } from "@kimi-mando/shared";
import { sydneyDate } from "../clock/sydney-time";
import { DIALS } from "../config/dials";
import { weeklyPoints } from "../kimi/kimi-catalogue";

/** No help from Kimi in place: how a new game, and a new apartment after an eviction, start. */
export const NO_HELP: KimiHelp = { note: null, plan: null, contentIdea: null, cameraSetUp: false, workStuffLaidOut: false };

/** `live`: his videos go to the real Instagram, for as long as this game lasts. */
export function createWorld(startTime: EpochMs, live = false): WorldState {
  const start = DIALS.start;
  const followers = live ? 0 : start.followers; // a live game asks Instagram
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
      movingOutPending: false,
      belief: start.belief,
      needs: {
        hunger: start.hunger,
        cleanliness: start.cleanliness,
        energy: start.energy,
        boredom: start.boredom,
      },
    },
    kimi: { points: weeklyPoints(DIALS.fortune.starting), activity: null },
    help: NO_HELP,
    apartment: {
      mess: start.apartmentMess,
      fridge: { meals: start.fridgeMeals, preppedMeals: 0 },
    },
    items: { controller: "livingArea", phone: "withMando" },
    content: {
      footage: null,
      drafts: [],
      posting: null,
      editing: null,
      // Not working until the server has reached Instagram.
      live: live ? { goingUp: [], working: false, sent: { date: sydneyDate(startTime), count: 0 } } : null,
      posted: [],
      earnedThisWeek: 0,
      deadInARow: 0,
      followers,
      followersAtLastCheck: followers,
    },
    interests: NO_INTERESTS,
    record: { weeksSurvived: 0, evictions: 0 },
    // The first, partial week is a typical one; its days are rolled from the first midnight.
    luck: { week: "typical", positiveThisWeek: 0, scheduled: [] },
  };
}
