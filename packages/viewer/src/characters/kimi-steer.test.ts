// Kimi finding her way: flown straight at everything solid in the real
// apartment, on the trips that are hardest to fly, and beside him as he
// comes and goes; and measured against all of it on the way.

import type { MandoActionName, MandoLocation } from "@kimi-mando/shared";
import { Box3, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees, type KimiLook, type KimiSpot, type KimiSpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment, type Apartment } from "../scene/apartment";
import { createStage } from "../scene/create-stage";
import { besideHim } from "./beside-him";
import { createDirector } from "./director";
import { createKimiFlight, type KimiView } from "./kimi-flight";
import { createKimiSteering } from "./kimi-steer";
import { liftFor } from "./mando-clips";
import { createKimi } from "./models";

const FRAME = 1 / 30;
const floor = VISUALS.apartment.floorThickness;
const { kimiSpots, spots, mando: mandoConfig } = VISUALS.characters;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

/** Her body and head, without her wings' tips and her tail, as a box round where her feet are. */
const herself = (feet: Vector3): Box3 => new Box3(new Vector3(-0.1, 0.03, -0.1).add(feet), new Vector3(0.1, 0.4, 0.1).add(feet));

type Thing = [name: string, box: Box3];
/** Everything solid that never moves, by name: each part of the furniture, and the walls. And the doors, as they stand right now. */
function solids(apartment: Apartment): { still: Thing[]; doors: () => Thing[] } {
  apartment.group.updateMatrixWorld(true);
  const boxes = (all: [string, Object3D][]): Thing[] => all.map(([name, object]) => [name, new Box3().setFromObject(object)]);
  const still: [string, Object3D][] = [];
  for (const [name, piece] of Object.entries(apartment.furniture)) {
    if (name !== "rug" && name !== "frontDoor") piece.children.forEach((part) => part.type === "Mesh" && still.push([name, part]));
  }
  apartment.walls.children.flatMap((wall) => wall.children).forEach((part, index) => still.push([`wall ${index}`, part]));
  return { still: boxes(still), doors: () => boxes([["front door", apartment.furniture.frontDoor!], ["fridge door", apartment.pieces["fridge.door"]!]]) };
}

/** The size of his head. */
const HEAD = new Vector3(0.44, 0.44, 0.44);

/** Where he is at one of his spots: his feet, and the middle of his head (see staging.test.ts). */
function himAt(name: keyof typeof spots): { head: Vector3; feet: Vector3; box: Box3 } {
  const spot = spots[name]!;
  const tall = mandoConfig.model.children!.find((piece) => piece.name === "head")!.pivot[1] + mandoConfig.headMiddle;
  const angle = degrees(spot.facing);
  const up = floor + liftFor(spot.pose, spot.seat ?? 0, VISUALS);
  const feet = new Vector3(spot.at[0], up, spot.at[1]);
  const head = spot.pose === "lie" ? new Vector3(spot.at[0] - Math.sin(angle) * tall, up, spot.at[1] - Math.cos(angle) * tall) : new Vector3(spot.at[0], up + tall, spot.at[1]);
  return { head, feet, box: new Box3().setFromCenterAndSize(head, HEAD) };
}

/** Somewhere she can be sent: one of her spots, beside him, or any point (where her feet go). */
type Place = KimiSpotName | "mando" | Vector3;

// One home for all of it: building one takes a while.
const apartment = createApartment(VISUALS);
const solid = solids(apartment);
const fridgeAngle = VISUALS.apartment.furniture.find(({ name }) => name === "fridge")!.pieces!.find(({ name }) => name === "door")!.openAngle!;
const DOORS = { shut: [0, 0], open: [VISUALS.characters.frontDoor.openAngle, fridgeAngle] } as const;
/** Shuts or opens the front door and the fridge's. Returns everything solid as it stands then. */
function setDoors(state: keyof typeof DOORS): Thing[] {
  apartment.furniture.frontDoor!.rotation.y = degrees(DOORS[state][0]);
  apartment.pieces["fridge.door"]!.rotation.y = degrees(DOORS[state][1]);
  return [...solid.still, ...solid.doors()];
}

