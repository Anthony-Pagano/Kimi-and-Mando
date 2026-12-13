// Kimi's free time with Mando home, played through the director on the real
// apartment: she has a life of her own while she has nothing to do, and drops
// it the moment there's something else.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { KIMI_GESTURE_PARTS, VISUALS, degrees, type KimiSpot, type Visuals } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";
import { addGesture, restingOffsets } from "./kimi-gestures";
import { createKimiSteering } from "./kimi-steer";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
const SLOW = 300_000;
const morning: WorldState = { ...mockStartState(Date.parse(VISUALS.mock.firstMidnight)), items: { phone: "withMando", controller: "livingArea" } };
const { time } = morning;
const apartment = createApartment(VISUALS);
const { freeTime, kimi, spots } = { freeTime: VISUALS.characters.kimi.freeTime, kimi: VISUALS.characters.kimi, spots: VISUALS.characters.kimiSpots as Readonly<Record<string, KimiSpot>> };
const NAMES = Object.keys(freeTime.pastimes);
/** Without the scenes of his cloud, which take longer to build than all the rest. */
const AT_HOME: Visuals = { ...VISUALS, cloud: { ...VISUALS.cloud, scenes: {} } };

interface Ask {
  readonly his?: MandoActionName | null;
  readonly room?: MandoLocation;
  readonly hers?: KimiActionName | null;
}
/** The world as a real game sends it: with nothing to do, she has no action at all. Time goes by as it really does. */
const world = ({ his = "scrollPhone", room = "bedroom", hers = null }: Ask = {}) => ({
  state: {
    ...morning,
    mando: { ...morning.mando, location: room, activity: his && { action: his, startedAt: time - HOUR, endsAt: time + 8 * HOUR } },
    kimi: { ...morning.kimi, activity: hers && { action: hers, startedAt: time, endsAt: time + HOUR, words: "…" } },
  } satisfies WorldState,
  log: [],
  pace: 1,
});
function opened(ask: Ask = {}, { visuals = AT_HOME, calm = false }: { visuals?: Visuals; calm?: boolean } = {}): Director {
  let seed = 7;
  const director = createDirector(apartment, visuals, { random: () => (seed = (seed * 16807) % 2147483647) / 2147483647, calm: () => calm });
  director.apply(world(ask));
  return director;
}
function run(director: Director, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += FRAME) {
    director.tick(FRAME);
    each?.();
  }
}
function seen(director: Director, seconds: number): { pastimes: Set<string>; gags: Set<string> } {
  const [pastimes, gags] = [new Set<string>(), new Set<string>()];
  run(director, seconds, () => {
    if (director.kimiPastime) pastimes.add(director.kimiPastime);
    if (director.gag?.who === "kimi") gags.add(director.gag.name);
  });
  return { pastimes, gags };
}
/** A page where she's at this one, and has been for a few seconds. */
function at(name: string): Director {
  const director = opened({ his: freeTime.pastimes[name]!.when === "asleep" ? "sleep" : "scrollPhone" });
  director.playPastime(name);
  run(director, 12);
  expect(director.kimiPastime).toBe(name);
  return director;
}
const toHim = (director: Director): number => director.kimi.root.position.distanceTo(director.mando.pieces.head!.getWorldPosition(new Vector3()));

