// The places for the things that go with his hobbies: nothing may be in their
// way, they may be in nobody's way, and whatever comes has to fit.

import { Box3, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createNavGrid } from "../characters/nav-grid";
import { degrees, VISUALS, type CloudKey, type FloorPoint, type ItemPlace } from "../config/visuals";
import { createApartment } from "./apartment";
import { fitItem, placeBox, placeBoxes } from "./item-places";

const { places, stand, mostBigger } = VISUALS.items;
const { spots, kimiSpots, kimi, walking } = VISUALS.characters;
const floor = VISUALS.apartment.floorThickness;
const apartment = createApartment(VISUALS);
apartment.group.updateMatrixWorld(true);
const boxes = placeBoxes(VISUALS);

/** How far a point on the floor is from a box, seen from above; 0 inside it. */
const distanceTo = ([x, z]: FloorPoint, { min, max }: Box3): number => Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z));

describe("the places for his hobbies' things", () => {
  it("are three, each inside its room, and clear of all the furniture and walls", () => {
    expect(places).toHaveLength(3);
    const solid = [
      ...Object.entries(apartment.furniture).filter(([name]) => name !== "rug").flatMap(([name, piece]) => piece.children.map((part) => [name, part] as const)),
      ...apartment.walls.children.flatMap((wall) => wall.children).map((part) => ["a wall", part] as const),
    ].map(([name, part]) => [name, new Box3().setFromObject(part)] as const);
    places.forEach((place, index) => {
      const box = boxes[index]!;
      const { x, z } = VISUALS.apartment.rooms[place.room];
      expect([box.min.x >= x[0], box.max.x <= x[1], box.min.z >= z[0], box.max.z <= z[1]], place.room).toEqual([true, true, true, true]);
      // Not down to the ground, where the room's own floor is.
      const over = box.clone();
      over.min.y = floor + 0.01;
      expect(solid.filter(([, other]) => other.intersectsBox(over)).map(([name]) => name), place.room).toEqual([]);
    });
  });

  it("are in nobody's way: not on his ways, nor near where he or Kimi stops", () => {
    const grid = createNavGrid(apartment, VISUALS);
    const points = Object.entries(spots).map(([name, { at, from }]) => [name, from ?? at] as const);
    for (const box of boxes) {
      for (const [name, { at }] of Object.entries(spots)) expect(distanceTo(at, box), name).toBeGreaterThan(walking.roomyRadius);
      for (const [name, { at, up = kimi.flyHeight }] of Object.entries(kimiSpots)) {
        if (floor + up - kimi.steering.size.down < box.max.y) expect(distanceTo(at, box), name).toBeGreaterThan(kimi.steering.size.side);
      }
    }
    // Along each of his ways, a few centimetres at a time, his arms have room beside them.
    for (const [from, start] of points) {
      for (const [to, end] of points) {
        const way = grid.route(start, end);
        for (let leg = 1; leg < way.length; leg++) {
          const [a, b] = [way[leg - 1]!, way[leg]!];
          const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
          for (let step = 0; step <= steps; step++) {
            const at: FloorPoint = [a[0] + ((b[0] - a[0]) * step) / steps, a[1] + ((b[1] - a[1]) * step) / steps];
            for (const box of boxes) if (distanceTo(at, box) < 0.3) expect.fail(`${from} to ${to} goes past ${box.min.x}, ${box.min.z} at ${at}`);
          }
        }
      }
    }
  });

  it("can't be walked through, even from somewhere that's no spot", () => {
    const grid = createNavGrid(apartment, VISUALS);
    for (const { at } of places) expect(grid.isFree(at)).toBe(false);
  });

  it("are out of the way of everything that flies about in his gags at home", () => {
    for (const [name, gag] of Object.entries(VISUALS.gags.mandoHome)) {
      const during = VISUALS.characters.mando.looks[gag.during].where;
      const at = gag.spots ?? (typeof during === "object" && "spots" in during ? Object.values(during.spots) : []);
      for (const spotName of at) {
        const spot = spots[spotName]!;
        const keys = Object.values(gag.things ?? {}).flatMap((thing) => [...thing.keys]).filter(({ on }: CloudKey) => on === "set");
        for (const { to: [x, y, z] } of keys) {
          const thing = new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), degrees(spot.facing)).add(new Vector3(spot.at[0], floor, spot.at[1]));
          for (const box of boxes) expect(box.containsPoint(thing), `${name} at ${spotName}`).toBe(false);
        }
      }
    }
  });

  it("never hide the neon sign, nor him or Kimi at any of their spots", () => {
    const eye = new Vector3(...VISUALS.camera.position);
    const hidden = (point: Vector3): boolean => {
      const ray = new Raycaster(eye, point.clone().sub(eye).normalize());
      return boxes.some((box) => {
        const hit = ray.ray.intersectBox(box, new Vector3());
        return hit !== null && hit.distanceTo(eye) < point.distanceTo(eye);
      });
    };
    const { size: [width, height], up } = VISUALS.neonSign;
    const [x, z] = VISUALS.apartment.furniture.find(({ name }) => name === "neonSign")!.at;
    for (const side of [-0.5, 0, 0.5]) for (const high of [-0.5, 0.5]) expect(hidden(new Vector3(x + side * width, floor + up + high * height, z))).toBe(false);
    // His head and his middle.
    for (const [name, { at, seat = 0, pose }] of Object.entries(spots)) {
      for (const tall of pose === "lie" ? [0.3] : pose === "sit" ? [0.3, 0.75] : [0.6, 1.1]) expect(hidden(new Vector3(at[0], floor + seat + tall, at[1])), `${name} at ${tall}`).toBe(false);
    }
    for (const [name, { at, up: high = kimi.flyHeight }] of Object.entries(kimiSpots)) expect(hidden(new Vector3(at[0], floor + high + 0.2, at[1])), `Kimi: ${name}`).toBe(false);
  });
});