/** Her flying on her own: `go` flies her from one place to another, and says what she went through on the way. */
const her = (() => {
  // Her waiting is sent to whichever place we like, and one of her spots is moved to whichever point.
  const looks = { ...VISUALS.characters.kimi.looks } as Record<string, KimiLook>;
  const movedSpots = { ...kimiSpots } as Record<string, KimiSpot>;
  // She never gives up on finding a way round (kimi-stuck.test.ts), so here it's the way she finds that has to get her there.
  const steering = { ...VISUALS.characters.kimi.steering, stuck: { after: Infinity, within: 0 } };
  const visuals = besideHim({ ...VISUALS, characters: { ...VISUALS.characters, kimiSpots: movedSpots, kimi: { ...VISUALS.characters.kimi, looks, steering } } } as typeof VISUALS);
  const kimi = createKimi(visuals);
  const flight = createKimiFlight(kimi, apartment, visuals, () => 0.5);
  let trip = 0;
  return {
    go(from: KimiSpotName | Vector3 | null, to: Place, him: keyof typeof spots, things: readonly Thing[]): string[] {
      // Left out: from wherever she is.
      if (from instanceof Vector3) kimi.root.position.copy(from);
      else if (from !== null) kimi.root.position.set(kimiSpots[from].at[0], floor + (kimiSpots[from].up ?? VISUALS.characters.kimi.flyHeight), kimiSpots[from].at[1]);
      movedSpots.camera = to instanceof Vector3 ? { room: "livingArea", at: [to.x, to.z], up: to.y - floor } : kimiSpots.camera;
      looks.wait = { stages: [{ from: 0, at: to instanceof Vector3 ? "camera" : to, gesture: "none" }] };
      trip += 1;
      const { head, feet, box } = himAt(him);
      const view: KimiView = {
        world: { ...start, kimi: { ...start.kimi, activity: { action: "wait", startedAt: trip, endsAt: trip + 10, words: "" } } },
        time: trip,
        mando: { home: true, inSight: true, head, feet, pose: spots[him]!.pose, facing: 0, onFoot: false, onCouch: false, backIn: Infinity, talking: false },
        lying: { phone: true, controller: true },
        found: null,
        speaker: null,
        mood: "calm",
      };
      const path: Box3[] = [herself(kimi.root.position)];
      const before = new Vector3();
      let still = 0;
      while (still < 5 && path.length < 400) {
        before.copy(kimi.root.position);
        flight.update(FRAME, view);
        still = kimi.root.position.distanceTo(before) < 0.002 ? still + 1 : 0;
        path.push(herself(kimi.root.position));
      }
      // What she's right up against where she sets off or ends up doesn't count: her work is there.
      const ends = [path[0]!, path.at(-1)!];
      const through = [...things, ["him", box] as const]
        .filter(([, thing]) => !ends.some((end) => end.intersectsBox(thing)) && path.some((her) => her.intersectsBox(thing)))
        .map(([name]) => name);
      if (!flight.there) through.push("never got there");
      // The whole length of the home takes her about 8 seconds.
      return path.length * FRAME > 10 ? [...through, "too long on the way"] : through;
    },
  };
})();
// The first time, she's put straight in place, wherever she was.
her.go(null, "coffeeTable", "toilet", []);

