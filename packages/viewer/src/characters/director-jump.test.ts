// Jumping to another moment (looking back, or back to now): everything has to
// look as it does on a page that has just been opened there, whatever was
// going on before. So these tests hold the director that jumped against a new
// one given the same update.

import type { KimiActionName, MandoActionName, MandoLocation, WorldEvent, WorldState } from "@kimi-mando/shared";
import { Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { EFFECT_NAMES, VISUALS } from "../config/visuals";
import type { Jump, WorldUpdate } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const MIN = 60_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const T = morning.time;
const base: WorldState = { ...morning, items: { controller: "livingArea", phone: "withMando" } };
const PAST: Jump = { to: "past", turn: null };

interface Doing {
  readonly room: MandoLocation;
  readonly action: MandoActionName | null;
  readonly kimi?: KimiActionName;
  /** How long his action takes, and how far into it this is, in minutes. */
  readonly minutes?: number;
  readonly into?: number;
}

/** The world with them at something, `minutes` after the start. */
function worldAt(at: number, { room, action, kimi, minutes = 60, into = 0 }: Doing): WorldState {
  const time = T + at * MIN;
  const startedAt = time - into * MIN;
  return {
    ...base,
    time,
    mando: { ...base.mando, location: room, activity: action && { action, startedAt, endsAt: startedAt + minutes * MIN } },
    kimi: { ...base.kimi, activity: kimi ? { action: kimi, startedAt, endsAt: startedAt + minutes * MIN, words: "" } : null },
  };
}
const live = (state: WorldState, log: WorldEvent[] = []): WorldUpdate => ({ state, log: log.map((event) => ({ kind: "event", event })), pace: 1 });
const jumpTo = (state: WorldState): WorldUpdate => ({ state, log: [], backlog: [], pace: 0, jump: PAST });

/** A director in a home of its own (they'd fight over the furniture otherwise). */
function make() {
  const apartment = createApartment(VISUALS);
  // Always the same number: where Kimi wanders to and how particles drift then never differ.
  const director = createDirector(apartment, VISUALS, { random: () => 0.5 });
  return { apartment, director };
}
type Stage = ReturnType<typeof make>;
function run(director: Director, seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 30) director.tick(1 / 30);
}

const round = (value: number): number => Math.round(value * 20) / 20 + 0;
const placeOf = (object: Object3D): number[] => object.getWorldPosition(new Vector3()).toArray().map(round);
/** Whether it and everything it's in shows. */
const shows = (object: Object3D): boolean => object.visible && (object.parent === null || shows(object.parent));

/** Everything named that shows, on them and in the home, apart from the particles. */
function showing({ apartment, director }: Stage): string[] {
  const seen = new Set<string>();
  for (const root of [apartment.group, director.group]) {
    root.traverse((each) => {
      const particle = each.parent && (EFFECT_NAMES as readonly string[]).includes(each.parent.name);
      if (each.name && !particle && shows(each)) seen.add(`${each.parent?.name}/${each.name}`);
    });
  }
  return [...seen].sort();
}

/** Everything named that shows in his cloud. */
function inCloud({ cloud }: Director): string[] {
  const seen: string[] = [];
  if (cloud.there) cloud.scene.traverse((each) => void (each.name && shows(each) && seen.push(each.name)));
  return seen.sort();
}

/** What an audience could tell apart: where they are and face, what he plays, and everything that shows. */
function look(stage: Stage) {
  const { director, apartment } = stage;
  const turned = (object: Object3D): number[] => [Math.cos(object.rotation.y), Math.sin(object.rotation.y)].map(round);
  return {
    time: director.time,
    room: director.mandoAt,
    clip: director.mandoClip,
    mando: { in: director.mando.root.visible, at: placeOf(director.mando.root), high: round(director.mando.pieces.body!.position.y), faces: turned(director.mando.root) },
    kimi: { at: placeOf(director.kimi.root), faces: turned(director.kimi.root) },
    door: turned(director.frontDoor),
    lights: Object.entries(apartment.lights).map(([name, light]) => [name, round(light.intensity)]),
    showing: showing(stage),
    gag: director.gag,
    cloud: { there: director.cloud.there, gags: director.cloud.there ? director.cloud.gags : [], things: inCloud(director) },
  };
}
/** The particles out right now that only come out once. */
function bursts({ director }: Stage): string[] {
  const out: string[] = [];
  for (const name of EFFECT_NAMES) {
    const spec = VISUALS.effects[name] as { burst?: number };
    const set = director.group.getObjectByName(name);
    if (spec.burst && set?.children.some((each) => each.visible)) out.push(name);
  }
  return out;
}

const gaming: Doing = { room: "livingArea", action: "gamingMarathon", into: 10 };
const cooking: Doing = { room: "kitchen", action: "cookMeal", kimi: "talkToMando", into: 10 };
const showering: Doing = { room: "bathroom", action: "shower", into: 5 };
const asleep: Doing = { room: "bedroom", action: "sleep", kimi: "tidyApartment", minutes: 480, into: 100 };
const away: Doing = { room: "away", action: "workShift", minutes: 240, into: 60 };
const searching: Doing = { room: "livingArea", action: "searchForItem", into: 10 };

const shopping: Doing = { room: "away", action: "groceryRun", minutes: 120, into: 30 };
/** Waits until one of his (or hers) comes round, and plays a second of it. */
function inGag(director: Director, who: "mando" | "kimi"): void {
  for (let t = 0; t < 90 && !(director.gag?.who === who && director.gag.seconds > 1); t += 1 / 30) director.tick(1 / 30);
  expect(director.gag?.who).toBe(who);
}

