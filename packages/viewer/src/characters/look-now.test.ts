import { MANDO_ACTIONS, type MandoActionName, type MandoState, type Room, type WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS, type SpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { fractionDone, mandoNow, type Target } from "./look-now";

const { spots, roomSpots } = VISUALS.characters;
const ROOMS: readonly Room[] = ["livingArea", "bedroom", "bathroom", "kitchen"];

/** Where each action can happen, from the tables in docs/design/needs-and-actions.md. */
const WHERE: Record<MandoActionName, readonly Room[] | "away"> = {
  workShift: "away",
  groceryRun: "away",
  beachTrip: "away",
  shoppingSpree: "away",
  arcadeTrip: "away",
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
  editVideo: ["bedroom"],
  checkFollowerStats: ROOMS,
  research: ["bedroom"],
  practiseHobby: ["livingArea"],
  hobbyTrip: "away",
  teachKimi: ["livingArea"],
  requestItem: ["bedroom"],
  doDishes: ["kitchen"],
  talkToKimi: ROOMS,
  searchForItem: ROOMS,
  eatInstantNoodles: ["kitchen"],
  movingOut: ["livingArea"],
};

/** Mando in a room doing an action: the mock's starting Mando, so new shared fields don't break this. */
const WORLD = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const START = WORLD.mando;
const HOUR = 3_600_000;
function mando(location: MandoState["location"], action: MandoActionName | null): MandoState {
  return { ...START, location, activity: action === null ? null : { action, startedAt: 0, endsAt: HOUR } };
}
const ITEMS: WorldState["items"] = { phone: "withMando", controller: "livingArea" };

/** Where he goes, from the look, at the start of the action. */
const spotFor = (state: MandoState, current: Target | null): Target => mandoNow(state, ITEMS, 0, current, VISUALS).target;

/** The actions whose look takes him round the home, outside the room the world names. */
const ROUTES = new Set<MandoActionName>(["deepClean", "searchForItem", "movingOut"]);

describe("how long he goes on looking the same", () => {
  it("is until the next part of the action, his next stop, or its end", () => {
    const until = (action: MandoActionName, share: number): number => mandoNow(mando("livingArea", action), ITEMS, share * HOUR, null, VISUALS).until;
    expect([until("watchTv", 0.3), until("orderTakeout", 0.3), until("orderTakeout", 0.7)]).toEqual([1, 2 / 3, 1]);
    expect([until("deepClean", 0), until("deepClean", 0.3), until("deepClean", 0.99)]).toEqual([0.25, 0.5, 1]);
  });
});

describe("looking something up", () => {
  it("is typing it in, then sitting back to read, twice over, with the pages on his screen all the while", () => {
    const at = (share: number) => mandoNow(mando("bedroom", "research"), ITEMS, share * HOUR, null, VISUALS);
    const parts = [0, 0.4, 0.75, 0.95].map(at);
    expect(parts.map(({ clip }) => clip)).toEqual(["type", "watch", "type", "watch"]);
    for (const { room, holds } of parts) expect([room, holds]).toEqual([["laptopPages"], []]);
  });
});

describe("what he does for a hobby", () => {
  const at = (action: MandoActionName, share: number) => mandoNow(mando("livingArea", action), ITEMS, share * HOUR, null, VISUALS);

  it("practising is seeing on the TV how it's done, then trying it with his own claws, twice over", () => {
    const parts = [0, 0.4, 0.6, 0.9].map((share) => at("practiseHobby", share));
    expect(parts.map(({ clip }) => clip)).toEqual(["watch", "sitGaming", "watch", "sitGaming"]);
    // Nothing in his claws: it could be any hobby. The controller stays where it was, or he'd be gaming.
    for (const { target, room, holds, controller } of parts) expect([target, room, holds, controller]).toEqual(["couch", ["tvSoft"], [], "table"]);
  });

  it("teaching Kimi is telling her and showing her in turn, on his feet", () => {
    const parts = [0, 0.4, 0.6, 0.9].map((share) => at("teachKimi", share));
    expect(parts.map(({ clip }) => clip)).toEqual(["talk", "scrub", "talk", "scrub"]);
    for (const { target, holds } of parts) expect([spots[target as SpotName].pose, holds]).toEqual(["stand", []]);
  });
});

describe("where he goes for an action", () => {
  it("covers every action in the design", () => {
    expect(Object.keys(WHERE).sort()).toEqual([...MANDO_ACTIONS].sort());
  });

  it("sends him away for away actions", () => {
    for (const action of MANDO_ACTIONS) {
      if (WHERE[action] === "away") expect(spotFor(mando("away", action), null)).toBe("away");
    }
  });

  it("puts every action, in every room the design allows, at a spot in that room", () => {
    for (const action of MANDO_ACTIONS) {
      const rooms = WHERE[action];
      if (rooms === "away" || ROUTES.has(action)) continue;
      for (const room of rooms) {
        const spot = spotFor(mando(room, action), null);
        expect(spot, `${action} in ${room}`).not.toBe("away");
        expect(spots[spot as SpotName].room, `${action} in ${room}`).toBe(room);
      }
    }
  });

  it("uses the furniture for each action: bed to sleep, couch for TV, stove to cook", () => {
    expect(spotFor(mando("bedroom", "sleep"), null)).toBe("bed");
    expect(spotFor(mando("livingArea", "watchTv"), null)).toBe("couch");
    expect(spotFor(mando("livingArea", "gamingMarathon"), null)).toBe("couch");
    expect(spotFor(mando("kitchen", "cookMeal"), null)).toBe("stove");
    expect(spotFor(mando("kitchen", "doDishes"), null)).toBe("sink");
    expect(spotFor(mando("bathroom", "shower"), null)).toBe("shower");
    expect(spotFor(mando("bedroom", "filmContent"), null)).toBe("deskStool");
  });

  it("uses the room's phone spot for phone actions, and its idle spot when idle", () => {
    for (const room of ROOMS) {
      expect(spotFor(mando(room, "scrollPhone"), null)).toBe(roomSpots[room].phone);
      expect(spotFor(mando(room, null), null)).toBe(roomSpots[room].idle);
    }
  });

  it("keeps him where he is to talk, if that's in the same room", () => {
    expect(spotFor(mando("livingArea", "talkToKimi"), "couch")).toBe("couch");
    expect(spotFor(mando("kitchen", "talkToKimi"), "couch")).toBe("kitchenIdle");
    expect(spotFor(mando("kitchen", "talkToKimi"), null)).toBe("kitchenIdle");
    expect(spotFor(mando("kitchen", "talkToKimi"), "away")).toBe("kitchenIdle");
  });

  it("falls back to the room's idle spot for an action in an unexpected room", () => {
    expect(spotFor(mando("bathroom", "cookMeal"), null)).toBe("bathroomIdle");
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

});

describe("what he does as the action goes on", () => {
  const at = (action: MandoActionName, room: MandoState["location"], fraction: number, items = ITEMS) =>
    mandoNow(mando(room, action), items, fraction * HOUR, null, VISUALS);

  it("works out how far through an action the time is, held just short of the end", () => {
    const activity = { startedAt: 1000, endsAt: 3000 };
    const cap = VISUALS.characters.actionProgressCap;
    expect(fractionDone(activity, 1000, cap)).toBe(0);
    expect(fractionDone(activity, 2000, cap)).toBe(0.5);
    expect(fractionDone(activity, 500, cap)).toBe(0);
    // Past the end, before the update that ends it: still the last part, never finished by itself.
    expect(fractionDone(activity, 9000, cap)).toBe(VISUALS.characters.actionProgressCap);
  });

  it("goes from stop to stop on a route as the time moves", () => {
    expect(at("deepClean", "livingArea", 0.1).target).toBe("cleanKitchen");
    expect(at("deepClean", "livingArea", 0.3).target).toBe("cleanLiving");
    expect(at("deepClean", "livingArea", 0.6).target).toBe("cleanBedroom");
    expect(at("deepClean", "livingArea", 0.9).target).toBe("cleanBathroom");
  });

  it("stays at the last stop once the time is past the end", () => {
    expect(at("deepClean", "livingArea", 3).target).toBe("cleanBathroom");
  });

  it("starts at the first stop when there's no time yet", () => {
    expect(mandoNow(mando("livingArea", "deepClean"), ITEMS, null, null, VISUALS).target).toBe("cleanKitchen");
  });

  it("carries a box to the pile by the door, and walks back for the next with empty hands", () => {
    const way = [0.1, 0.3, 0.6, 0.8].map((fraction) => at("movingOut", "livingArea", fraction));
    expect(way.map((each) => each.target)).toEqual(["packBedroom", "boxPile", "packBedroom", "boxPile"]);
    expect(way.map((each) => each.walkClip)).toEqual(["walk", "walkCarry", "walk", "walkCarry"]);
    expect(way.map((each) => each.walkHolds.map((hold) => hold.prop))).toEqual([[], ["box"], [], ["box"]]);
    // He has put each down by the time he stands at the pile.
    expect(way.map((each) => each.holds.map((hold) => hold.prop))).toEqual([["box"], [], ["box"], []]);
    expect(way.map(({ boxes }) => [boxes.onTheWay, boxes.there])).toEqual([[0, 0], [0, 1], [1, 1], [1, 2]]);
  });

  it("takes the mop with him from room to room", () => {
    const way = [0, 1, 2, 3].map((hour) => at("deepClean", "livingArea", hour));
    expect(way.map((each) => each.walkHolds.map((hold) => hold.prop))).toEqual([[], ["mopUpright"], ["mopUpright"], ["mopUpright"]]);
    for (const each of way) expect(each.holds.map((hold) => hold.prop)).toEqual(["mop"]);
  });

  it("changes clip and what he holds with the action's phases", () => {
    const ordering = at("orderTakeout", "livingArea", 0.5);
    expect(ordering).toMatchObject({ target: "couch", clip: "phoneCall", phone: "hand" });
    expect(ordering.holds.map((hold) => [hold.prop, hold.hand])).toEqual([["menu", "left"], ["phone", "right"]]);
    const eating = at("orderTakeout", "livingArea", 0.8);
    expect(eating).toMatchObject({ target: "couch", clip: "eat", phone: "none" });
    expect(eating.holds.map((hold) => hold.prop)).toEqual(["takeoutBox", "fork"]);
  });

  it("holds a prepped meal's box instead of a plate when he eats one", () => {
    const state = mando("kitchen", "eatFromFridge");
    const prepped = { ...state, activity: { ...state.activity!, boosts: { preppedMeal: true } } };
    expect(mandoNow(state, ITEMS, 0, null, VISUALS).holds.map((hold) => hold.prop)).toEqual(["foodPlate", "fork"]);
    expect(mandoNow(prepped, ITEMS, 0, null, VISUALS).holds.map((hold) => hold.prop)).toEqual(["preppedBox", "fork"]);
  });

  it("films at the desk without his phone, and holds it up to film in the living area", () => {
    expect(at("filmContent", "bedroom", 0.5).phone).toBe("none");
    expect(at("filmContent", "livingArea", 0.5).phone).toBe("hand");
  });
});

describe("where his phone and the controller are", () => {
  const now = (action: MandoActionName | null, room: MandoState["location"], items = ITEMS) =>
    mandoNow(mando(room, action), items, 0, null, VISUALS);

  it("has the phone in his hand with nothing to do, or for an action that uses it", () => {
    expect(now(null, "kitchen").phone).toBe("hand");
    expect(now("scrollPhone", "kitchen").phone).toBe("hand");
  });

  it("lights the phone in its own colour for each thing he looks at on it, and leaves it dark otherwise, also at his ear", () => {
    const glowOf = (action: MandoActionName | null): string | undefined =>
      now(action, "livingArea").holds.find((hold) => hold.hand === "right")!.glow;
    const colours = (["scrollPhone", "postContent", "checkFollowerStats"] as const).map(glowOf);
    expect(new Set(colours).size).toBe(3);
    expect(colours).not.toContain(undefined);
    expect(glowOf("orderTakeout")).toBeUndefined();
    expect(glowOf(null)).toBeUndefined();
  });

  it("carries the phone in his hand on the way, dark, unless it's put away or hidden", () => {
    const carried = (action: MandoActionName, room: MandoState["location"], items = ITEMS) => now(action, room, items).walkHolds;
    for (const [action, room] of [["postContent", "livingArea"], ["sleep", "bedroom"]] as const) {
      expect(carried(action, room), action).toEqual([VISUALS.characters.mando.phoneInHand]);
      expect(carried(action, room, { ...ITEMS, phone: "hidden" }), action).toEqual([]);
    }
    expect(carried("cookMeal", "kitchen")).toEqual([]);
  });

  it("talks to Kimi sitting where he sits, and standing where he stands", () => {
    const talking = (current: SpotName) => mandoNow(mando("livingArea", "talkToKimi"), ITEMS, 0, current, VISUALS).clip;
    expect(talking("couch")).toBe("sitTalk");
    expect(talking("livingIdle")).toBe("talk");
  });

  it("puts the phone away for an action that doesn't use it", () => {
    for (const action of ["talkToKimi", "cookMeal", "doDishes", "watchTv", "lateNightGrind", "searchForItem", "gamingMarathon"] as const) {
      const room = action === "lateNightGrind" ? "bedroom" : action === "watchTv" || action === "gamingMarathon" ? "livingArea" : "kitchen";
      expect(now(action, room).phone, action).toBe("none");
    }
  });

  it("rests the phone by him while he lies down", () => {
    expect(now("sleep", "bedroom")).toMatchObject({ phone: "rest", phoneRest: "nightstand" });
    expect(now("nap", "livingArea")).toMatchObject({ phone: "rest", phoneRest: "couchArm" });
  });

  it("is asleep only for a sleep or a nap", () => {
    for (const action of MANDO_ACTIONS) expect(now(action, "bedroom").asleep, action).toBe(action === "sleep" || action === "nap");
    expect(now(null, "bedroom").asleep).toBe(false);
  });

  it("shows a hidden phone nowhere, even for an action that would use it", () => {
    const hidden = { ...ITEMS, phone: "hidden" as const };
    expect(now("scrollPhone", "kitchen", hidden).phone).toBe("none");
    expect(now("sleep", "bedroom", hidden).phone).toBe("none");
  });

  it("puts the controller in his hands to game, on the table otherwise, and nowhere when hidden", () => {
    expect(now("gamingMarathon", "livingArea").controller).toBe("hands");
    expect(now("watchTv", "livingArea").controller).toBe("table");
    expect(now(null, "kitchen", { ...ITEMS, controller: "hidden" }).controller).toBe("none");
  });

  it("is away with nothing to show when he's out", () => {
    expect(now("workShift", "away")).toMatchObject({ target: "away", holds: [] });
  });
});