describe("making a thing fit its place", () => {
  const place: ItemPlace = { room: "bedroom", at: [2, 3], facing: 0, most: [0.8, 1.5, 0.5] };
  const size = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

  it("makes a big one smaller, until it fits every way", () => {
    expect(fitItem(size(1.6, 1.2, 0.5), place, VISUALS)).toMatchObject({ scale: 0.5, stand: null });
    expect(fitItem(size(0.5, 3, 0.1), place, VISUALS).scale).toBeCloseTo(0.5);
    expect(fitItem(size(0.5, 1, 1), place, VISUALS).scale).toBeCloseTo(0.5);
  });

  it("makes a small one hardly any bigger", () => {
    expect(fitItem(size(0.1, 0.1, 0.1), place, VISUALS).scale).toBe(mostBigger);
  });

  it("puts a low one on a stand that's as big as it needs, and all of it still fits", () => {
    const { scale, stand: under } = fitItem(size(0.4, 0.1, 0.4), place, VISUALS);
    expect(under).not.toBeNull();
    expect(under![0]).toBeGreaterThan(0.4 * scale);
    expect(under![1]).toBe(stand.height);
    for (const [x, y, z] of [[0.05, 0.05, 0.05], [2.5, 0.2, 0.3], [0.2, 0.4, 2.5], [0.4, 0.3, 0.4], [2.5, 0.1, 2.5]] as const) {
      for (const each of places) {
        const fit = fitItem(size(x, y, z), each, VISUALS);
        const [wide, high, deep] = fit.stand ?? [0, 0, 0];
        expect(Math.max(x * fit.scale, wide)).toBeLessThanOrEqual(each.most[0] + 1e-9);
        expect(y * fit.scale + high).toBeLessThanOrEqual(each.most[1] + 1e-9);
        expect(Math.max(z * fit.scale, deep)).toBeLessThanOrEqual(each.most[2] + 1e-9);
        if (fit.stand) expect([wide >= x * fit.scale, deep >= z * fit.scale]).toEqual([true, true]);
      }
    }
  });

  it("stands what isn't deep at the back of the place, against the wall", () => {
    expect(fitItem(size(0.5, 1.5, 0.1), place, VISUALS).back).toBeCloseTo(0.2);
    expect(fitItem(size(0.5, 1.5, 0.5), place, VISUALS).back).toBeCloseTo(0);
  });

  it("knows the room a place takes up, whichever way it faces", () => {
    expect(placeBox(place, VISUALS).getSize(new Vector3()).toArray().map((each) => Math.round(each * 1000) / 1000)).toEqual([0.8, floor + 1.5, 0.5]);
    const turned = placeBox({ ...place, facing: 90 }, VISUALS);
    expect(turned.getSize(new Vector3()).x).toBeCloseTo(0.5);
    expect(turned.getCenter(new Vector3()).z).toBeCloseTo(3);
  });
});
