// What's on in the room for what they're doing: decided from the world and
// where they are, with nothing drawn.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { describe, expect, it } from "vitest";
import { VISUALS, type EffectName, type FloorPoint, type ReactionName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { mandoNow } from "./look-now";
import { roomNow, type RoomNow } from "./room-now";

const HOUR = 3_600_000;
const MORNING = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
// An empty fridge and no mess, so neither counts as something on.
const START: WorldState = {
  ...MORNING,
  items: { phone: "withMando", controller: "livingArea" },
  apartment: { mess: 0, fridge: { meals: 0, preppedMeals: 0 } },
};

interface Ask {
  readonly kimi?: KimiActionName;
  readonly done?: number;
  readonly settled?: boolean;
  readonly onFoot?: boolean;
  readonly mandoAt?: FloorPoint | null;
  readonly kimiAt?: FloorPoint;
  readonly change?: Partial<WorldState>;
}
/** What's on while Mando does `action` in a room, `done` of the way through it (default half), settled unless told otherwise. */
function ask(room: MandoLocation, action: MandoActionName | null, { kimi, done = 0.5, settled = true, onFoot = !settled, mandoAt = [0, 0], kimiAt = [0, 0], change = {} }: Ask = {}): RoomNow {
  const world: WorldState = {
    ...START,
    ...change,
    mando: { ...START.mando, location: room, activity: action && { action, startedAt: 0, endsAt: HOUR } },
    kimi: { ...START.kimi, activity: kimi ? { action: kimi, startedAt: 0, endsAt: HOUR, words: "" } : null },
  };
  return roomNow(world, mandoNow(world.mando, world.items, done * HOUR, null, VISUALS), { settled, onFoot, mando: mandoAt, kimi: kimiAt }, "calm", VISUALS);
}
const on = (now: RoomNow): ReactionName[] => (Object.keys(now.reactions) as ReactionName[]).sort();

describe("what the room does for what he's doing", () => {
  const CASES: readonly [MandoLocation, MandoActionName, ReactionName[], EffectName[]][] = [
    ["livingArea", "watchTv", ["tvSoft"], []],
    ["livingArea", "gamingMarathon", ["tvGame"], []],
    ["kitchen", "cookMeal", ["stoveOn"], ["cookSteam"]],
    ["kitchen", "doDishes", ["cleanPlates", "sinkOn"], ["dishBubbles"]],
    ["kitchen", "eatInstantNoodles", [], ["noodleSteam"]],
    ["bathroom", "shower", [], ["showerWater", "showerSteam"]],
    ["bedroom", "filmContent", ["cameraLight", "ringLight"], []],
    ["livingArea", "filmContent", [], []],
    ["bedroom", "lateNightGrind", ["laptop"], []],
    ["bedroom", "editVideo", ["laptop"], []],
    ["bedroom", "research", ["laptopPages"], []],
    ["bedroom", "sleep", ["blanket"], ["sleepZs"]],
    ["bedroom", "nap", [], ["napZs"]],
    ["livingArea", "nap", [], ["napZs"]],
    ["livingArea", "scrollPhone", [], []],
    ["kitchen", "eatFromFridge", [], []],
  ];
  for (const [room, action, reactions, effects] of CASES) {
    it(`${action} in the ${room}: ${[...reactions, ...effects].join(", ") || "nothing"}`, () => {
      const now = ask(room, action);
      expect(on(now)).toEqual(reactions);
      expect(now.effects).toEqual(effects);
    });
  }

  it("is nothing while he does nothing, or is out", () => {
    for (const now of [ask("livingArea", null), ask("away", "workShift")]) expect(now).toEqual({ reactions: {}, effects: [] });
  });

  it("is as messy as the world says, whatever he's doing", () => {
    const messAt = (mess: number, settled = true): number | undefined => ask("livingArea", "watchTv", { settled, change: { apartment: { ...START.apartment, mess } } }).reactions.mess;
    expect(messAt(0)).toBeUndefined();
    expect(messAt(24)).toBe(0.24);
    expect(messAt(80, false)).toBe(0.8);
  });

  it("is nothing until he has settled at the spot", () => {
    for (const [room, action] of CASES) expect(ask(room, action, { settled: false, done: 0 }), action).toEqual({ reactions: {}, effects: [] });
  });

  it("cooks the noodles first, then steams off the cup all the way to the table and there", () => {
    expect(ask("kitchen", "eatInstantNoodles", { done: 0.2 })).toEqual({ reactions: { stoveNoodles: 1 }, effects: ["cookSteam"] });
    expect(ask("kitchen", "eatInstantNoodles", { done: 0.6, settled: false })).toEqual({ reactions: {}, effects: ["noodleSteam"] });
    // Hopping onto the stool.
    expect(ask("kitchen", "eatInstantNoodles", { done: 0.6, settled: false, onFoot: false }).effects).toEqual([]);
    expect(ask("kitchen", "eatInstantNoodles", { done: 0.7 })).toEqual({ reactions: {}, effects: ["noodleSteam"] });
  });

  it("has every lamp on at night, but only the one by his bed while he's asleep or out", () => {
    const night = Date.parse(VISUALS.mock.firstMidnight) + 22 * HOUR;
    const lampsAt = (action: MandoActionName, { time = night, settled = true, out = false } = {}): ReactionName[] => {
      const world: WorldState = { ...START, mando: { ...START.mando, location: out ? "away" : "bedroom", activity: { action, startedAt: 0, endsAt: HOUR } } };
      const now = roomNow(world, mandoNow(world.mando, world.items, 0, null, VISUALS), { settled, onFoot: !settled, time, mando: out ? null : [0, 0], kimi: [0, 0] }, "calm", VISUALS);
      return on(now).filter((name) => name.includes("amp"));
    };
    expect(lampsAt("scrollPhone")).toEqual(["lampByBed", "otherLamps"]);
    expect(lampsAt("sleep")).toEqual(["lampByBed"]);
    // Still on his way to bed.
    expect(lampsAt("sleep", { settled: false })).toEqual(["lampByBed", "otherLamps"]);
    expect(lampsAt("workShift", { out: true })).toEqual(["lampByBed"]);
    expect(lampsAt("scrollPhone", { time: night - 10 * HOUR })).toEqual([]);
  });

  it("lights the kitchen with the neon sign after dark, while he's out too, but not while he sleeps, or if the sign is off", () => {
    const night = Date.parse(VISUALS.mock.firstMidnight) + 22 * HOUR;
    const signAt = (action: MandoActionName, { time = night, settled = true, out = false, signOff = false } = {}): number | undefined => {
      const world: WorldState = { ...START, mando: { ...START.mando, location: out ? "away" : "bedroom", activity: { action, startedAt: 0, endsAt: HOUR } } };
      return roomNow(world, mandoNow(world.mando, world.items, 0, null, VISUALS), { settled, onFoot: !settled, time, mando: out ? null : [0, 0], kimi: [0, 0], signOff }, "calm", VISUALS).reactions.neonSign;
    };
    expect(signAt("scrollPhone")).toBe(1);
    expect(signAt("workShift", { out: true })).toBe(1);
    expect(signAt("sleep")).toBeUndefined();
    expect(signAt("sleep", { settled: false })).toBe(1);
    expect(signAt("scrollPhone", { signOff: true })).toBeUndefined();
    // By day nothing needs lighting.
    expect(signAt("scrollPhone", { time: night - 10 * HOUR })).toBeUndefined();
  });

  it("piles up the clean plates as the dishes go on", () => {
    expect(ask("kitchen", "doDishes", { done: 0.25 }).reactions.cleanPlates).toBeCloseTo(0.25);
    expect(ask("kitchen", "doDishes", { done: 0.75 }).reactions.cleanPlates).toBeCloseTo(0.75);
    // The tap is simply on.
    expect(ask("kitchen", "doDishes", { done: 0.25 }).reactions.sinkOn).toBe(1);
  });
});

describe("his moving boxes", () => {
  const pile = (done: number, settled = true): ReactionName[] => on(ask("livingArea", "movingOut", { done, settled }));

  it("are by the door one for each trip he has made: none, one, then two", () => {
    expect(pile(0.2)).toEqual([]);
    expect(pile(0.45)).toEqual(["firstBox"]);
    expect(pile(0.7)).toEqual(["firstBox"]);
    expect(pile(0.95)).toEqual(["firstBox", "secondBox"]);
  });

  it("land only as he gets there, and stay while he goes back for the next", () => {
    expect(pile(0.3, false)).toEqual([]);
    expect(pile(0.55, false)).toEqual(["firstBox"]);
    expect(pile(0.8, false)).toEqual(["firstBox"]);
  });
});

describe("the ring light", () => {
  const help = { ...START.help, cameraSetUp: true };

  it("is softly on once Kimi has set the camera up, whatever he does", () => {
    const soft = VISUALS.characters.setUpRingLight;
    expect(ask("livingArea", "watchTv", { change: { help } }).reactions.ringLight).toBe(soft);
    expect(ask("away", "workShift", { change: { help } }).reactions).toEqual({ ringLight: soft });
    expect(soft).toBeLessThan(1);
  });

  it("is fully on while he films, and dark otherwise", () => {
    expect(ask("bedroom", "filmContent", { change: { help } }).reactions.ringLight).toBe(1);
    expect(ask("bedroom", "filmContent").reactions.ringLight).toBe(1);
    expect(ask("bedroom", null).reactions.ringLight).toBeUndefined();
  });
});

describe("the fridge", () => {
  const fridge = VISUALS.characters.spots.fridge.at;
  const near: FloorPoint = [fridge[0], fridge[1] + VISUALS.characters.fridge.openDistance - 0.1];
  const far: FloorPoint = [fridge[0], fridge[1] + VISUALS.characters.fridge.openDistance + 0.1];
  const open = (now: RoomNow): boolean => (now.reactions.fridgeOpen ?? 0) > 0;

  it("opens for Mando when he eats from it or cooks, only while he's near, even on his way", () => {
    for (const action of ["eatFromFridge", "cookMeal"] as const) {
      expect(open(ask("kitchen", action, { mandoAt: near, settled: false })), action).toBe(true);
      expect(open(ask("kitchen", action, { mandoAt: far })), action).toBe(false);
    }
  });

  it("opens for Kimi when she preps a meal, all the while she's in the kitchen, but never into Mando", () => {
    const prepping = (kimiAt: FloorPoint, mandoAt: FloorPoint | null = null): boolean => open(ask("kitchen", null, { mandoAt, kimi: "prepMeal", kimiAt }));
    expect(prepping(near)).toBe(true);
    expect(prepping(VISUALS.characters.kimiSpots.island.at)).toBe(true);
    expect(prepping([0, 1])).toBe(false);
    expect(prepping(near, VISUALS.characters.spots.stove.at)).toBe(true);
    expect(prepping(near, VISUALS.characters.spots.searchKitchen.at)).toBe(false);
  });

  it("has food in it only while there's some left", () => {
    const stocked = (meals: number): boolean =>
      (ask("livingArea", null, { change: { apartment: { ...START.apartment, fridge: { meals, preppedMeals: 0 } } } }).reactions.fridgeFood ?? 0) > 0;
    expect(stocked(0)).toBe(false);
    expect(stocked(3)).toBe(true);
  });

  it("has a prepped meal in it only while there's one left", () => {
    const prepped = (preppedMeals: number): boolean =>
      (ask("livingArea", null, { change: { apartment: { ...START.apartment, fridge: { meals: 3, preppedMeals } } } }).reactions.fridgePrepped ?? 0) > 0;
    expect(prepped(0)).toBe(false);
    expect(prepped(1)).toBe(true);
  });

  it("stays shut for anyone near it who doesn't need it", () => {
    expect(open(ask("kitchen", "doDishes", { mandoAt: near, kimiAt: near }))).toBe(false);
    expect(open(ask("kitchen", null, { mandoAt: near, kimi: "talkToMando", kimiAt: near }))).toBe(false);
  });
});

describe("Kimi's mood", () => {
  it("smokes or flames beside whatever else is on", () => {
    const world: WorldState = { ...START, mando: { ...START.mando, location: "kitchen", activity: { action: "cookMeal", startedAt: 0, endsAt: HOUR } } };
    const now = mandoNow(world.mando, world.items, 0, null, VISUALS);
    const where = { settled: true, onFoot: false, mando: [0, 0] as FloorPoint, kimi: [0, 0] as FloorPoint };
    expect(roomNow(world, now, where, "frustrated", VISUALS).effects).toEqual(["cookSteam", "kimiSmoke"]);
    expect(roomNow(world, now, where, "fed up", VISUALS).effects).toEqual(["cookSteam", "kimiFlame"]);
    expect(roomNow(world, now, where, "calm", VISUALS).effects).toEqual(["cookSteam"]);
  });
});
