// What the audience sees from where the camera starts: the whole home fills
// the window, Mando faces them, nothing stands in front of him, and no open
// door is in his way.

import { Box3, Mesh, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { WorldState } from "@kimi-mando/shared";
import { VISUALS, degrees, type FloorPoint, type SpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment, type Apartment } from "../scene/apartment";
import { createStage } from "../scene/create-stage";
import { createDirector, distanceToLeg, type Director } from "./director";
import { createNavGrid } from "./nav-grid";
import { liftFor } from "./mando-clips";

const { spots, walking } = VISUALS.characters;
const floor = VISUALS.apartment.floorThickness;
const allSpots = Object.entries(spots) as [SpotName, (typeof spots)[SpotName]][];

/** The audience's camera, in a wide window. */
function audience(): PerspectiveCamera {
  const { camera, cameraTarget } = createStage(VISUALS);
  camera.aspect = 16 / 9;
  camera.updateProjectionMatrix();
  camera.lookAt(cameraTarget);
  camera.updateMatrixWorld(true);
  return camera;
}

describe("the audience's view", () => {
  it("has the whole home in the window, with little empty space above and below", () => {
    const camera = audience();
    const { group } = createApartment(VISUALS);
    group.updateMatrixWorld(true);
    const [low, high] = [new Vector3(Infinity, Infinity, 0), new Vector3(-Infinity, -Infinity, 0)];
    group.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const { min, max } = new Box3().setFromObject(part);
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const seen = new Vector3(x, y, z).project(camera);
        low.min(seen);
        high.max(seen);
      }
    });
    // On screen, −1 to 1 is edge to edge both ways.
    expect(low.x).toBeGreaterThan(-1);
    expect(high.x).toBeLessThan(1);
    expect(low.y).toBeGreaterThan(-1);
    expect(high.y).toBeLessThan(1);
    expect((low.y + 1) / 2, "empty below").toBeLessThan(0.08);
    expect((1 - high.y) / 2, "empty above").toBeLessThan(0.08);
  });

  it("sees his face at every spot: side-on at most, never his back", () => {
    const { position } = VISUALS.camera;
    for (const [name, spot] of allSpots) {
      // He only stops at the fridge for a moment, to get the food.
      if (name === "fridge") continue;
      const toCamera = Math.atan2(position[0] - spot.at[0], position[2] - spot.at[1]);
      const away = Math.acos(Math.cos(toCamera - degrees(spot.facing)));
      expect(away, name).toBeLessThan(degrees(95));
    }
  });

  it("sees his face and his hands, with no furniture or wall in front", () => {
    const camera = new Vector3(...VISUALS.camera.position);
    const { group } = createApartment(VISUALS);
    group.updateMatrixWorld(true);
    for (const [name, spot] of allSpots) {
      if (spot.pose === "lie" || name === "fridge") continue;
      const lift = floor + liftFor(spot.pose, spot.seat ?? 0, VISUALS);
      const [sin, cos] = [Math.sin(degrees(spot.facing)), Math.cos(degrees(spot.facing))];
      // The middle of his face, and where his hands work, in front of his chest.
      for (const [what, up, out] of [["face", 1.2, 0.27], ["hands", 0.9, 0.42]] as const) {
        const from = new Vector3(spot.at[0] + sin * out, lift + up, spot.at[1] + cos * out);
        const ray = new Raycaster(from, camera.clone().sub(from).normalize());
        const hit = ray.intersectObject(group, true)[0];
        expect(hit?.object.parent?.name, `${name}: ${what}`).toBeUndefined();
      }
    }
  });
});

describe("Kimi's place beside him", () => {
  it("is clear of furniture and walls at every spot", () => {
    const { group } = createApartment(VISUALS);
    group.updateMatrixWorld(true);
    const things: [string, Box3][] = [];
    group.traverse((part) => {
      if (part instanceof Mesh && part.name !== "floor") things.push([part.parent?.name || "a wall", new Box3().setFromObject(part)]);
    });
    const { beside, model } = VISUALS.characters.kimi;
    const { headMiddle, lieLift } = VISUALS.characters.mando;
    const neck = VISUALS.characters.mando.model.children!.find((piece) => piece.name === "head")!.pivot[1];
    const body = model.children!.find((piece) => piece.name === "head")!.pivot[1];
    for (const [name, spot] of allSpots) {
      const angle = degrees(spot.facing);
      // Lying, his head is the length of his body behind his feet, at the height of his back.
      const head =
        spot.pose === "lie"
          ? new Vector3(spot.at[0] - Math.sin(angle) * (neck + headMiddle), spot.seat! + lieLift, spot.at[1] - Math.cos(angle) * (neck + headMiddle))
          : new Vector3(spot.at[0], liftFor(spot.pose, spot.seat ?? 0, VISUALS) + neck + headMiddle, spot.at[1]);
      const her = head.addScaledVector(new Vector3(...beside.direction).normalize(), beside.distance);
      // Her middle, and a ball round her body and head.
      her.y += floor + beside.up[spot.pose] + body;
      for (const [thing, box] of things) expect(box.distanceToPoint(her), `${name}: ${thing}`).toBeGreaterThan(0.12);
    }
  });
});