describe("Kimi finding her way", () => {
  /**
   * Sends her straight through a box, from half a metre before it to half a
   * metre behind, both ways across the floor: through its middle, or nearer
   * an end if something else is in the way there.
   */
  function across(box: Box3, things: readonly Thing[]): { sides: number; through: string[] } {
    // From or to the inside of something, or under it, is no trip.
    const inside = (end: Vector3): boolean => things.some(([, { min, max }]) => herself(end).intersectsBox(new Box3(min.clone().setY(0), max)));
    const through: string[] = [];
    let sides = 0;
    for (const [axis, along] of [["x", "z"], ["z", "x"]] as const) {
      for (const share of [0.5, 0.2, 0.8]) {
        const [from, to] = [box.getCenter(new Vector3()), box.getCenter(new Vector3())];
        from[along] = to[along] = box.min[along] + (box.max[along] - box.min[along]) * share;
        from[axis] = box.min[axis] - 0.5;
        to[axis] = box.max[axis] + 0.5;
        if (inside(from) || inside(to)) continue;
        sides += 1;
        through.push(...her.go(from, to, "toilet", things));
        break;
      }
    }
    return { sides, through };
  }

  it("goes round or over every piece of furniture, every wall and both doors, shut or open", () => {
    for (const state of ["shut", "open"] as const) {
      const things = setDoors(state);
      const whole = new Map<string, Box3>();
      for (const [name, box] of things) whole.set(name, (whole.get(name) ?? new Box3()).union(box));
      for (const [name, box] of whole) {
        // Everything else stands the same, whatever the doors do.
        if (state === "open" && !name.endsWith("door")) continue;
        const { sides, through } = across(box, things);
        expect(through, `${name}, doors ${state}`).toEqual([]);
        expect(sides, `${name}, doors ${state}: ways through it`).toBeGreaterThan(0);
      }
    }
  });

  it("goes round him, and through nothing on the trips that went wrong before, the doors open", () => {
    const things = setDoors("open");
    const trips: [KimiSpotName, Exclude<Place, Vector3>, keyof typeof spots][] = [
      // Past him standing, sitting and lying.
      ["coffeeTable", "mando", "livingFilm"],
      ["couchCushions", "mando", "couch"],
      ["nightstand", "pastPillow", "bed"],
      ["desk", "ringSide", "deskStool"],
      // She's sent to where he stands.
      ["byFrontDoor", "fridge", "fridge"],
      // The TV, the fridge's door, the shower and the ring light.
      ["kitchenTable", "mando", "boxPile"],
      ["fridge", "nightstand", "bathroomIdle"],
      ["camera", "mando", "shower"],
      ["desk", "cameraBack", "bathroomIdle"],
    ];
    for (const [from, to, him] of trips) {
      expect(her.go(from, to, him, things), `${from} to ${to}, him at ${him}`).toEqual([]);
      expect(her.go(null, from, him, things), `${to} back to ${from}, him at ${him}`).toEqual([]);
    }
  });
});

describe("Kimi getting there", () => {
  const { rounds, flyHeight } = VISUALS.characters.kimi;
  const tidying = rounds.places.map(([x, z]) => new Vector3(x, floor + rounds.up, z));
  const bathroom = VISUALS.apartment.rooms.bathroom;

  it("gets from tidying in the bathroom to her work in the bedroom, and back", () => {
    const things = setDoors("shut");
    const low = tidying.filter(({ x, z }) => x < bathroom.x[1] && z > bathroom.z[0]);
    expect(low).toHaveLength(2);
    for (const from of low) {
      for (const to of ["desk", "clothes", "camera", "pastPillow", "ringSide"] as const) {
        const way = `between ${from.toArray().join(", ")} and ${to}`;
        expect(her.go(from, to, "kitchenStool", things), way).toEqual([]);
        expect(her.go(to, from, "kitchenStool", things), `${way}, back`).toEqual([]);
      }
    }
  });

  it("gets to the fridge and to him while he stands by its open door", () => {
    const things = setDoors("open");
    for (const [from, to, him] of [["ringSide", "fridge", "kitchenIdle"], ["nightstand", "mando", "fridge"], ["desk", "mando", "kitchenIdle"], ["kitchenTable", "fridge", "shower"]] as const) {
      expect(her.go(from, to, him, things), `${from} to ${to}, him at ${him}`).not.toContain("never got there");
    }
  });

  it("gets from anywhere to anywhere, wherever he is and however the doors stand", () => {
    // The same made-up trips every time.
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = <T>(all: readonly T[]): T => all[Math.floor(random() * all.length)]!;
    const places = [
      ...(Object.values(kimiSpots) as KimiSpot[]).map(({ at, up = flyHeight }) => new Vector3(at[0], floor + up, at[1])),
      ...tidying,
    ];
    const never: string[] = [];
    for (let trip = 0; trip < 400; trip++) {
      const doors = pick(["shut", "open"] as const);
      setDoors(doors);
      const [from, to, him] = [pick(places).clone(), pick(places), pick(Object.keys(spots) as (keyof typeof spots)[])];
      // Not always right from the spot: she bobs and fidgets about it, or is sent off on her way to it.
      from.x += (random() - 0.5) * 0.3;
      from.y += random() * 0.1;
      from.z += (random() - 0.5) * 0.3;
      const what = her.go(from, random() < 0.2 ? "mando" : to, him, []);
      if (what.length > 0) never.push(`${from.toArray().map((each) => each.toFixed(2)).join(", ")} to ${to.toArray().join(", ")}, him at ${him}, doors ${doors}: ${what.join()}`);
    }
    expect(never).toEqual([]);
  });
});

