// The gags at home, as moments inside what he and she are doing. Played
// through the director on the real apartment, with made-up gags put in the
// config, so this holds whichever ones the real tables have.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CLIP_NAMES, MANDO_FACE_NAMES, VISUALS, degrees, faceName, type KimiActionGag, type MandoGag, type MandoFaceName, type Visuals } from "../config/visuals";
import type { LogEntry } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { besideHim } from "./beside-him";
import { createDirector, type Director } from "./director";
import { hisGagsFor } from "./home-gags";
import { mandoNow } from "./look-now";

const FRAME = 1 / 20;
const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const { time } = morning;
const apartment = createApartment(VISUALS);
const { atHome } = VISUALS.gags;

/** The real config, but with only these gags at home, and without the scenes of his cloud: building them takes longer than all the rest of a page. */
const withGags = (mandoHome: Record<string, MandoGag>, kimiHome: Record<string, KimiActionGag> = {}): Visuals => besideHim({ ...VISUALS, gags: { ...VISUALS.gags, mandoHome, kimiHome }, cloud: { ...VISUALS.cloud, scenes: {} } });
/** The same with those scenes, for when he goes out. */
const goingOut = (visuals: Visuals): Visuals => ({ ...visuals, cloud: VISUALS.cloud });
const CHEERS: MandoGag = { during: "watchTv", seconds: 1.6, clip: "cheer", face: "excited" };
const SLUMPS: MandoGag = { during: "watchTv", seconds: 3, clip: "slump", holds: [{ prop: "fork", hand: "right" }] };
const NODS: KimiActionGag = { during: "wait", seconds: 2, gesture: "proudLoop" };
const POKES: KimiActionGag = { during: "wait", seconds: 2.5, gesture: "poke", holds: "pencil" };

