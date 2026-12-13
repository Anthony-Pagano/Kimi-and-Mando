// What the audience sees from where the camera starts: the whole home fills
// the window, Mando faces them, nothing stands in front of him, and no open
// door is in his way.

import { Box3, Mesh, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { VISUALS, degrees, type FloorPoint, type SpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createStage } from "../scene/create-stage";
import { besideHim } from "./beside-him";
import { createDirector } from "./director";
import { distanceToLeg } from "./mando-moves";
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

describe("Kimi beside him on the way", () => {
  it("hardly ever comes between his face and the audience, walking or getting on the bed and the stools", () => {
    const camera = audience();
    // The TV's picture is most of the work, and nobody's watching.
    const visuals = { ...VISUALS, pictures: { ...VISUALS.pictures, perSecond: 0.01 } };
    const director = createDirector(createApartment(visuals), besideHim(visuals), { random: () => 0.5 });
    const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
    const day: [MandoLocation, MandoActionName, seconds: number][] = [
      ["livingArea", "watchTv", 1],
      ["bedroom", "sleep", 12],
      ["bedroom", "lateNightGrind", 8],
      ["bedroom", "nap", 8],
      ["bathroom", "shower", 12],
      ["bedroom", "filmContent", 14],
      ["livingArea", "watchTv", 12],
      ["kitchen", "eatFromFridge", 16],
    ];
    const [head, her] = [new Vector3(), new Vector3()];
    const FRAME = 1 / 30;
    day.forEach(([location, action, seconds], index) => {
      director.apply({ state: { ...start, mando: { ...start.mando, location, activity: { action, startedAt: index, endsAt: index + 1 } } }, log: [], pace: 0 });
      let hidden = 0;
      for (let time = 0; time < seconds; time += FRAME) {
        director.tick(FRAME);
        director.mando.root.updateMatrixWorld(true);
        director.mando.pieces.head!.localToWorld(head.set(0, VISUALS.characters.mando.headMiddle, 0));
        // With his back to the audience there's no face to hide.
        const toCamera = Math.atan2(camera.position.x - head.x, camera.position.z - head.z);
        if (Math.cos(toCamera - director.mando.root.rotation.y) < Math.cos(degrees(100))) continue;
        // Her middle, from her feet.
        her.copy(director.kimi.root.position).sub(head);
        her.y += 0.22;
        const towards = camera.position.clone().sub(head).normalize();
        const nearer = her.dot(towards);
        // His head and her body are together 0.33 m across from middle to middle, where they start to overlap much.
        if (nearer > 0 && her.addScaledVector(towards, -nearer).length() < 0.33) hidden += FRAME;
      }
      expect(hidden, `seconds hidden on the way to ${action}`).toBeLessThan(0.8);
    });
  });
});

describe("where Kimi works", () => {
  const { rounds } = VISUALS.characters.kimi;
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
      // She's by his pillow only while he's out, and his blanket is only there while he sleeps.
      const fine = name === "byPillow" ? [undefined, "blanket"] : [undefined];
      // Her belly and her head.
      for (const height of [0.13, 0.3]) expect(fine, name).toContain(hiddenBy(spot.at[0], up + height, spot.at[1]));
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

  it("has her flying height above the walls inside, for a long way", () => {
    const inside = VISUALS.apartment.walls.filter((wall) => wall.height > 0.5 && wall.height < 2);
    for (const wall of inside) expect(floor + VISUALS.characters.kimi.flyHeight).toBeGreaterThan(wall.height);
  });
});

describe("the doors", () => {
  const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
  const going = (location: WorldState["mando"]["location"], action: NonNullable<WorldState["mando"]["activity"]>["action"] | null) => ({
    state: { ...start, mando: { ...start.mando, location, activity: action === null ? null : { action, startedAt: action.length, endsAt: action.length + 1 } } },
    log: [],
  });
  it("never touch him, opening or open, whichever way he comes and goes", () => {
    const apartment = createApartment(VISUALS);
    // No chance in it: Kimi wanders the same way every time.
    const director = createDirector(apartment, besideHim(VISUALS), { random: () => 0.5 });
    // Each door's leaf as a line on the floor, from end to end, measured shut; it turns with the door.
    const doors = Object.entries({ "front door": apartment.furniture.frontDoor!, "fridge door": apartment.pieces["fridge.door"]! }).map(([name, door]) => {
      door.updateWorldMatrix(true, true);
      const leaf = new Box3().setFromObject(door.children[0]!).applyMatrix4(door.matrixWorld.clone().invert());
      const [middle, size] = [leaf.getCenter(new Vector3()), leaf.getSize(new Vector3())];
      const along = size.x > size.z ? "x" : "z";
      const end = (at: number): Vector3 => middle.clone().setComponent(along === "x" ? 0 : 2, at);
      return { name, door, ends: [end(leaf.min[along]), end(leaf.max[along])] as const, most: 0 };
    });
    const FRAME = 1 / 20;
    /** Walks him to what he's doing next, and checks every door all the way there. */
    const walk = (location: WorldState["mando"]["location"], action: NonNullable<WorldState["mando"]["activity"]>["action"] | null): void => {
      director.apply(going(location, action));
      // Till he's out, or has been in one place for longer than his stop at the fridge, with a gag of his there.
      const last = new Vector3();
      for (let still = 0; still < 12; still = director.mando.root.position.distanceTo(last) < 1e-6 ? still + FRAME : 0) {
        last.copy(director.mando.root.position);
        director.tick(FRAME);
        const { x, z } = director.mando.root.position;
        if (!director.mando.root.visible) return;
        for (const each of doors) {
          const [from, to] = [each.door.localToWorld(each.ends[0].clone()), each.door.localToWorld(each.ends[1].clone())];
          each.most = Math.max(each.most, Math.abs(each.door.rotation.y));
          expect(distanceToLeg([x, z], [from.x, from.z], [to.x, to.z]), `${each.name}, ${location} ${action}`).toBeGreaterThan(walking.bodyRadius - 0.03);
        }
      }
    };
    director.apply(going("livingArea", null));
    director.tick(0);
    walk("away", "workShift");
    // Home, straight to the fridge, and on to the stool to eat.
    walk("kitchen", "eatFromFridge");
    expect(director.mando.root.position.x).toBeCloseTo(spots.kitchenStool.at[0]);
    // Back to the fridge from the table, to cook, and out again from the stove.
    walk("kitchen", "cookMeal");
    expect(director.mando.root.position.x).toBeCloseTo(spots.stove.at[0]);
    walk("away", "workShift");
    expect(director.mando.root.visible).toBe(false);
    // In and out on the couch's side of the room.
    walk("livingArea", "scrollPhone");
    expect(director.mando.root.position.x).toBeCloseTo(spots.couch.at[0]);
    walk("away", "workShift");
    expect(director.mando.root.visible).toBe(false);
    for (const { name, most } of doors) expect(most, `${name} opened`).toBeGreaterThan(degrees(90));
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