describe("Kimi right beside a door", () => {
  it("is moved out of its way once, and not held there", () => {
    setDoors("shut");
    const steering = createKimiSteering(apartment, VISUALS);
    steering.look(null);
    // Just left of the fridge's door.
    const point = new Vector3(4.15, 1.37, -2.99);
    expect(steering.dodge(point)).toBe(true);
    expect(steering.dodge(point)).toBe(false);
  });
});

// With no time to lose (a second for each action), he hurries.
describe.each([["at his ease", 0], ["in a hurry", 1]])("Kimi beside him as he comes and goes, %s", (_, pace) => {
  it("stays clear of the doors, the furniture and his head", () => {
    setDoors("shut");
    // Mid-swing, a box round a door is mostly air: each is measured shut, and she's turned into its place instead.
    const leaves = Object.entries({ "front door": apartment.furniture.frontDoor!, "fridge door": apartment.pieces["fridge.door"]! }).map(([name, leaf]) => {
      const shut = new Box3().setFromObject(leaf).applyMatrix4(leaf.matrixWorld.clone().invert());
      return {
        name,
        touches: (box: Box3) => {
          leaf.updateWorldMatrix(true, false);
          return box.clone().applyMatrix4(leaf.matrixWorld.clone().invert()).intersectsBox(shut);
        },
      };
    });
    const director = createDirector(apartment, besideHim(VISUALS), { random: () => 0.5 });
    const day: [MandoLocation, MandoActionName, seconds: number][] = [
      ["away", "workShift", 1],
      // In through the front door, to the fridge and on to the stool.
      ["kitchen", "eatFromFridge", 15],
      // By the fridge again, to the stove, and out through the front door.
      ["kitchen", "cookMeal", 8],
      ["away", "workShift", 13],
    ];
    const through = new Set<string>();
    day.forEach(([location, action, seconds], index) => {
      director.apply({ state: { ...start, mando: { ...start.mando, location, activity: { action, startedAt: index, endsAt: index + 1000 } } }, log: [], pace });
      for (let t = 0; t < seconds; t += FRAME) {
        director.tick(FRAME);
        const her = herself(director.kimi.root.position);
        for (const [name, box] of solid.still) if (box.intersectsBox(her)) through.add(`${location} ${action}: ${name}`);
        for (const { name, touches } of leaves) if (touches(her)) through.add(`${location} ${action}: ${name}`);
        if (!director.mando.root.visible) continue;
        const head = director.mando.pieces.head!.localToWorld(new Vector3(0, mandoConfig.headMiddle, 0));
        if (new Box3().setFromCenterAndSize(head, HEAD).intersectsBox(her)) through.add(`${location} ${action}: him`);
      }
    });
    expect([...through]).toEqual([]);
    expect(director.mando.root.visible, "he got out").toBe(false);
  });

  it("stays level beside him as he leans over his phone", () => {
    setDoors("shut");
    const steer = createKimiSteering(apartment, VISUALS);
    // Out on clear floor, his head 12 cm nearer her than his feet.
    const feet = new Vector3(2.7, 0.6, 1.1);
    const head = feet.clone().add(new Vector3(0.12, 0.62, 0));
    steer.look({ head, feet });
    const place = head.clone().add(new Vector3(0.36, 0, 0));
    steer.clear(place);
    expect(place.y).toBe(head.y);
  });

  it("keeps out of his head as he walks between his spots, whatever he walks past", () => {
    setDoors("shut");
    const director = createDirector(apartment, besideHim(VISUALS), { random: () => 0.5 });
    const round: [MandoLocation, MandoActionName, seconds: number][] = [
      ["bathroom", "shower", 1],
      // Out past the basin and the wall, with her on the side of both.
      ["livingArea", "watchTv", 9],
      ["kitchen", "doDishes", 9],
      // Round the island, straight at her.
      ["kitchen", "eatInstantNoodles", 5],
      ["bedroom", "lateNightGrind", 12],
      ["kitchen", "cookMeal", 14],
    ];
    /** The nearest she comes to the middle of his head, along whichever of the room's directions has the most room. */
    const nearest = new Map<string, number>();
    const head = new Vector3();
    round.forEach(([location, action, seconds], index) => {
      director.apply({ state: { ...start, mando: { ...start.mando, location, activity: { action, startedAt: index, endsAt: index + 1000 } } }, log: [], pace });
      for (let t = 0; t < seconds; t += FRAME) {
        director.tick(FRAME);
        director.mando.pieces.head!.localToWorld(head.set(0, mandoConfig.headMiddle, 0)).sub(director.kimi.root.position);
        // Over his head there's always room enough.
        const gap = -head.y > 0.28 ? Infinity : Math.max(Math.abs(head.x), Math.abs(head.z));
        nearest.set(action, Math.min(nearest.get(action) ?? Infinity, gap));
      }
    });
    // His head is 0.25 m to each side and she's 0.2 with her wings.
    for (const [action, gap] of nearest) expect(gap, `on his way to ${action}`).toBeGreaterThan(0.4);
  });
});

