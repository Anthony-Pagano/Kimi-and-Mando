// Kimi finding her way: flown between all her spots and his, through the
// real apartment, and measured against everything solid in it.

import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Box3, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees, type KimiLook, type KimiSpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment, type Apartment } from "../scene/apartment";
import { createDirector } from "./director";
import { createKimiFlight, type KimiView } from "./kimi-flight";
import { liftFor } from "./mando-clips";
import { createKimi } from "./models";

const FRAME = 1 / 30;
const floor = VISUALS.apartment.floorThickness;
const { kimiSpots, spots, mando: mandoConfig } = VISUALS.characters;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

/** Her body and head, without her wings' tips and her tail, as a box round where her feet are. */
const herself = (feet: Vector3): Box3 => new Box3(new Vector3(-0.1, 0.03, -0.1).add(feet), new Vector3(0.1, 0.4, 0.1).add(feet));

/** Everything solid, by name, as it stands right now: each part of the furniture, the walls, and the doors. */
function solids(apartment: Apartment): [string, Box3][] {
  apartment.group.updateMatrixWorld(true);
  const all: [string, Object3D][] = [];
  for (const [name, piece] of Object.entries(apartment.furniture)) {
    if (name === "rug") continue;
    piece.children.forEach((part) => part.type === "Mesh" && all.push([name, part]));
  }
  all.push(["fridge door", apartment.pieces["fridge.door"]!]);
  for (const wall of apartment.walls.children) for (const part of wall.children) all.push(["wall", part]);
  return all.map(([name, object]) => [name, new Box3().setFromObject(object)]);
}

/** Where he is at one of his spots: his feet, and the middle of his head (see staging.test.ts). */
function himAt(name: keyof typeof spots): { head: Vector3; feet: Vector3; box: Box3 } {
  const spot = spots[name]!;
  const tall = mandoConfig.model.children!.find((piece) => piece.name === "head")!.pivot[1] + mandoConfig.headMiddle;
  const angle = degrees(spot.facing);
  const up = floor + liftFor(spot.pose, spot.seat ?? 0, VISUALS);
  const feet = new Vector3(spot.at[0], up, spot.at[1]);
  const head = spot.pose === "lie" ? new Vector3(spot.at[0] - Math.sin(angle) * tall, up, spot.at[1] - Math.cos(angle) * tall) : new Vector3(spot.at[0], up + tall, spot.at[1]);
  return { head, feet, box: new Box3().setFromCenterAndSize(head, new Vector3(0.44, 0.44, 0.44)) };
}

/** Her flying on her own: `go` sends her somewhere and says how long it took and what she went through on the way. */
function flyer(doors: { front: number; fridge: number }) {
  const apartment = createApartment(VISUALS);
  apartment.furniture.frontDoor!.rotation.y = degrees(doors.front);
  apartment.pieces["fridge.door"]!.rotation.y = degrees(doors.fridge);
  const things = solids(apartment);
  // Her waiting is sent to whichever place we like.
  const looks = { ...VISUALS.characters.kimi.looks } as Record<string, KimiLook>;
  const visuals = { ...VISUALS, characters: { ...VISUALS.characters, kimi: { ...VISUALS.characters.kimi, looks } } } as typeof VISUALS;
  const kimi = createKimi(visuals);
  const flight = createKimiFlight(kimi, apartment, visuals, () => 0.5);
  let trip = 0;
  return {
    go(to: KimiSpotName | "mando", him: keyof typeof spots) {
      looks.wait = { stages: [{ from: 0, at: to, gesture: "none" }] };
      trip += 1;
      const { head, feet, box } = himAt(him);
      const view: KimiView = {
        world: { ...start, kimi: { ...start.kimi, activity: { action: "wait", startedAt: trip, endsAt: trip + 10, words: "" } } },
        time: trip,
        mando: { home: true, inSight: true, head, feet, pose: spots[him]!.pose, facing: 0, onCouch: false },
        lying: { phone: true, controller: true },
        speaker: null,
      };
      const path: Vector3[] = [kimi.root.position.clone()];
      let still = 0;
      while (still < 5 && path.length < 400) {
        flight.update(FRAME, view);
        const now = kimi.root.position.clone();
        still = now.distanceTo(path.at(-1)!) < 0.002 ? still + 1 : 0;
        path.push(now);
      }
      // What she's right up against where she sets off or ends up doesn't count: her work is there.
      const ends = [path[0]!, path.at(-1)!].map(herself);
      const through: Record<string, number> = {};
      for (const [name, thing] of [...things, ["him", box] as const]) {
        if (ends.some((end) => end.intersectsBox(thing))) continue;
        const hits = path.filter((feetAt) => herself(feetAt).intersectsBox(thing)).length;
        if (hits > 0) through[name] = Math.max(through[name] ?? 0, hits * FRAME);
      }
      return { seconds: path.length * FRAME, through, end: path.at(-1)! };
    },
  };
}

