import { MANDO_ACTIONS, type MandoActionName, type MandoState, type Room } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS, type SpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { spotFor } from "./spots";

const { spots, roomSpots } = VISUALS.characters;
const ROOMS: readonly Room[] = ["livingArea", "bedroom", "bathroom", "kitchen"];

/** Where each action can happen, from the tables in docs/design/needs-and-actions.md. */
const WHERE: Record<MandoActionName, readonly Room[] | "away"> = {
  workShift: "away",
  groceryRun: "away",
  lateNightGrind: ["bedroom"],
  filmContent: ["bedroom", "livingArea"],
  gamingMarathon: ["livingArea"],
  sleep: ["bedroom"],
  deepClean: ROOMS,
  eatFromFridge: ["kitchen"],
  cookMeal: ["kitchen"],
  orderTakeout: ROOMS,
  shower: ["bathroom"],
  scrollPhone: ROOMS,
  watchTv: ["livingArea"],
  nap: ["bedroom", "livingArea"],
  postContent: ROOMS,
  checkFollowerStats: ROOMS,
  doDishes: ["kitchen"],
  talkToKimi: ROOMS,
  searchForItem: ROOMS,
  eatInstantNoodles: ["kitchen"],
  movingOut: ["livingArea"],
};

/** Mando in a room doing an action: the mock's starting Mando, so new shared fields don't break this. */
const START = mockStartState(Date.parse(VISUALS.mock.firstMidnight)).mando;
function mando(location: MandoState["location"], action: MandoActionName | null): MandoState {
  return { ...START, location, activity: action === null ? null : { action, startedAt: 0, endsAt: 1 } };
}

describe("spotFor", () => {
  it("covers every action in the design", () => {
    expect(Object.keys(WHERE).sort()).toEqual([...MANDO_ACTIONS].sort());
  });

  it("sends him away for away actions", () => {
    for (const action of MANDO_ACTIONS) {
      if (WHERE[action] === "away") expect(spotFor(mando("away", action), null, VISUALS)).toBe("away");
    }
  });

  it("puts every action, in every room the design allows, at a spot in that room", () => {
    for (const action of MANDO_ACTIONS) {
      const rooms = WHERE[action];
      if (rooms === "away") continue;
      for (const room of rooms) {
        const spot = spotFor(mando(room, action), null, VISUALS);
        expect(spot, `${action} in ${room}`).not.toBe("away");
        expect(spots[spot as SpotName].room, `${action} in ${room}`).toBe(room);
      }
    }
  });

  it("uses the furniture for each action: bed to sleep, couch for TV, stove to cook", () => {
    expect(spotFor(mando("bedroom", "sleep"), null, VISUALS)).toBe("bed");
    expect(spotFor(mando("livingArea", "watchTv"), null, VISUALS)).toBe("couch");
    expect(spotFor(mando("livingArea", "gamingMarathon"), null, VISUALS)).toBe("couch");
    expect(spotFor(mando("kitchen", "cookMeal"), null, VISUALS)).toBe("stove");
    expect(spotFor(mando("kitchen", "doDishes"), null, VISUALS)).toBe("sink");
    expect(spotFor(mando("bathroom", "shower"), null, VISUALS)).toBe("shower");
    expect(spotFor(mando("bedroom", "filmContent"), null, VISUALS)).toBe("deskStool");
  });

  it("uses the room's phone spot for phone actions, and its idle spot when idle", () => {
    for (const room of ROOMS) {
      expect(spotFor(mando(room, "scrollPhone"), null, VISUALS)).toBe(roomSpots[room].phone);
      expect(spotFor(mando(room, null), null, VISUALS)).toBe(roomSpots[room].idle);
    }
  });

  it("keeps him where he is to talk, if that's in the same room", () => {
    expect(spotFor(mando("livingArea", "talkToKimi"), "couch", VISUALS)).toBe("couch");
    expect(spotFor(mando("kitchen", "talkToKimi"), "couch", VISUALS)).toBe("kitchenIdle");
    expect(spotFor(mando("kitchen", "talkToKimi"), null, VISUALS)).toBe("kitchenIdle");
    expect(spotFor(mando("kitchen", "talkToKimi"), "away", VISUALS)).toBe("kitchenIdle");
  });

  it("falls back to the room's idle spot for an action in an unexpected room", () => {
    expect(spotFor(mando("bathroom", "cookMeal"), null, VISUALS)).toBe("bathroomIdle");
  });
});

describe("the spots in the config", () => {
  it("sit inside their rooms, with where he steps in from", () => {
    for (const [name, spot] of Object.entries(spots)) {
      const { x, z } = VISUALS.apartment.rooms[spot.room];
      for (const [px, pz] of [spot.at, spot.from ?? spot.at]) {
        expect(px, name).toBeGreaterThan(x[0]);
        expect(px, name).toBeLessThan(x[1]);
        expect(pz, name).toBeGreaterThan(z[0]);
        expect(pz, name).toBeLessThan(z[1]);
      }
    }
  });

  it("give a seat height for sitting and lying", () => {
    for (const [name, spot] of Object.entries(spots)) {
      if (spot.pose !== "stand") expect(spot.seat, name).toBeGreaterThan(0);
    }
  });

  it("send Kimi's actions to spots that exist", () => {
    for (const target of Object.values(VISUALS.characters.kimiActionSpots)) {
      if (target === "mando" || target === "wander") continue;
      expect(VISUALS.characters.kimiSpots[target], target).toBeDefined();
    }
  });
});