describe("Kimi hovering beside him", () => {
  const { beside, steering } = VISUALS.characters.kimi;
  /** Her places at each of his spots: with nothing to say, and while they talk. */
  const places = (Object.keys(spots) as (keyof typeof spots)[]).flatMap((name) =>
    [beside, beside.talking].map(({ direction, distance }, talking) => {
      setDoors("shut");
      const steer = createKimiSteering(apartment, VISUALS);
      const him = himAt(name);
      steer.look(him);
      const place = him.head.clone().addScaledVector(new Vector3(...direction).normalize(), distance);
      place.y += beside.up[spots[name].pose];
      steer.clear(place);
      return { what: `${name}${talking ? ", talking" : ""}`, place, him };
    }),
  );

  it("has no lamp, plant or tap right on top of her head, as the audience first sees her", () => {
    const { camera, cameraTarget } = createStage(VISUALS);
    camera.aspect = 16 / 9;
    camera.updateProjectionMatrix();
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld(true);
    /** Where a point is in a window of 1440 by 810, in pixels. */
    const inWindow = (point: Vector3): [x: number, y: number] => {
      const { x, y } = point.clone().project(camera);
      return [(1 + x) * 720, (1 - y) * 405];
    };
    const { furniture, pieces } = apartment;
    /** A part up high that sticks up: a tap, not the basin it's on, nor the curtain down to the floor. */
    const high = (part: Object3D): boolean => {
      const { min, max } = new Box3().setFromObject(part);
      return min.y > 0.8 && max.y > 1.03;
    };
    const things: [string, Object3D][] = [
      ["bedside lamp", pieces["nightstand.lamp"]!],
      ["lamp by the couch", pieces["couchLamp.lamp"]!],
      ["plant", furniture.plant!],
      // The plants on the shelf, the taps and the shower's head. (The pictures over the bed are plainly on the wall, even straight over her.)
      ...["shelf", "sink", "basin", "shower"].flatMap((name) => furniture[name]!.children.filter(high).map((part): [string, Object3D] => [name, part])),
    ];
    const worn: string[] = [];
    for (const { what, place } of places) {
      const [x, y] = inWindow(place.clone().setY(place.y + steering.hats.head));
      for (const [name, thing] of things) {
        const middle = new Box3().setFromObject(thing).getCenter(new Vector3());
        const [left, top] = inWindow(middle);
        // Her head is about 25 pixels each way. What's nearer than she is can't be behind it.
        if (Math.abs(left - x) < 13 && top < y + 8 && y - top < 35 && middle.distanceTo(camera.position) > place.distanceTo(camera.position)) worn.push(`${what}: ${name}`);
      }
    }
    expect(worn).toEqual([]);
  });

  it("is clear of the furniture, the walls and his head at every one of those places", () => {
    for (const { what, place, him } of places) {
      const her = herself(place);
      expect([...solid.still.filter(([, box]) => box.intersectsBox(her)).map(([name]) => name), ...(him.box.intersectsBox(her) ? ["him"] : [])], what).toEqual([]);
    }
  });
});

