// Rent day, at 12am Monday Sydney time (economy-and-luck.md, "When rent is
// paid" and "When rent is missed"). In this order:
//   1. the rent is taken, or he's evicted;
//   2. fortune moves with the week's result;
//   3. Kimi's points reset from the new fortune (so her budget follows the result),
//      and his videos can pay again, up to the week's most.
// After an eviction the forced moving-out action starts as soon as he's free
// (startMovingOut, called by the tick).

import type { WorldEvent, WorldState } from "@kimi-mando/shared";
import { ACTION_PLACES } from "../actions/catalogue";
import type { StepResult } from "../actions/finish-action";
import { DIALS } from "../config/dials";
import { weeklyPoints } from "../kimi/kimi-catalogue";
import { clamp } from "../util/clamp";
import { NO_HELP } from "./create-world";

const MS_PER_MINUTE = 60 * 1000;

export function rentDay(world: WorldState): StepResult {
  const rent = DIALS.economy.rentPerWeek;
  const survived = world.coins >= rent;
  const settled = survived ? payRent(world, rent) : evict(world);

  const { newWeekWeight, weekResult, min, max } = DIALS.fortune;
  const result = survived ? weekResult.survived : weekResult.evicted;
  const fortune = clamp((1 - newWeekWeight) * world.fortune + newWeekWeight * result, min, max);
  const points = weeklyPoints(fortune);

  return {
    world: { ...settled.world, fortune, kimi: { ...settled.world.kimi, points }, content: { ...settled.world.content, earnedThisWeek: 0 } },
    events: [settled.event, { type: "newWeek", at: world.time, points }],
  };
}

function withBelief(world: WorldState, change: number): WorldState["mando"] {
  const { min, max } = DIALS.belief;
  return { ...world.mando, belief: clamp(world.mando.belief + change, min, max) };
}

function payRent(world: WorldState, rent: number): { world: WorldState; event: WorldEvent } {
  const coinsLeft = world.coins - rent;
  return {
    world: {
      ...world,
      coins: coinsLeft,
      mando: withBelief(world, DIALS.belief.change.rentPaid),
      record: { ...world.record, weeksSurvived: world.record.weeksSurvived + 1 },
    },
    event: { type: "rentPaid", at: world.time, rent, coinsLeft },
  };
}

/**
 * The harsh eviction: every coin taken as back rent, the fridge emptied, a share
 * of followers lost (not in a live game: those are real people), and a new apartment (mess back to the start, hidden things
 * turn up in the boxes, Kimi's help left behind). Unposted videos are on his
 * phone, so they stay. Wants would be left behind too, once they exist.
 */
function evict(world: WorldState): { world: WorldState; event: WorldEvent } {
  const followersLost = world.content.live !== null ? 0 : Math.floor(world.content.followers * DIALS.eviction.followersLost);
  return {
    world: {
      ...world,
      coins: 0,
      mando: { ...withBelief(world, DIALS.belief.change.eviction), movingOutPending: true },
      apartment: { mess: DIALS.start.apartmentMess, fridge: { meals: 0, preppedMeals: 0 } },
      items: { controller: "livingArea", phone: "withMando" },
      help: NO_HELP,
      content: { ...world.content, followers: world.content.followers - followersLost },
      record: { ...world.record, evictions: world.record.evictions + 1 },
    },
    event: { type: "evicted", at: world.time, coinsTaken: world.coins, followersLost },
  };
}

/** The forced moving-out action, started without asking (he's free, and it's pending). */
export function startMovingOut(world: WorldState): StepResult {
  const { minutes } = DIALS.mandoActions.movingOut;
  const place = ACTION_PLACES.movingOut;
  const location = place === "anywhere" ? world.mando.location : (place[0] ?? world.mando.location);
  return {
    world: {
      ...world,
      mando: {
        ...world.mando,
        movingOutPending: false,
        location,
        activity: { action: "movingOut", startedAt: world.time, endsAt: world.time + minutes * MS_PER_MINUTE },
      },
    },
    events: [{ type: "actionStarted", at: world.time, action: "movingOut", minutes }],
  };
}
