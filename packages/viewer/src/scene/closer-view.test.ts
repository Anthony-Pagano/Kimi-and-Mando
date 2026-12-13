import { Raycaster, Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { beforeEach, describe, expect, it } from "vitest";
import type { Room } from "@kimi-mando/shared";
import { liftFor } from "../characters/mando-clips";
import { createNavGrid } from "../characters/nav-grid";
import { VISUALS, degrees, type Spot, type SpotName } from "../config/visuals";
import { createApartment } from "./apartment";
import { createCloserView, opensClose, type CloserView, type MandoPlace } from "./closer-view";
import { createStage } from "./create-stage";
import { createOrbit } from "./orbit";

const { closerView } = VISUALS;

describe("createCloserView", () => {
  let camera: PerspectiveCamera;
  let controls: OrbitControls;
  let view: CloserView;
  beforeEach(() => {
    const stage = createStage(VISUALS);
    camera = stage.camera;
    controls = createOrbit(camera, stage.cameraTarget, VISUALS);
    view = createCloserView(controls, camera, VISUALS);
  });
  /** Lets time pass, in frames, with him in `place`. */
  const pass = (seconds: number, place: MandoPlace): void => {
    for (let frame = 0; frame < seconds * 60; frame++) view.update(1 / 60, place);
  };
  const expectAt = (position: readonly number[], target: readonly number[]): void => {
    expect(camera.position.distanceTo(new Vector3(...position))).toBeLessThan(0.01);
    expect(controls.target.distanceTo(new Vector3(...target))).toBeLessThan(0.01);
  };
  const expectIn = (room: Room): void => expectAt(closerView.rooms[room].position, closerView.rooms[room].target);
  const expectAtStart = (): void => expectAt(VISUALS.camera.position, VISUALS.camera.target);
  /** Moves the camera as a hand on the mouse does. */
  const drag = (): void => void camera.position.applyAxisAngle(new Vector3(0, 1, 0), 0.1);

  it("leaves the camera alone until someone asks", () => {
    pass(3, "kitchen");
    expectAtStart();
  });

  it("glides to the room he's in, and back when pressed again", () => {
    view.toggle();
    pass(closerView.glideSeconds / 2, "kitchen");
    expect(camera.position.distanceTo(new Vector3(...closerView.rooms.kitchen.position))).toBeGreaterThan(2);
    pass(closerView.glideSeconds, "kitchen");
    expectIn("kitchen");
    view.toggle();
    expect(view.on).toBe(false);
    pass(closerView.glideSeconds + 0.1, "kitchen");
    expectAtStart();
  });

  it("goes on to the next room with him, and shows the whole home while he's out", () => {
    view.toggle();
    pass(2, "bedroom");
    pass(2, "livingArea");
    expectIn("livingArea");
    pass(2, "away");
    expectAtStart();
    expect(view.on).toBe(true);
    pass(2, "bathroom");
    expectIn("bathroom");
  });

  it("gives the camera up the moment someone moves it, even on its way", () => {
    view.toggle();
    pass(0.5, "kitchen");
    drag();
    const left = camera.position.clone();
    pass(2, "bedroom");
    expect(view.on).toBe(false);
    expect(camera.position.distanceTo(left)).toBeLessThan(0.01);
  });

  it("still knows the way back to the far view after it was let go of up close", () => {
    view.toggle();
    pass(2, "kitchen");
    drag();
    pass(0.1, "kitchen");
    view.toggle();
    pass(2, "kitchen");
    expectIn("kitchen");
    view.toggle();
    pass(2, "kitchen");
    expectAtStart();
  });

  it("glides back to the view the page opened with, wherever the visitor had turned the camera before", () => {
    drag();
    pass(0.1, "kitchen");
    view.toggle();
    pass(2, "kitchen");
    view.toggle();
    pass(2, "kitchen");
    expectAtStart();
  });

  it("isn't let go of again by what's left of a drag's own glide", () => {
    // A spin the camera is still coming out of, as after a quick drag.
    controls.autoRotate = true;
    controls.autoRotateSpeed = 60;
    pass(0.2, "kitchen");
    controls.autoRotate = false;
    const before = camera.position.clone();
    controls.update();
    expect(camera.position.distanceTo(before)).toBeGreaterThan(0.01);
    view.toggle();
    pass(2, "kitchen");
    expect(view.on).toBe(true);
    expectIn("kitchen");
  });

  it("is on from the start on a phone held upright only, and its button still shows the whole home", () => {
    for (const [width, height] of [[390, 844], [360, 740], [430, 932]] as const) expect(opensClose(width, height, VISUALS), `${width} by ${height}`).toBe(true);
    for (const [width, height] of [[844, 390], [768, 1024], [820, 1180], [1440, 810], [500, 400]] as const) expect(opensClose(width, height, VISUALS), `${width} by ${height}`).toBe(false);
    // Turned on before the first frame, as the page does.
    view.toggle();
    pass(2, "bedroom");
    expectIn("bedroom");
    view.toggle();
    pass(2, "bedroom");
    expectAtStart();
  });

  it("tells who's watching when it goes on and off", () => {
    const told: boolean[] = [];
    view.watch((on) => told.push(on));
    view.toggle();
    pass(0.1, "kitchen");
    drag();
    pass(0.1, "kitchen");
    expect(told).toEqual([true, false]);
  });
});

describe("each room's closer view", () => {
  const { spots, kimi, mando } = VISUALS.characters;
  const floor = VISUALS.apartment.floorThickness;
  const { group } = createApartment(VISUALS);
  group.updateMatrixWorld(true);
  const neck = mando.model.children!.find((piece) => piece.name === "head")!.pivot[1];
  const body = kimi.model.children!.find((piece) => piece.name === "head")!.pivot[1];

  /** The middles of his face and of Kimi beside him (with nothing to say, and talking), at a spot. */
  function facesAt(spot: Spot): { face: Vector3; her: Vector3; talking: Vector3 } {
    const [sin, cos] = [Math.sin(degrees(spot.facing)), Math.cos(degrees(spot.facing))];
    const long = neck + mando.headMiddle;
    const lying = spot.pose === "lie";
    // Lying, his head is the length of his body behind his feet, and he looks up.
    const head = lying
      ? new Vector3(spot.at[0] - sin * long, floor + spot.seat! + mando.lieLift, spot.at[1] - cos * long)
      : new Vector3(spot.at[0], floor + liftFor(spot.pose, spot.seat ?? 0, VISUALS) + long, spot.at[1]);
    const [her, talking] = [kimi.beside, kimi.beside.talking].map(({ direction, distance }) => {
      const place = head.clone().addScaledVector(new Vector3(...direction).normalize(), distance);
      return place.setY(place.y + kimi.beside.up[spot.pose] + body);
    }) as [Vector3, Vector3];
    return { face: head.add(lying ? new Vector3(0, 0.3, 0) : new Vector3(sin * 0.28, 0, cos * 0.28)), her, talking };
  }

  it("keeps his head well inside the picture wherever he walks in the room, from the edge it counts from on", () => {
    const grid = createNavGrid(createApartment(VISUALS), VISUALS);
    const ways = Object.values(spots as Record<string, Spot>).flatMap((from, _, all) => all.filter((to) => to !== from).map((to) => grid.route(from.from ?? from.at, to.from ?? to.at)));
    for (const [room, { position, target }] of Object.entries(closerView.rooms) as [Room, (typeof closerView.rooms)[Room]][]) {
      const { x: [left, right], z: [back, front] } = VISUALS.apartment.rooms[room];
      const { camera } = createStage(VISUALS);
      camera.aspect = 16 / 10;
      camera.updateProjectionMatrix();
      camera.position.set(...position);
      camera.lookAt(...target);
      camera.updateMatrixWorld(true);
      let furthest = 0;
      for (const way of ways) {
        for (let index = 1; index < way.length; index++) {
          const [from, to] = [way[index - 1]!, way[index]!];
          // Ten points along each straight piece.
          for (let share = 0; share <= 1; share += 0.1) {
            const [x, z] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
            if (Math.min(x - left, right - x, z - back, front - z) < closerView.inside) continue;
            const seen = new Vector3(x, floor + neck + mando.headMiddle, z).project(camera);
            furthest = Math.max(furthest, Math.abs(seen.x), Math.abs(seen.y));
          }
        }
      }
      expect(furthest, room).toBeGreaterThan(0);
      expect(furthest, room).toBeLessThan(0.9);
    }
  }, 300_000);

  it("has nothing in front of him, nor of what he's carrying, on his way from the fridge to the table", () => {
    const { fridge, kitchenStool } = spots as Record<string, Spot>;
    const way = createNavGrid(createApartment(VISUALS), VISUALS).route(fridge!.at, kitchenStool!.from!);
    const camera = new Vector3(...closerView.rooms.kitchen.position);
    for (let index = 1; index < way.length; index++) {
      const [from, to] = [way[index - 1]!, way[index]!];
      for (let share = 0; share <= 1; share += 0.2) {
        for (const up of [0.5, 0.75, 1]) {
          const at = new Vector3(from[0] + (to[0] - from[0]) * share, floor + up, from[1] + (to[1] - from[1]) * share);
          const hit = new Raycaster(at, camera.clone().sub(at).normalize()).intersectObject(group, true)[0];
          expect(hit?.object.parent?.name, `${up} m up at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`).toBeUndefined();
        }
      }
    }
  });

  for (const [room, { position, target }] of Object.entries(closerView.rooms)) {
    it(`shows his face and Kimi's, big and with nothing in front, all over the ${room}`, () => {
      const { camera } = createStage(VISUALS);
      camera.aspect = 16 / 9;
      camera.updateProjectionMatrix();
      camera.position.set(...position);
      camera.lookAt(...target);
      camera.updateMatrixWorld(true);
      const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      for (const [name, spot] of Object.entries(spots) as [SpotName, Spot][]) {
        // He only stops at the fridge for a moment, with his back to the room.
        if (spot.room !== room || name === "fridge") continue;
        for (const [who, at] of Object.entries(facesAt(spot))) {
          const seen = at.clone().project(camera);
          expect(Math.abs(seen.x), `${name}: ${who}, across`).toBeLessThan(0.93);
          expect(Math.abs(seen.y), `${name}: ${who}, up and down`).toBeLessThan(0.9);
          const hit = new Raycaster(at, camera.position.clone().sub(at).normalize()).intersectObject(group, true)[0];
          expect(hit?.object.parent?.name, `${name}: ${who}`).toBeUndefined();
        }
        // His head is 0.45 m tall. In a window 1080 pixels high it takes up over 100 of them, twice what the far view gives.
        const { face } = facesAt(spot);
        const tall = face.clone().addScaledVector(up, 0.45).project(camera).y - face.clone().project(camera).y;
        expect((tall / 2) * 1080, `${name}: pixels`).toBeGreaterThan(100);
      }
    });
  }
});