describe("where Kimi works", () => {
  const { rounds, crossing } = VISUALS.characters.kimi;
  const camera = new Vector3(...VISUALS.camera.position);
  const { group } = createApartment(VISUALS);
  group.updateMatrixWorld(true);
  /** What stands between a point and the audience's camera, if anything. */
  const hiddenBy = (x: number, y: number, z: number): string | undefined => {
    const from = new Vector3(x, floor + y, z);
    const hit = new Raycaster(from, camera.clone().sub(from).normalize()).intersectObject(group, true)[0];
    return hit && (hit.object.parent?.name || "a wall");
  };

  it("is in plain sight of the audience at every spot, with nothing in front of her", () => {
    for (const [name, spot] of Object.entries(VISUALS.characters.kimiSpots)) {
      const up = spot.up ?? VISUALS.characters.kimi.flyHeight;
      // Her belly and her head.
      for (const height of [0.13, 0.3]) expect(hiddenBy(spot.at[0], up + height, spot.at[1]), name).toBeUndefined();
    }
  });

  it("is on clear floor in plain sight at every place she cleans, two in each room", () => {
    const grid = createNavGrid(createApartment(VISUALS), VISUALS);
    const inRoom = new Map<string, number>();
    for (const [x, z] of rounds.places) {
      expect(grid.isFree([x, z]), `${x}, ${z}`).toBe(true);
      for (const height of [0.03, 0.3, 0.5]) expect(hiddenBy(x, height, z), `${x}, ${z}`).toBeUndefined();
      const room = Object.entries(VISUALS.apartment.rooms).find(([, each]) => x > each.x[0] && x < each.x[1] && z > each.z[0] && z < each.z[1])![0];
      inRoom.set(room, (inRoom.get(room) ?? 0) + 1);
    }
    expect([...inRoom.values()]).toEqual([2, 2, 2, 2]);
  });

  it("never flies through a wall: she climbs over it on a long way", () => {
    // The walls inside are 1 m; her flying height clears them, with room for what she carries.
    const inside = VISUALS.apartment.walls.filter((wall) => wall.height > 0.5 && wall.height < 2);
    for (const wall of inside) expect(floor + VISUALS.characters.kimi.flyHeight - crossing.slack).toBeGreaterThan(wall.height);
  });
});

describe("the doors", () => {
  const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
  const going = (location: WorldState["mando"]["location"], action: NonNullable<WorldState["mando"]["activity"]>["action"] | null) => ({
    state: { ...start, mando: { ...start.mando, location, activity: action === null ? null : { action, startedAt: action.length, endsAt: action.length + 1 } } },
    log: [],
  });
  /** How near the middle of him is to each door's leaf: a line on the floor from its hinge to its far edge. */
  function gaps(apartment: Apartment, director: Director): Record<string, number> {
    apartment.group.updateMatrixWorld(true);
    const { x, z } = director.mando.root.position;
    const gap = (door: { localToWorld(point: Vector3): Vector3 }, edge: Vector3): number => {
      const [from, to] = [door.localToWorld(new Vector3(0, 0, edge.x > 0 ? 0.05 : 0)), door.localToWorld(edge)];
      return distanceToLeg([x, z], [from.x, from.z], [to.x, to.z]);
    };
    const front = apartment.furniture.frontDoor!;
    const leaf = new Box3().setFromObject(front.children[0]!).getCenter(new Vector3());
    const hinge = front.getWorldPosition(new Vector3());
    const far = leaf.sub(hinge).multiplyScalar(2).add(hinge);
    return {
      "front door": distanceToLeg([x, z], [hinge.x, hinge.z], [far.x, far.z]),
      "fridge door": gap(apartment.pieces["fridge.door"]!, new Vector3(0.85, 0, 0.05)),
    };
  }

  it("never touch him, opening or open, whichever way he comes and goes", () => {
    const trips = [
      ["livingArea", null],
      ["livingArea", "watchTv"],
      ["kitchen", "scrollPhone"],
      ["kitchen", "doDishes"],
      ["bedroom", "filmContent"],
      ["bathroom", "shower"],
    ] as const;
    for (const [room, action] of trips) {
      const apartment = createApartment(VISUALS);
      const director = createDirector(apartment, VISUALS);
      const watch = (seconds: number): void => {
        for (let t = 0; t < seconds; t += 1 / 30) {
          director.tick(1 / 30);
          if (!director.mando.root.visible) continue;
          for (const [door, gap] of Object.entries(gaps(apartment, director))) {
            expect(gap, `${door}, ${room} ${action}`).toBeGreaterThan(walking.bodyRadius - 0.03);
          }
        }
      };
      director.apply(going(room, action));
      director.tick(0);
      director.apply(going("away", "workShift"));
      watch(25);
      expect(director.mando.root.visible).toBe(false);
      // Home again, straight to the fridge for something to eat.
      director.apply(going("kitchen", "eatFromFridge"));
      watch(30);
      expect(director.mando.root.position.x).toBeCloseTo(spots.kitchenStool.at[0]);
      // And back to the fridge from the table, to cook.
      director.apply(going("kitchen", "cookMeal"));
      watch(25);
      expect(director.mando.root.position.x).toBeCloseTo(spots.stove.at[0]);
    }
  });

  it("leave a way to every spot from the living area", () => {
    const grid = createNavGrid(createApartment(VISUALS), VISUALS);
    const home = spots.livingIdle.at;
    for (const [name, spot] of [...allSpots, ["outside", { at: walking.outside, from: undefined }] as const]) {
      const entry: FloorPoint = spot.from ?? spot.at;
      expect(grid.isFree(entry), `${name} is clear floor`).toBe(true);
      const route = grid.route(home, entry);
      // With no way through, the route is one straight line across the furniture.
      for (let leg = 1; leg < route.length; leg++) {
        for (let share = 0; share <= 1; share += 0.05) {
          const at: FloorPoint = [
            route[leg - 1]![0] + (route[leg]![0] - route[leg - 1]![0]) * share,
            route[leg - 1]![1] + (route[leg]![1] - route[leg - 1]![1]) * share,
          ];
          expect(grid.isFree(at), `on the way to ${name}`).toBe(true);
        }
      }
    }
  });
});