/** Ways to have got somewhere before the jump, each with something still going on. */
const BEFORE: Record<string, (director: Director) => void> = {
  "walking to the couch": (director) => {
    director.apply(live(worldAt(0, cooking)));
    run(director, 2);
    director.apply(live(worldAt(5, gaming)));
    run(director, 1);
  },
  "in the shower": (director) => {
    director.apply(live(worldAt(0, showering)));
    run(director, 4);
  },
  "holding up what he has just found": (director) => {
    director.apply(live(worldAt(0, searching)));
    run(director, 4);
    director.apply(live(worldAt(5, { room: "livingArea", action: null }), [{ type: "itemFound", at: T, item: "controller", searching: true, caughtKimi: true }]));
    run(director, 1);
  },
  "away, with Kimi home alone": (director) => {
    director.apply(live(worldAt(0, away)));
    run(director, 6);
  },
  "a gag of his at the stove": (director) => {
    director.apply(live(worldAt(0, { ...cooking, kimi: undefined })));
    inGag(director, "mando");
  },
  "a gag of hers while he's out": (director) => {
    director.apply(live(worldAt(0, away)));
    inGag(director, "kimi");
  },
  "his cloud at the supermarket": (director) => {
    director.apply(live(worldAt(0, shopping)));
    run(director, 4);
  },
  "coming in at the door": (director) => {
    director.apply(live(worldAt(0, away)));
    run(director, 2);
    director.apply(live(worldAt(5, gaming)));
    run(director, 1);
  },
  "asleep, while she cleans": (director) => {
    director.apply(live(worldAt(0, asleep)));
    run(director, 4);
  },
};

const TO: Record<string, Doing> = { gaming, cooking, showering, asleep, away, "doing nothing": { room: "kitchen", action: null } };

/** How each of them looks on a page opened there: straight after, and a second on. */
const opened = new Map(
  Object.entries(TO).map(([to, doing]) => {
    const fresh = make();
    fresh.director.apply(jumpTo(worldAt(-120, doing)));
    const first = look(fresh);
    run(fresh.director, 1);
    return [to, { first, clip: fresh.director.mandoClip, at: placeOf(fresh.director.mando.root), hers: placeOf(fresh.director.kimi.root) }];
  }),
);

describe("a jump to another moment", () => {
  for (const [from, setUp] of Object.entries(BEFORE)) {
    it(`leaves nothing of ${from}`, () => {
      const jumped = make();
      setUp(jumped.director);
      for (const [to, doing] of Object.entries(TO)) {
        jumped.director.apply(jumpTo(worldAt(-120, doing)));
        expect(look(jumped), `to ${to}`).toEqual(opened.get(to)!.first);
        expect(bursts(jumped), `to ${to}`).toEqual([]);
        // And on from there it goes the same way.
        run(jumped.director, 1);
        expect(jumped.director.mandoClip, `after ${to}`).toBe(opened.get(to)!.clip);
        expect(placeOf(jumped.director.mando.root), `after ${to}`).toEqual(opened.get(to)!.at);
        expect(placeOf(jumped.director.kimi.root), `after ${to}`).toEqual(opened.get(to)!.hers);
      }
    });
  }

  it("looks at once as a page does that was opened there the usual way, a few seconds on", () => {
    const { seconds } = VISUALS.lookBack.settles;
    for (const [to, doing] of Object.entries(TO)) {
      const usual = make();
      usual.director.apply({ state: worldAt(-120, doing), log: [], backlog: [], pace: 0 });
      run(usual.director, seconds);
      // Her hovering and wandering are a matter of the exact second.
      const { kimi: _, ...rest } = look(usual);
      expect(opened.get(to)!.first, to).toMatchObject(rest);
    }
  });

  it("has both of them in their places at once, looking settled: nobody walks there", () => {
    const { director } = make();
    BEFORE["walking to the couch"]!(director);
    director.apply(jumpTo(worldAt(-60, asleep)));
    const before = placeOf(director.mando.root);
    const [x, z] = VISUALS.characters.spots.bed.at;
    expect([before[0], before[2]]).toEqual([round(x), round(z)]);
    run(director, 2);
    expect(placeOf(director.mando.root)).toEqual(before);
  });

  it("stands still at that moment's time, also within the action he's at", () => {
    const { director } = make();
    const during = (into: number) => jumpTo(worldAt(into, { ...gaming, into }));
    director.apply(live(worldAt(30, { ...gaming, into: 30 })));
    run(director, 2);
    for (const into of [10, 40, 20]) {
      director.apply(during(into));
      expect(director.time).toBe(T + into * MIN);
      run(director, 3);
      expect(director.time).toBe(T + into * MIN);
    }
  });

  it("back to now, time runs on from now, with nothing of the settling in it", () => {
    const { director } = make();
    director.apply(jumpTo(worldAt(-60, asleep)));
    director.apply({ ...live(worldAt(0, gaming)), backlog: [], ago: 2 * MIN, jump: { to: "now" } });
    expect(director.time).toBeCloseTo(T + 2 * MIN, -1);
    run(director, 1);
    expect(director.time! - (T + 2 * MIN)).toBeGreaterThan(900);
    expect(director.time! - (T + 2 * MIN)).toBeLessThan(1200);
  });

  it("takes the line he was listening to with it", () => {
    const { director } = make();
    director.apply(live(worldAt(0, gaming)));
    run(director, 1);
    director.hear("kimi", 60, "talkToMando");
    run(director, 1);
    const fresh = make();
    const update = jumpTo(worldAt(-60, gaming));
    director.apply(update);
    fresh.director.apply(update);
    const head = (each: Director) => each.mando.pieces.head!.getWorldDirection(new Vector3()).toArray().map(round);
    expect(head(director)).toEqual(head(fresh.director));
  });
});