describe("Kimi with nothing to do, and Mando home", () => {
  it("does all the things of her own, and the gags for waiting too, though the world keeps no action for it", () => {
    const { pastimes, gags } = seen(opened(), 900);
    expect(pastimes).toEqual(new Set(NAMES.filter((name) => freeTime.pastimes[name]!.when !== "asleep")));
    const forWaiting = Object.entries(VISUALS.gags.kimiHome).filter(([, { during }]) => during === "wait").map(([name]) => name);
    expect(gags.size).toBeGreaterThan(1);
    for (const gag of gags) expect(forWaiting).toContain(gag);
  }, SLOW);

  it("is quiet while he sleeps", () => {
    const { pastimes } = seen(opened({ his: "sleep" }), 600);
    expect(pastimes).toEqual(new Set(NAMES.filter((name) => freeTime.pastimes[name]!.when !== "awake")));
  }, SLOW);

  it("has none of it while she's busy, while he's out, or for someone who asked for less motion", () => {
    expect(seen(opened({ hers: "makePlan" }), 60).pastimes.size).toBe(0);
    expect(seen(opened({ his: "workShift", room: "away" }), 60).pastimes.size).toBe(0);
    expect(seen(opened({}, { calm: true }), 60).pastimes.size).toBe(0);
  }, SLOW);

  it("comes straight back to him when either of them says something, or she has something to say to him", () => {
    for (const call of [(director: Director) => director.hear("mando", 12), (director: Director) => director.hear("kimi", 12), (director: Director) => director.apply(world({ hers: "talkToMando" }))]) {
      const director = at("couchArm");
      expect(toHim(director)).toBeGreaterThan(2);
      call(director);
      run(director, 7);
      expect(director.kimiPastime).toBeNull();
      expect(toHim(director)).toBeLessThan(1.1);
    }
  }, SLOW);

  it("is beside him while there are words up to read, and goes off again after", () => {
    const director = at("couchArm");
    director.wordsUp(true);
    run(director, 30);
    expect(director.kimiPastime).toBeNull();
    expect(toHim(director)).toBeLessThan(1.1);
    director.wordsUp(false);
    run(director, 12);
    expect(director.kimiPastime).toBe("couchArm");
  }, SLOW);

  it("doesn't leave him while he's searching for what she hid: he may be about to catch her", () => {
    expect(seen(opened({ his: "searchForItem" }), 60).pastimes.size).toBe(0);
  }, SLOW);

  it("makes way when he comes to where she is", () => {
    const director = at("couchNap");
    director.apply(world({ his: "watchTv", room: "livingArea" }));
    run(director, 12);
    expect(director.kimiPastime).not.toBe("couchNap");
  }, SLOW);

  it("sits and lies on things, not in them or above them", () => {
    const steering = createKimiSteering(apartment, VISUALS);
    for (const [name, { stage }] of Object.entries(freeTime.pastimes)) {
      if (stage.gesture !== "sitsAbout" && stage.gesture !== "curlsUp") continue;
      const spot = spots[stage.at]!;
      const up = VISUALS.apartment.floorThickness + spot.up!;
      const under = steering.under(new Vector3(spot.at[0], up + 0.3, spot.at[1]));
      expect(Math.abs(up - under), `${name}: ${(up - under).toFixed(3)} m above it`).toBeLessThan(0.08);
    }
  });

  it("goes through nothing before the window", () => {
    const steering = createKimiSteering(apartment, VISUALS);
    const { stage, stays } = freeTime.pastimes.window!;
    const spot = spots[stage.at]!;
    const angle = degrees(spot.facing!);
    for (let t = 0; t < stays[1]; t += FRAME) {
      const add = restingOffsets();
      addGesture(add, kimi.gestures[stage.gesture], t, 1);
      const point = new Vector3(spot.at[0] + Math.cos(angle) * add.side, VISUALS.apartment.floorThickness + spot.up! + add.up, spot.at[1] - Math.sin(angle) * add.side);
      expect(steering.free(point), `${t.toFixed(2)} s in`).toBe(true);
    }
  });

  it("never jumps from one place to another", () => {
    const director = opened();
    const before = director.kimi.root.position.clone();
    run(director, 300, () => {
      const { position } = director.kimi.root;
      expect(position.distanceTo(before)).toBeLessThan(0.15);
      before.copy(position);
    });
  }, SLOW);

  it("ends its big moves as it began them", () => {
    for (const { stage, needsRoom } of Object.values(freeTime.pastimes)) {
      if (needsRoom === undefined) continue;
      const add = restingOffsets();
      addGesture(add, kimi.gestures[stage.gesture], stage.lingers![0], 1);
      for (const part of KIMI_GESTURE_PARTS) expect(Math.abs(add[part]), `${stage.gesture} ${part}`).toBeLessThan(0.02);
    }
  });
});