describe("Kimi fidgeting beside him", () => {
  it("keeps still where there's room for it on one side only, whichever that is", () => {
    setDoors("shut");
    const config = VISUALS.characters.kimi;
    /** How far she goes to either side as she fidgets, sent to this point and facing this way. */
    const drifts = (at: Vector3, facing: number): number => {
      const spot: KimiSpot = { room: "livingArea", at: [at.x, at.z], up: at.y - floor, facing };
      const looks = { ...config.looks, wait: { stages: [{ from: 0, at: "camera", gesture: "fidget" }] } } as typeof config.looks;
      const visuals = besideHim({ ...VISUALS, characters: { ...VISUALS.characters, kimiSpots: { ...kimiSpots, camera: spot }, kimi: { ...config, looks } } } as typeof VISUALS);
      const kimi = createKimi(visuals);
      const flight = createKimiFlight(kimi, apartment, visuals, () => 0.5);
      const { head, feet } = himAt("shower");
      const view: KimiView = {
        world: { ...start, kimi: { ...start.kimi, activity: { action: "wait", startedAt: 0, endsAt: 10, words: "" } } },
        time: 1,
        mando: { home: true, inSight: true, head, feet, pose: "stand", facing: 0, onFoot: false, onCouch: false, backIn: Infinity, talking: false },
        lying: { phone: true, controller: true },
        found: null,
        speaker: null,
        mood: "calm",
      };
      let furthest = 0;
      for (let t = 0; t < 16; t += FRAME) {
        flight.update(FRAME, view);
        // Once she has turned the way she's to face.
        if (t > 2) furthest = Math.max(furthest, Math.abs(kimi.pieces.body!.position.x));
      }
      return furthest;
    };
    // Out on clear floor, and then right beside the island's end: on her left, and on her right.
    const { min, max } = new Box3().setFromObject(apartment.furniture.counter!);
    const beside = new Vector3(max.x + 0.25, floor + 0.5, (min.z + max.z) / 2);
    expect(drifts(new Vector3(2.7, floor + 1, 1.6), 0)).toBeGreaterThan(0.1);
    expect(drifts(beside, 0)).toBeLessThan(0.03);
    expect(drifts(beside, 180)).toBeLessThan(0.03);
  });

  it("stays clear of his head, the furniture and the walls, wherever he is", () => {
    setDoors("shut");
    const places: [MandoLocation, MandoActionName | null][] = [
      ["livingArea", null], ["livingArea", "watchTv"], ["livingArea", "nap"], ["livingArea", "filmContent"], ["livingArea", "talkToKimi"],
      ["kitchen", null], ["kitchen", "eatFromFridge"], ["kitchen", "cookMeal"], ["kitchen", "doDishes"], ["kitchen", "talkToKimi"],
      ["bedroom", null], ["bedroom", "scrollPhone"], ["bedroom", "sleep"], ["bedroom", "lateNightGrind"], ["bedroom", "talkToKimi"],
      ["bathroom", null], ["bathroom", "shower"], ["bathroom", "talkToKimi"],
    ];
    const through = new Set<string>();
    const [head, feet] = [new Vector3(), new Vector3()];
    const fidgets = new Set<string>();
    places.forEach(([location, action], index) => {
      const director = createDirector(apartment, besideHim(VISUALS), { random: () => 0.5 });
      const body = director.kimi.pieces.body!;
      const rest = body.position.clone();
      director.apply({ state: { ...start, mando: { ...start.mando, location, activity: action && { action, startedAt: index, endsAt: index + 1000 } }, kimi: { ...start.kimi, activity: null } }, log: [], pace: 0 });
      setDoors("shut");
      for (let t = 0; t < 34; t += FRAME * 2) {
        director.tick(FRAME * 2);
        // Where her feet would be, the fidgeting counted in.
        const { position, rotation } = director.kimi.root;
        feet.copy(body.position).sub(rest).applyEuler(rotation);
        if (t > 5 && Math.hypot(feet.x, feet.z) > 0.1) fidgets.add([location, action].join(" ").trim());
        const her = herself(feet.add(position));
        for (const [name, box] of solid.still) if (box.intersectsBox(her)) through.add(`${location} ${action}: ${name}`);
        director.mando.pieces.head!.localToWorld(head.set(0, mandoConfig.headMiddle, 0));
        if (new Box3().setFromCenterAndSize(head, HEAD).intersectsBox(her)) through.add(`${location} ${action}: him`);
      }
    });
    expect([...through]).toEqual([]);
    // In the shower there's no room for it, so there she stays put.
    expect(places.map((place) => place.join(" ").trim()).filter((place) => !fidgets.has(place))).toEqual(["bathroom shower"]);
  });
});