describe("Kimi finding her way", () => {
  const hers = Object.keys(kimiSpots) as KimiSpotName[];
  const his = Object.keys(spots) as (keyof typeof spots)[];
  const { openAngle } = VISUALS.characters.frontDoor;

  const fridgeAngle = VISUALS.apartment.furniture.find(({ name }) => name === "fridge")!.pieces!.find(({ name }) => name === "door")!.openAngle!;
  for (const [doors, angles, beside] of [["shut", { front: 0, fridge: 0 }, []], ["open", { front: openAngle, fridge: fridgeAngle }, his]] as const) {
    it(`goes through nothing between any of her spots${beside.length ? ", and beside him at any of his" : ""}, with the doors ${doors}`, () => {
      const her = flyer(angles);
      const bad: string[] = [];
      const check = (trip: string, { seconds, through }: ReturnType<typeof her.go>): void => {
        for (const [thing, time] of Object.entries(through)) bad.push(`${trip}: ${thing} ${time.toFixed(2)} s`);
        // The whole length of the home takes her about 8 seconds.
        if (seconds > 10) bad.push(`${trip}: took ${seconds.toFixed(1)} s`);
      };
      her.go(hers[0]!, his[0]!);
      for (const from of hers) {
        for (const to of hers) {
          if (from === to) continue;
          her.go(from, "bathroomIdle");
          check(`${from} to ${to}`, her.go(to, "bathroomIdle"));
        }
        for (const him of beside) {
          her.go(from, him);
          check(`${from} to him at ${him}`, her.go("mando", him));
          check(`him at ${him} to ${from}`, her.go(from, him));
        }
      }
      expect(bad).toEqual([]);
    }, 60_000);
  }
});

describe("Kimi beside him as he comes and goes", () => {
  const world = (location: MandoLocation, action: MandoActionName | null): WorldState => ({
    ...start,
    mando: { ...start.mando, location, activity: action && { action, startedAt: action.length, endsAt: action.length + 1 } },
  });

  it("stays clear of the doors, the furniture and his head", () => {
    const bad: string[] = [];
    const trips: [MandoLocation, MandoActionName | null][] = [
      ["livingArea", "watchTv"],
      ["kitchen", "cookMeal"],
      ["kitchen", "eatFromFridge"],
      ["bedroom", "filmContent"],
      ["bedroom", "sleep"],
      ["bathroom", "shower"],
      ["livingArea", null],
      ["kitchen", "doDishes"],
      ["kitchen", "scrollPhone"],
      ["bathroom", "scrollPhone"],
    ];
    for (const [room, action] of trips) {
      const apartment = createApartment(VISUALS);
      const director = createDirector(apartment, VISUALS, { random: () => 0.5 });
      const watch = (trip: string, seconds: number): void => {
        const through: Record<string, number> = {};
        for (let t = 0; t < seconds; t += FRAME) {
          director.tick(FRAME);
          director.mando.root.updateMatrixWorld(true);
          const head = director.mando.pieces.head!.localToWorld(new Vector3(0, mandoConfig.headMiddle, 0));
          const things = solids(apartment);
          if (director.mando.root.visible) things.push(["him", new Box3().setFromCenterAndSize(head, new Vector3(0.44, 0.44, 0.44))]);
          const her = herself(director.kimi.root.position);
          for (const name of new Set(things.filter(([, thing]) => thing.intersectsBox(her)).map(([name]) => name))) through[name] = (through[name] ?? 0) + FRAME;
        }
        for (const [thing, time] of Object.entries(through)) bad.push(`${trip}, ${room} ${action}: ${thing} ${time.toFixed(2)} s`);
      };
      director.apply({ state: world("away", "workShift"), log: [], pace: 0 });
      watch("away", 6);
      director.apply({ state: world(room, action), log: [], pace: 0 });
      watch("home", 22);
      director.apply({ state: world("livingArea", "gamingMarathon"), log: [], pace: 0 });
      watch("to the couch", 18);
      director.apply({ state: world(room, action), log: [], pace: 0 });
      watch("back", 18);
      director.apply({ state: world("away", "workShift"), log: [], pace: 0 });
      watch("off", 20);
    }
    expect(bad).toEqual([]);
  }, 60_000);
});