interface Doing {
  /** How many real seconds each action lasts, and how many of them are gone. */
  readonly seconds?: number;
  readonly gone?: number;
  readonly kimi?: KimiActionName | null;
  readonly items?: Partial<WorldState["items"]>;
  /** Another start, so another go at the same action. */
  readonly again?: number;
}
function world(location: MandoLocation, action: MandoActionName | null, { seconds = 3600, gone = 60, kimi = null, items = {}, again = 0 }: Doing = {}) {
  const pace = HOUR / (seconds * 1000);
  const startedAt = time - gone * 1000 * pace + again;
  const times = { startedAt, endsAt: startedAt + HOUR };
  const state: WorldState = {
    ...morning,
    items: { phone: "withMando", controller: "livingArea", ...items },
    mando: { ...morning.mando, location, activity: action && { action, ...times } },
    kimi: { ...morning.kimi, activity: kimi && { action: kimi, ...times, words: "" } },
  };
  return { state, log: [] as LogEntry[], pace, until: startedAt + HOUR };
}
function dice(): () => number {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function opened(visuals: Visuals, update: ReturnType<typeof world>): Director {
  const director = createDirector(apartment, visuals, { random: dice() });
  director.apply(update);
  return director;
}
/** Plays `seconds`, and lists each gag with when it began and ended. */
function play(director: Director, seconds: number, each?: (t: number) => void) {
  const played: { name: string; who: string; from: number; to: number }[] = [];
  for (let t = 0; t < seconds; t += FRAME) {
    const before = director.gag?.name;
    each?.(t);
    director.tick(FRAME);
    const now = director.gag;
    // One that was on already as this began isn't in the list.
    const last = played.at(-1);
    if (last && before !== undefined && now?.name !== before) last.to = t;
    if (now && now.name !== before) played.push({ name: now.name, who: now.who, from: t, to: Infinity });
  }
  return played;
}
/** Plays until this gag has been on for `into` seconds. It's the only one from now on, so it comes soon. */
function until(director: Director, name: string, into = 0.8): void {
  director.playGag(name);
  for (let t = 0; t < 60 && !(director.gag?.name === name && director.gag.seconds >= into); t += FRAME) director.tick(FRAME);
  expect(director.gag?.name).toBe(name);
}
/** The gags that fit him at an action, this share of the way through it, without playing it. */
function fitting(visuals: Visuals, room: MandoLocation, action: MandoActionName, done: number, items: Partial<WorldState["items"]> = {}): string[] {
  const { state } = world(room, action, { gone: done * 3600, items });
  return hisGagsFor({ action, look: mandoNow(state.mando, state.items, time, null, visuals), items: state.items, clips: new Set(CLIP_NAMES) }, visuals);
}
const held = (director: Director): string[] => {
  const seen: string[] = [];
  director.mando.root.traverse((each) => {
    if (each.name.startsWith("prop:") && each.visible) seen.push(`${each.name.slice(5)} ${each.scale.x.toFixed(2)}`);
  });
  return seen;
};
const faceOf = (director: Director): MandoFaceName | undefined => MANDO_FACE_NAMES.find((name) => director.mando.pieces[faceName(name)]!.visible);
const TV = world("livingArea", "watchTv", { kimi: "wait" });

describe("gags at home", () => {
  it("has none when the tables are empty", () => {
    expect(play(opened(withGags({}), TV), 50)).toEqual([]);
  }, 300_000);

  it("gives them one at a time, 20 to 40 seconds apart, his and hers, never the same twice in a row", () => {
    const all = play(opened(withGags({ cheers: CHEERS, slumps: SLUMPS }, { nods: NODS, pokes: POKES }), TV), 300);
    expect(new Set(all.map(({ name }) => name))).toEqual(new Set(["cheers", "slumps", "nods", "pokes"]));
    all.slice(1).forEach(({ from }, index) => {
      expect(from - all[index]!.to).toBeGreaterThanOrEqual(atHome.gap[0] - 0.1);
      expect(from - all[index]!.to).toBeLessThanOrEqual(atHome.gap[1] + VISUALS.gags.getsThere + 1.5);
    });
    for (const who of ["mando", "kimi"]) {
      const names = all.filter((each) => each.who === who).map(({ name }) => name);
      expect(names.length, who).toBeGreaterThan(2);
      names.slice(1).forEach((name, index) => expect(name).not.toBe(names[index]));
    }
  }, 300_000);

  it("plays his clip from the moment the action's own starts over, with its face and things, and then he carries on", () => {
    const director = opened(withGags({ slumps: { ...SLUMPS, faces: [{ at: 1, face: "guilty" }] } }), TV);
    let last = director.mandoClip;
    const clips = [last];
    const face = faceOf(director);
    until(director, "slumps", 0);
    expect(held(director)).toEqual([]);
    for (let t = 0; t < 6; t += FRAME) {
      director.tick(FRAME);
      if (director.mandoClip !== last) clips.push((last = director.mandoClip));
      const on = director.gag;
      // It shows a frame after it's picked, and goes a frame after it's over.
      if (on && on.seconds > 0) {
        expect(director.mandoClip).toBe("slump");
        expect(held(director)).toEqual(["fork 1.00"]);
        expect(faceOf(director)).toBe(on.seconds > 1.1 ? "guilty" : on.seconds < 1 ? face : faceOf(director));
      }
    }
    expect(clips).toEqual(["watch", "slump", "watch"]);
    expect(held(director)).toEqual([]);
    expect(faceOf(director)).toBe(face);
  }, 300_000);

  it("has its things there only meanwhile, where he is, and hides what it says", () => {
    const visuals = withGags({
      flips: {
        during: "cookMeal",
        seconds: 2,
        clip: "found",
        holds: [],
        hides: ["stove.pan"],
        things: {
          pancake: { parts: [{ shape: "sphere", radius: 0.05, at: [0, 0, 0], color: "#E8B26A" }], keys: [{ at: 0.5, on: "set", to: [0, 1, 0.3] }, { at: 1.5, on: "right", to: [0, 0.1, 0] }] },
        },
      },
    });
    const director = opened(visuals, world("kitchen", "cookMeal"));
    const pancake = director.group.getObjectByName("flips:pancake")!;
    const pan = apartment.pieces["stove.pan"]!;
    const place = new Vector3();
    play(director, 1);
    expect([pancake.visible, pan.visible]).toEqual([false, true]);
    until(director, "flips", 0.2);
    expect([pancake.visible, pan.visible]).toEqual([false, false]);
    until(director, "flips", 0.55);
    expect(pancake.visible).toBe(true);
    // In front of him at the stove, whichever way that is.
    const { at, facing } = VISUALS.characters.spots.stove;
    pancake.getWorldPosition(place);
    expect(Math.hypot(place.x - (at[0] + 0.3 * Math.sin(degrees(facing))), place.z - (at[1] + 0.3 * Math.cos(degrees(facing))))).toBeLessThan(0.05);
    expect(place.y).toBeCloseTo(VISUALS.apartment.floorThickness + 1, 1);
    until(director, "flips", 1.7);
    expect(pancake.getWorldPosition(place).distanceTo(director.mando.pieces.gripRight!.getWorldPosition(new Vector3()))).toBeCloseTo(0.1, 2);
    // Over, or broken off, it's all as it was.
    for (let t = 0; t < 1; t += FRAME) director.tick(FRAME);
    expect([pancake.visible, pan.visible]).toEqual([false, true]);
    until(director, "flips", 1);
    director.hear("kimi", 5);
    for (let t = 0; t < 2.5 * FRAME; t += FRAME) director.tick(FRAME);
    expect([pancake.visible, pan.visible]).toEqual([false, true]);
    expect(() => createDirector(apartment, withGags({ bad: { ...CHEERS, hides: ["stove.wok"] } }))).toThrow(/stove.wok/);
  }, 300_000);

  it("leaves what he eats in his claws when only his fork flies off", () => {
    const fork = { parts: [], keys: [{ at: 0, on: "right", to: [0, 0, 0] }] } as const;
    const visuals = withGags({ flies: { during: "eatFromFridge", seconds: 2, clip: "cheer", things: { fork } } });
    for (const preppedMeal of [false, true]) {
      const update = world("kitchen", "eatFromFridge");
      const { mando } = update.state;
      const director = opened(visuals, { ...update, state: { ...update.state, mando: { ...mando, activity: { ...mando.activity!, boosts: { preppedMeal } } } } });
      const food = preppedMeal ? "preppedBox 1.00" : "foodPlate 1.00";
      play(director, 1);
      expect(held(director).sort()).toEqual([food, "fork 1.00"].sort());
      until(director, "flies", 0.2);
      expect(held(director)).toEqual([food]);
      play(director, 2);
      expect(held(director).sort()).toEqual([food, "fork 1.00"].sort());
    }
  }, 300_000);

  it("can be at his stop on the way to eat: he stays there for it, and then goes on", () => {
    const stares: MandoGag = { during: "eatFromFridge", spots: ["fridge"], seconds: 4, clip: "found", holds: [] };
    const atFridge = (director: Director): number => {
      const { x, z } = director.mando.root.position;
      return Math.hypot(x - VISUALS.characters.spots.fridge.at[0], z - VISUALS.characters.spots.fridge.at[1]);
    };
    const director = opened(withGags({ stares, cheers: { ...CHEERS, during: "eatFromFridge" } }), world("livingArea", null));
    play(director, 1);
    director.apply(world("kitchen", "eatFromFridge", { gone: 0 }));
    const [first] = play(director, 25, () => {
      if (director.gag?.name === "stares") expect(atFridge(director)).toBeLessThan(0.05);
    });
    expect(first!.name).toBe("stares");
    expect(first!.to - first!.from).toBeCloseTo(4, 0);
    expect(director.mandoClip).toBe("eat");
    // A page opened with him at the table already: only the other one.
    expect(new Set(play(opened(withGags({ stares, cheers: { ...CHEERS, during: "eatFromFridge" } }), world("kitchen", "eatFromFridge")), 60).map(({ name }) => name))).toEqual(new Set(["cheers"]));
    // In fast-forward there's no time to stand about.
    const fast = opened(withGags({ stares }), world("livingArea", null));
    play(fast, 1);
    fast.apply(world("kitchen", "eatFromFridge", { seconds: 10, gone: 0 }));
    expect(play(fast, 10)).toEqual([]);
  }, 300_000);

  it("turns a piece of the furniture and has a light go out for it, and puts both back", () => {
    const visuals = withGags({
      knocks: { during: "filmContent", seconds: 3, clip: "slump", turns: { piece: "ringLight", keys: [[0.5, 0], [1, 120], [2.5, 120], [3, 0]] }, off: { reaction: "ringLight", from: 1, to: 2 } },
    });
    const ring = apartment.furniture.ringLight!;
    const stands = ring.quaternion.clone();
    const light = Object.entries(apartment.lights).find(([name]) => name.startsWith("ringLight"))![1];
    const director = opened(visuals, world("bedroom", "filmContent"));
    play(director, 3);
    const full = light.intensity;
    expect(full).toBeGreaterThan(0);
    until(director, "knocks", 0.3);
    expect(ring.quaternion.angleTo(stands)).toBeLessThan(0.01);
    until(director, "knocks", 1.9);
    expect(ring.quaternion.angleTo(stands)).toBeCloseTo(degrees(120), 1);
    expect(light.intensity).toBe(0);
    director.hear("kimi", 5);
    play(director, 2);
    expect(ring.quaternion.angleTo(stands)).toBeLessThan(0.01);
    expect(light.intensity).toBeCloseTo(full);
    expect(() => createDirector(apartment, withGags({ bad: { ...CHEERS, turns: { piece: "piano", keys: [] } } }))).toThrow(/piano/);
  }, 300_000);

  it("has her answer his, if she's beside him", () => {
    const visuals = withGags({ waves: { during: "watchTv", seconds: 3, clip: "slump", kimi: "proudLoop" } });
    // A loop takes her right over; nothing else she does beside him comes near it.
    const tipped = (kimi: KimiActionName): number => {
      const director = opened(visuals, world("livingArea", "watchTv", { kimi }));
      until(director, "waves", 0);
      let most = 0;
      for (; director.gag; director.tick(FRAME)) most = Math.max(most, Math.abs(director.kimi.pieces.body!.rotation.x));
      return most;
    };
    expect(tipped("wait")).toBeGreaterThan(1);
    expect(tipped("makePlan")).toBeLessThan(0.7);
  }, 300_000);

  it("breaks off at once when either of them gets something else to do, or the same thing anew", () => {
    const nexts = {
      "his action": world("livingArea", "gamingMarathon", { kimi: "wait" }),
      "he goes somewhere": world("bedroom", "sleep", { kimi: "wait" }),
      "he goes out": world("away", "workShift", { kimi: "wait" }),
      "the same again": world("livingArea", "watchTv", { kimi: "wait", again: 60_000 }),
    };
    const visuals = withGags({ slumps: SLUMPS }, { pokes: POKES });
    for (const [what, next] of Object.entries(nexts)) {
      for (const name of ["slumps", "pokes"]) {
        const director = opened(what === "he goes out" ? goingOut(visuals) : visuals, TV);
        until(director, name);
        director.apply(next);
        // Nothing of it is left to see, even before the next frame.
        expect(director.mandoClip, what).not.toBe("slump");
        expect(held(director).some((each) => each.startsWith("fork")), what).toBe(false);
        if (name === "slumps" || what === "he goes out") expect(director.group.getObjectByName("pencil")!.visible, what).toBe(false);
        director.tick(FRAME);
        director.tick(FRAME);
        expect(director.gag, `${name}: ${what}`).toBeNull();
        expect(director.group.getObjectByName("pencil")!.visible, what).toBe(false);
      }
    }
    // Her own action.
    const director = opened(visuals, TV);
    until(director, "pokes");
    expect(director.group.getObjectByName("pencil")!.visible).toBe(true);
    director.apply(world("livingArea", "watchTv", { kimi: "talkToMando" }));
    expect(director.group.getObjectByName("pencil")!.visible).toBe(false);
    director.tick(FRAME);
    expect(director.gag).toBeNull();
  }, 300_000);

  it("has none while there are words up, aloud or only thought, and breaks off for them", () => {
    const visuals = withGags({ slumps: SLUMPS }, { pokes: POKES });
    for (const name of ["slumps", "pokes"]) {
      for (const what of ["a line", "a thought"]) {
        const director = opened(visuals, TV);
        until(director, name);
        if (what === "a line") director.hear("mando", 30);
        else director.wordsUp(true);
        director.tick(FRAME);
        director.tick(FRAME);
        expect(director.gag, what).toBeNull();
        expect(director.mandoClip).toBe("watch");
        expect(play(director, 28)).toEqual([]);
        director.wordsUp(false);
        expect(play(director, 12).length, what).toBeGreaterThan(0);
      }
    }
  }, 300_000);

  it("breaks off when the time leaps, and for news he takes in", () => {
    const visuals = withGags({ slumps: SLUMPS });
    const director = opened(visuals, TV);
    until(director, "slumps");
    director.apply({ ...TV, state: { ...TV.state, time: time + HOUR / 2 } });
    expect(director.mandoClip).toBe("watch");
    director.tick(FRAME);
    expect(director.gag).toBeNull();
    // His numbers come in while he's having one.
    const checking = opened(withGags({ slumps: { ...SLUMPS, during: "checkFollowerStats" } }), world("livingArea", "checkFollowerStats"));
    until(checking, "slumps");
    const update = world("livingArea", "checkFollowerStats");
    checking.apply({ ...update, state: { ...update.state, time: checking.time! }, log: [{ kind: "event", event: { type: "statsChecked", at: time, followers: 100, gained: 12 } }] });
    checking.tick(FRAME);
    checking.tick(FRAME);
    expect([checking.gag, checking.mandoClip, held(checking).some((each) => each.startsWith("fork"))]).toEqual([null, "cheer", false]);
    // An update that only says what time it is, as they all do, changes nothing.
    const other = opened(visuals, TV);
    until(other, "slumps");
    other.apply({ ...TV, state: { ...TV.state, time: other.time! + 500 } });
    other.tick(FRAME);
    expect(other.gag?.name).toBe("slumps");
  }, 300_000);

  it("has none in fast-forward, nor one there isn't the time to finish", () => {
    const visuals = withGags({ cheers: CHEERS, slumps: SLUMPS }, { nods: NODS });
    expect(play(opened(visuals, world("livingArea", "watchTv", { seconds: atHome.shortest - 1, gone: 0, kimi: "wait" })), 28)).toEqual([]);
    // Two seconds are enough for the short one only, and it's only had if he has settled in first.
    const late = opened(visuals, world("livingArea", "watchTv", { seconds: 100, gone: 97.4, kimi: "wait" }));
    expect(play(late, 2.5)).toEqual([]);
    // Fast-forward begins in the middle of one.
    const director = opened(visuals, TV);
    until(director, "slumps");
    director.apply({ ...TV, state: { ...TV.state, time: director.time! }, pace: HOUR / 5000 });
    director.tick(FRAME);
    expect(director.gag).toBeNull();
  }, 300_000);

  it("has him in his place for it: none on his way, nor on hers", () => {
    const director = opened(withGags({ cheers: CHEERS }, { nods: NODS }), world("bedroom", "sleep", { kimi: "wait" }));
    play(director, 1);
    director.apply(TV);
    let settledAt = Infinity;
    const [first] = play(director, 60, (t) => {
      if (settledAt === Infinity && director.mandoClip === "watch") settledAt = t;
    });
    expect(settledAt).toBeGreaterThan(1);
    expect(first!.from).toBeGreaterThan(settledAt + atHome.first[0] - 1);
  }, 300_000);

  it("only has the ones for this part of the action, this place and this pose", () => {
    const visuals = withGags({
      rings: { during: "orderTakeout", within: "phoneCall", seconds: 1.6, clip: "cheer" },
      eats: { during: "orderTakeout", within: "eat", seconds: 1.6, clip: "cheer" },
      onTheStool: { during: "orderTakeout", spots: ["kitchenStool"], seconds: 1.6, clip: "cheer" },
      standing: { during: "orderTakeout", seconds: 1.6, clip: "found" },
      seated: { during: "orderTakeout", seconds: 1.6, clip: "found", seatedClip: "cheer" },
    });
    const names = (room: MandoLocation, done: number): string[] => fitting(visuals, room, "orderTakeout", done).sort();
    expect(names("livingArea", 0.2)).toEqual(["rings", "seated"]);
    expect(names("livingArea", 0.8)).toEqual(["eats", "seated"]);
    expect(names("kitchen", 0.2)).toEqual(["onTheStool", "rings", "seated"]);
  }, 300_000);

  it("never puts his phone or the controller in his claws when he hasn't got it", () => {
    const visuals = withGags({
      calls: { during: "watchTv", seconds: 1.6, clip: "cheer", holds: [{ prop: "phone", hand: "right" }] },
      plays: { during: "watchTv", seconds: 1.6, clip: "cheer", holds: [{ prop: "controller", hand: "front" }] },
    });
    // Nor as a thing of its own, pinched between his ear and his shoulder.
    const phone = { parts: [], keys: [{ at: 0, on: "head", to: [0, 0, 0] }] } as const;
    const pinches = withGags({ pinches: { during: "orderTakeout", seconds: 1.6, clip: "cheer", holds: [], things: { phone } } });
    expect(fitting(pinches, "livingArea", "orderTakeout", 0.2, { phone: "hidden" })).toEqual([]);
    expect(fitting(pinches, "livingArea", "orderTakeout", 0.2)).toEqual(["pinches"]);
    for (const prop of ["phone", "phoneChart", "phonePost"] as const) {
      const holding = withGags({ holding: { during: "watchTv", seconds: 1.6, clip: "cheer", holds: [{ prop, hand: "right" }] } });
      expect(fitting(holding, "livingArea", "watchTv", 0.5, { phone: "hidden" }), prop).toEqual([]);
    }
    // It goes missing in the middle of one: the gag is over, and it's not in his claws any more.
    const scrolling = withGags({ calls: { during: "scrollPhone", seconds: 3, clip: "slump", holds: [{ prop: "phone", hand: "right" }] } });
    const director = opened(scrolling, world("livingArea", "scrollPhone"));
    until(director, "calls");
    expect(held(director)).toEqual(["phone 1.00"]);
    const { state, ...rest } = world("livingArea", "scrollPhone", { items: { phone: "hidden" } });
    director.apply({ ...rest, state: { ...state, time: director.time! } });
    expect(held(director)).toEqual([]);
    expect(fitting(visuals, "livingArea", "watchTv", 0.5, { phone: "hidden" })).toEqual([]);
    expect(fitting(visuals, "livingArea", "watchTv", 0.5)).toEqual(["calls"]);
    expect(fitting(withGags({ plays: { during: "gamingMarathon", seconds: 1.6, clip: "cheer", holds: [{ prop: "controller", hand: "front" }] } }), "livingArea", "gamingMarathon", 0.5)).toEqual(["plays"]);
  }, 300_000);

  it("never has him undressed outside the shower, nor dressed in it", () => {
    const visuals = withGags({ sings: { during: "shower", seconds: 3, clip: "found" } });
    const clothesOff = (director: Director): boolean => director.group.getObjectByName("clothesOnFloor")!.visible;
    const director = opened(visuals, world("bathroom", "shower"));
    until(director, "sings");
    expect(clothesOff(director)).toBe(true);
    for (const next of [world("bathroom", "scrollPhone"), world("livingArea", "watchTv")]) {
      const washing = opened(visuals, world("bathroom", "shower"));
      until(washing, "sings");
      washing.apply(next);
      expect(clothesOff(washing)).toBe(false);
      expect(washing.mandoClip).not.toBe("found");
      play(washing, 20, () => expect(clothesOff(washing)).toBe(false));
    }
  }, 300_000);

  it("plays hers in the action's own place, which waits meanwhile and then goes on", () => {
    // She hops round the ring light as she works on it.
    const visuals = withGags({}, { admires: { during: "setUpCamera", part: 0, seconds: 3, gesture: "admire" } });
    const director = opened(visuals, world("livingArea", "watchTv", { kimi: "setUpCamera", gone: 600 }));
    until(director, "admires", 0.5);
    const at = director.kimi.root.position.clone();
    for (; director.gag; ) {
      director.tick(FRAME);
      expect(director.kimi.root.position.distanceTo(at)).toBeLessThan(0.12);
    }
    let moved = 0;
    play(director, 3, () => (moved = Math.max(moved, director.kimi.root.position.distanceTo(at))));
    expect(moved).toBeGreaterThan(0.2);
    // It isn't for a later part of her action.
    expect(play(opened(visuals, world("livingArea", "watchTv", { kimi: "setUpCamera", gone: 3000 })), 120)).toEqual([]);
  }, 300_000);

  it("has hers while he's out too, if it isn't beside him that she does it", () => {
    const visuals = goingOut(withGags({}, { admires: { during: "makePlan", seconds: 3, gesture: "admire" }, nods: { ...NODS, during: "talkToMando" } }));
    expect(play(opened(visuals, world("away", "groceryRun", { kimi: "makePlan" })), 60).map(({ name }) => name)).toContain("admires");
    // (He has gags of his own meanwhile, in his cloud.)
    expect(play(opened(visuals, world("away", "groceryRun", { kimi: "talkToMando" })), 60).filter(({ who }) => who === "kimi")).toEqual([]);
  }, 300_000);

  it("plays one over and over for the studio page, with a little of the action between", () => {
    const director = opened(withGags({ cheers: CHEERS, slumps: SLUMPS }, { nods: NODS }), { ...TV, pace: 0 });
    director.playGag("slumps");
    const all = play(director, 60);
    expect(new Set(all.map(({ name }) => name))).toEqual(new Set(["slumps"]));
    expect(all.length).toBeGreaterThan(3);
    // It starts with a little of the action, too.
    expect(all[0]!.from).toBeGreaterThanOrEqual(VISUALS.gags.between - 0.1);
    all.slice(1).forEach(({ from }, index) => expect(from - all[index]!.to).toBeGreaterThanOrEqual(VISUALS.gags.between - 0.1));
  }, 300_000);
});

describe("looking something up", () => {
  it("has gags of its own, not his other work's, and only while he sits back and reads", () => {
    const reading = fitting(VISUALS, "bedroom", "research", 0.4);
    expect(reading.length).toBeGreaterThanOrEqual(2);
    const work = fitting(VISUALS, "bedroom", "lateNightGrind", 0.4);
    for (const name of reading) expect(work, name).not.toContain(name);
    expect(fitting(VISUALS, "bedroom", "research", 0.05)).toEqual([]);
  });
});

describe("editing a video", () => {
  it("has the same gags as his other work at the desk", () => {
    const editing = fitting(VISUALS, "bedroom", "editVideo", 0.5);
    expect(editing).toEqual(fitting(VISUALS, "bedroom", "lateNightGrind", 0.5));
    expect(editing.length).toBeGreaterThan(0);
  });
});
