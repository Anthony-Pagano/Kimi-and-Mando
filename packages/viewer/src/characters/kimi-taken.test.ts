// Kimi heading for a place that's taken: by the fridge's door, or by Mando.
// She stops beside it, counts as there, and goes on with what she was doing.

import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createKimiFlight, type KimiFlight, type KimiView } from "./kimi-flight";
import { createKimi } from "./models";

const FRAME = 1 / 30;
const { kimi: config, mando: himself } = VISUALS.characters;
const floor = VISUALS.apartment.floorThickness;
const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const apartment = createApartment(VISUALS);
apartment.group.updateMatrixWorld(true);

/** What she sees: him standing at a point of the floor, or away; and whether she's tidying. */
function view(him: readonly [number, number] | null, tidying: boolean): KimiView {
  const [x, z] = him ?? [0, 0];
  return {
    world: { ...start, kimi: { ...start.kimi, activity: tidying ? { action: "tidyApartment", startedAt: 1, endsAt: 1000, words: "" } : null } },
    time: 100,
    mando: {
      home: him !== null, inSight: him !== null, head: new Vector3(x, floor + himself.height - 0.2, z), feet: new Vector3(x, floor, z),
      pose: "stand", facing: 0, onFoot: false, onCouch: false, backIn: Infinity, talking: false,
    },
    lying: { phone: true, controller: true },
    found: null,
    speaker: null,
    mood: "calm",
  };
}
function fly(flight: KimiFlight, seconds: number, seen: KimiView, each?: () => void): void {
  for (let t = 0; t < seconds; t += FRAME) {
    flight.update(FRAME, seen);
    each?.();
  }
}

describe("Kimi heading for a place that's taken", () => {
  it("wanders on after a point right up against the fridge's door", () => {
    const rooms = Object.values(VISUALS.apartment.rooms);
    const door = new Box3().setFromObject(apartment.pieces["fridge.door"]!);
    const margin = config.wanderMargin;
    let tried = 0;
    for (let x = door.min.x - 0.15; x <= door.max.x + 0.15; x += 0.1) {
      // From right against it to as far as she keeps clear of it.
      for (let z = door.max.z + 0.01; z <= door.max.z + 0.2; z += 0.03) {
        const index = rooms.findIndex((room) => x > room.x[0] + margin && x < room.x[1] - margin && z > room.z[0] + margin && z < room.z[1] - margin);
        if (index < 0) continue;
        const room = rooms[index]!;
        const share = (value: number, [from, to]: readonly [number, number]): number => (value - from - margin) / (to - from - 2 * margin);
        // The dice that make her first point this one. Whatever she asks for after them is for her next point.
        const dice = [(index + 0.5) / rooms.length, share(x, room.x), share(z, room.z)];
        let asked = 0;
        const flight = createKimiFlight(createKimi(VISUALS), apartment, VISUALS, () => dice[asked++] ?? 0.5);
        // She starts beside him, across the home, and he goes out.
        fly(flight, 1, view([-3.5, 1], false));
        fly(flight, 20, view(null, false));
        expect(asked, `from ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeGreaterThan(dice.length);
        tried += 1;
      }
    }
    expect(tried).toBeGreaterThan(3);
  });

  it("goes on with her rounds when he walks onto the place she's heading for", () => {
    const { places, stays } = config.rounds;
    for (const [index, place] of places.entries()) {
      const kimi = createKimi(VISUALS);
      const flight = createKimiFlight(kimi, apartment, VISUALS, () => 0.5);
      const near = (at: readonly [number, number]): number => Math.hypot(kimi.root.position.x - at[0], kimi.root.position.z - at[1]);
      const before = places[(index + places.length - 1) % places.length]!;
      const after = places[(index + 1) % places.length]!;
      // He's out of the way until she has left the place before this one.
      const far = view([before[0] > 0 ? -5 : 5, 0], true);
      let frames = 0;
      while (near(before) > 0.05 && frames++ < 90 / FRAME) flight.update(FRAME, far);
      while (near(before) < 0.4 && frames++ < 90 / FRAME) flight.update(FRAME, far);
      let nearest = Infinity;
      fly(flight, 12 + stays, view(place, true), () => (nearest = Math.min(nearest, near(after))));
      expect(nearest, `past ${place.join(", ")}`).toBeLessThan(0.5);
    }
  });
});
