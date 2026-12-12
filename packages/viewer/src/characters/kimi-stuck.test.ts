// Kimi's way out when the way she has found leads nowhere. Her steering is
// made to leave her hanging on purpose here, as some later change to the
// rooms might.

import { Box3, Vector3, type Object3D } from "three";
import { describe, expect, it, vi } from "vitest";
import { VISUALS, type KimiLook, type KimiSpot, type KimiSpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createKimiFlight, type KimiView } from "./kimi-flight";
import { createKimi } from "./models";

vi.mock("./kimi-steer", async (original) => {
  const { createKimiSteering } = await original<typeof import("./kimi-steer")>();
  return {
    createKimiSteering: (...given: Parameters<typeof createKimiSteering>) => ({
      ...createKimiSteering(...given),
      // The way to anywhere is to stay where she is.
      headFor: (from: Vector3, _to: Vector3, out: Vector3) => out.copy(from),
    }),
  };
});

describe("Kimi getting nowhere", () => {
  it("rises after a few seconds, goes over everything in between, and comes down where she was going", () => {
    const FRAME = 1 / 30;
    const floor = VISUALS.apartment.floorThickness;
    const { kimi: config, kimiSpots } = VISUALS.characters;
    const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
    const apartment = createApartment(VISUALS);
    apartment.group.updateMatrixWorld(true);
    const solid: Object3D[] = [
      ...Object.entries(apartment.furniture).flatMap(([name, piece]) => (name === "rug" ? [] : piece.children.filter((part) => part.type === "Mesh"))),
      ...apartment.walls.children.flatMap((wall) => wall.children),
    ];
    const boxes = solid.map((part) => new Box3().setFromObject(part));

    const looks = { ...config.looks } as Record<string, KimiLook>;
    const kimi = createKimi(VISUALS);
    const flight = createKimiFlight(kimi, apartment, { ...VISUALS, characters: { ...VISUALS.characters, kimi: { ...config, looks } } } as typeof VISUALS, () => 0.5);
    const { position } = kimi.root;
    /** Her body and head round where her feet are. */
    const her = (): Box3 => new Box3(new Vector3(-0.1, 0.03, -0.1).add(position), new Vector3(0.1, 0.4, 0.1).add(position));
    let trip = 0;
    const go = (to: KimiSpotName, frames: number): Box3[] => {
      looks.wait = { stages: [{ from: 0, at: to, gesture: "none" }] };
      trip += 1;
      const view: KimiView = {
        world: { ...start, kimi: { ...start.kimi, activity: { action: "wait", startedAt: trip, endsAt: trip + 10, words: "" } } },
        time: trip,
        mando: { home: false, inSight: false, head: new Vector3(), feet: new Vector3(), pose: "stand", facing: 0, onFoot: false, onCouch: false, backIn: Infinity, talking: false },
        lying: { phone: true, controller: true },
        found: null,
        speaker: null,
        mood: "calm",
      };
      const spot: KimiSpot = kimiSpots[to];
      const wanted = new Vector3(spot.at[0], floor + (spot.up ?? config.flyHeight), spot.at[1]);
      const path: Box3[] = [];
      for (let frame = 0; frame < frames && !(flight.there && position.distanceTo(wanted) < config.arriveDistance); frame++) {
        flight.update(FRAME, view);
        path.push(her());
      }
      return path;
    };
    // The first time, she's put straight in place.
    go("desk", 2);
    const before = position.clone();
    go("kitchenTable", config.steering.stuck.after / FRAME - 2);
    expect(position.distanceTo(before), "not at once").toBeLessThan(0.05);

    for (const to of ["kitchenTable", "pastPillow", "couchCushions", "fridge", "clothes", "byFrontDoor", "nightstand", "camera"] as const) {
      const path = go(to, 15 / FRAME);
      expect(flight.there, to).toBe(true);
      // About as long as any way takes her, and the wait before it.
      expect(path.length * FRAME, to).toBeLessThan(12);
      const ends = [path[0]!, path.at(-1)!];
      expect(boxes.filter((box) => !ends.some((end) => end.intersectsBox(box)) && path.some((each) => each.intersectsBox(box))), `on her way to ${to}`).toEqual([]);
    }
  });
});
