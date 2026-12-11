import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { VISUALS, degrees } from "../config/visuals";
import type { WorldUpdate } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";

const { spots, walking, kimi: kimiConfig } = VISUALS.characters;
const floor = VISUALS.apartment.floorThickness;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));

function update(location: MandoLocation, action: MandoActionName | null, change: Partial<WorldState> = {}): WorldUpdate {
  return {
    state: {
      ...start,
      ...change,
      mando: { ...start.mando, location, activity: action === null ? null : { action, startedAt: 0, endsAt: 1 } },
    },
    log: [],
  };
}
const withKimi = (base: WorldUpdate, action: KimiActionName): WorldUpdate => ({
  ...base,
  state: { ...base.state, kimi: { points: 50, activity: { action, startedAt: 0, endsAt: 1, words: "" } } },
});

/** Runs the director for `seconds`, in frames of 1/30 s, calling `each` after every frame. */
function run(director: Director, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    director.tick(1 / 30);
    each?.();
  }
}
const floorPointOf = (director: Director): [number, number] => [
  director.mando.root.position.x,
  director.mando.root.position.z,
];
const kimiPosition = (director: Director): Vector3 => director.kimi.root.position.clone();
const shoulderOf = (director: Director): Vector3 => {
  director.mando.root.updateMatrixWorld(true);
  return director.mando.pieces.shoulder!.getWorldPosition(new Vector3());
};

let director: Director;
beforeEach(() => {
  // A repeatable stand-in for Math.random (a simple seeded generator).
  let seed = 1;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  director = createDirector(createApartment(VISUALS), VISUALS, random);
});

describe("the director", () => {
  it("puts Mando straight at his spot on the first update, posed: asleep on the bed", () => {
    director.apply(update("bedroom", "sleep"));
    director.tick(0);
    const [x, z] = floorPointOf(director);
    expect(x).toBeCloseTo(spots.bed.at[0]);
    expect(z).toBeCloseTo(spots.bed.at[1]);
    expect(director.mando.pieces.body!.rotation.x).toBeCloseTo(degrees(-90));
    expect(director.mando.root.visible).toBe(true);
  });

  it("puts Kimi straight beside his shoulder on the first update", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    expect(kimiPosition(director).distanceTo(shoulderOf(director))).toBeLessThan(0.6);
  });

  it("walks him to a new spot, standing on the way, and settles him there", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(update("livingArea", "watchTv"));
    run(director, 0.5);
    expect(floorPointOf(director)[0]).not.toBeCloseTo(spots.couch.at[0]);
    expect(director.mando.pieces.legs!.rotation.x).toBeCloseTo(0); // standing while walking
    run(director, 20);
    const [x, z] = floorPointOf(director);
    expect(x).toBeCloseTo(spots.couch.at[0]);
    expect(z).toBeCloseTo(spots.couch.at[1]);
    // Same direction (180° and −180° are the same way).
    expect(Math.cos(director.mando.root.rotation.y)).toBeCloseTo(Math.cos(degrees(spots.couch.facing)));
    expect(Math.sin(director.mando.root.rotation.y)).toBeCloseTo(Math.sin(degrees(spots.couch.facing)));
    expect(director.mando.pieces.legs!.rotation.x).toBeCloseTo(degrees(-90)); // sitting
    expect(director.mando.root.position.y).toBeCloseTo(floor);
  });

  it("walks him between rooms through the doorway", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(update("bedroom", "lateNightGrind"));
    let crossedAtDoor = false;
    run(director, 30, () => {
      const [x, z] = floorPointOf(director);
      if (Math.abs(x - -1) < 0.05) crossedAtDoor = z > -0.75 && z < 0.25;
    });
    expect(crossedAtDoor).toBe(true);
    expect(floorPointOf(director)[0]).toBeCloseTo(spots.deskStool.at[0]);
  });

  it("walks him out of the front door when he's away, opening it, then hides him", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(update("away", "workShift"));
    let doorOpened = false;
    run(director, 20, () => {
      if (director.frontDoor.rotation.y > degrees(45)) doorOpened = true;
    });
    expect(doorOpened).toBe(true);
    expect(director.mando.root.visible).toBe(false);
    expect(floorPointOf(director)[0]).toBeCloseTo(walking.outside[0]);
    run(director, 5);
    expect(director.frontDoor.rotation.y).toBeCloseTo(0); // closed behind him
  });

  it("brings him back in through the front door", () => {
    director.apply(update("away", "workShift"));
    director.tick(0);
    expect(director.mando.root.visible).toBe(false);
    director.apply(update("livingArea", null));
    director.tick(1 / 30);
    expect(director.mando.root.visible).toBe(true);
    expect(floorPointOf(director)[0]).toBeGreaterThan(5.5); // starting outside
    run(director, 20);
    expect(floorPointOf(director)[0]).toBeCloseTo(spots.livingIdle.at[0]);
  });

  it("floats Kimi above him, not on him, when he lies down", () => {
    director.apply(update("bedroom", "sleep"));
    director.tick(0);
    run(director, 2);
    const shoulder = shoulderOf(director);
    // Her feet are clear above his shoulder.
    expect(kimiPosition(director).y - shoulder.y).toBeGreaterThan(0.25);
  });

  it("keeps Kimi at his shoulder as he moves", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(update("kitchen", "cookMeal"));
    run(director, 25);
    expect(kimiPosition(director).distanceTo(shoulderOf(director))).toBeLessThan(0.5);
  });

  it("lets Kimi wander the apartment like a pet while he's away, at flying height", () => {
    director.apply(update("away", "workShift"));
    director.tick(0);
    const seen: Vector3[] = [];
    run(director, 60, () => seen.push(kimiPosition(director)));
    const rooms = Object.values(VISUALS.apartment.rooms);
    for (const point of seen) {
      expect(point.x).toBeGreaterThan(Math.min(...rooms.map((room) => room.x[0])));
      expect(point.x).toBeLessThan(Math.max(...rooms.map((room) => room.x[1])));
      expect(point.z).toBeGreaterThan(Math.min(...rooms.map((room) => room.z[0])));
      expect(point.z).toBeLessThan(Math.max(...rooms.map((room) => room.z[1])));
    }
    // She actually travels: more than one room's worth of ground covered.
    const xs = seen.map((point) => point.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1);
    expect(seen.at(-1)!.y).toBeCloseTo(floor + kimiConfig.flyHeight, 1);
  });

  it("sends Kimi to the spot for her action: the camera to set it up", () => {
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    director.apply(withKimi(update("livingArea", "watchTv"), "setUpCamera"));
    run(director, 15);
    const at = VISUALS.characters.kimiSpots.camera!.at;
    expect(kimiPosition(director).x).toBeCloseTo(at[0], 1);
    expect(kimiPosition(director).z).toBeCloseTo(at[1], 1);
  });

  it("shows his phone only while he has it", () => {
    director.apply(update("livingArea", null));
    expect(director.mando.pieces.phone!.visible).toBe(true);
    director.apply(update("livingArea", null, { items: { controller: "livingArea", phone: "hidden" } }));
    expect(director.mando.pieces.phone!.visible).toBe(false);
  });
});
