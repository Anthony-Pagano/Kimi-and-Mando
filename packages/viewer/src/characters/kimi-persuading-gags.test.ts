// Her real gags while she works on him: waiting, talking, praising, guilt and
// his failures. What could go wrong with them is in the numbers in the
// config: a move that's still going when the gag ends, a thing left in the
// air, or a path that takes her into him.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Box3, Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, type KimiGesture, type Visuals } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";
import { addGesture, restingOffsets } from "./kimi-gestures";

const FRAME = 1 / 30;
/** The whole home played along takes longer to work out: half as many frames will do for that. */
const STEP = 1 / 15;
const HOUR = 3_600_000;
const ACTIONS: readonly KimiActionName[] = ["wait", "talkToMando", "encourageOrPraise", "guiltTrip", "bringUpPastFailures"];
const { gags, characters } = VISUALS;
const { gestures, gagRoom } = characters.kimi;
const mine = Object.entries(gags.kimiHome).filter(([, { during }]) => ACTIONS.includes(during));
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const apartment = createApartment(VISUALS);
/** The real config without the scenes of his cloud: he stays home here, and building them takes longer than all the rest of a page. */
const AT_HOME: Visuals = { ...VISUALS, cloud: { ...VISUALS.cloud, scenes: {} } };

/** Where her gesture has her, `seconds` into it. */
function offsetsAt(gesture: KimiGesture, seconds: number) {
  const offsets = restingOffsets();
  addGesture(offsets, gesture, seconds, 1);
  return offsets;
}
/** A page with him at this and her at what the gag is for, with that gag next. A page that's open already goes on from there: making one takes the longest. */
function opened(name: string, location: MandoLocation, action: MandoActionName | null, page?: Director): Director {
  const { time } = morning;
  const times = { startedAt: time - HOUR, endsAt: time + HOUR };
  const state: WorldState = {
    ...morning,
    items: { phone: "withMando", controller: "livingArea" },
    mando: { ...morning.mando, location, activity: action && { action, ...times } },
    kimi: { ...morning.kimi, activity: { action: gags.kimiHome[name]!.during, ...times, words: "" } },
  };
  const director = page ?? createDirector(apartment, AT_HOME, { random: () => 0.5 });
  director.apply({ state, log: [], pace: 0 });
  director.playGag(name);
  return director;
}
/** Plays until the gag comes; false if there's no room for it there. */
function comes(director: Director, name: string): boolean {
  for (let t = 0; t < 8 && director.gag?.name !== name; t += STEP) director.tick(STEP);
  return director.gag?.name === name;
}

describe("Kimi's gags while she works on him", () => {
  it("are at least three for each of her five actions", () => {
    for (const action of ACTIONS) expect(mine.filter(([, { during }]) => during === action).length, action).toBeGreaterThanOrEqual(3);
  });

  it("have names nobody else's have", () => {
    const names = [gags.kimi, gags.mandoHome, gags.kimiHome].flatMap((table) => Object.keys(table));
    expect(new Set(names).size).toBe(names.length);
  });

  it("leave her the way they found her: every move is over in time", () => {
    for (const [name, { gesture, seconds }] of mine) {
      for (const { part, lasts, after = 0 } of gestures[gesture].moves ?? []) expect(after + lasts, `${name}: ${part}`).toBeLessThanOrEqual(seconds + 1e-6);
      const [before, end] = [offsetsAt(gestures[gesture], 0), offsetsAt(gestures[gesture], seconds)];
      for (const part of Object.keys(end) as (keyof typeof end)[]) {
        // A whole turn is the same as none.
        const way = Number(end[part]) - Number(before[part]);
        expect(Math.abs(part === "spin" || part === "pitch" || part === "roll" ? way % 360 : way), `${name}: ${part}`).toBeLessThan(0.01);
      }
    }
  });

  it("never have her jump from one place to another", () => {
    for (const [name, { gesture, seconds }] of mine) {
      let last = offsetsAt(gestures[gesture], 0);
      for (let t = 0; t < seconds; t += FRAME) {
        const now = offsetsAt(gestures[gesture], t);
        // 4 metres a second is as fast as she goes anywhere.
        expect(Math.hypot(now.side - last.side, now.up - last.up, now.forward - last.forward), `${name} at ${t.toFixed(2)}`).toBeLessThan(4 * FRAME);
        last = now;
      }
    }
  });

  it("leave none of their things behind: each shrinks away, or is back where it looks the same as what she holds", () => {
    for (const [name, { things = {}, seconds }] of mine) {
      for (const [thing, { keys }] of Object.entries(things)) {
        const last = keys.at(-1)!;
        expect(last.at, `${name}: ${thing}`).toBeLessThanOrEqual(seconds);
        expect(Math.min(...(last.size ?? [1, 1, 1])), `${name}: ${thing}`).toBeLessThan(0.01);
      }
    }
  });

  it("keep her out of his head, wherever they're to be had", () => {
    const places: [MandoLocation, MandoActionName | null][] = [["livingArea", null], ["livingArea", "watchTv"], ["livingArea", "gamingMarathon"], ["livingArea", "scrollPhone"], ["bedroom", "sleep"]];
    const [head, hers] = [new Vector3(), new Vector3()];
    const had = new Set<string>();
    for (const [location, action] of places) {
      // The last three are for the gags that are made for them.
      const here = mine.filter(([, { whileHe }]) => (whileHe ? whileHe.some((his) => his === action) : action === null || action === "watchTv"));
      let director: Director | undefined;
      for (const [name] of here) {
        director = opened(name, location, action, director);
        if (!comes(director, name)) continue;
        had.add(name);
        while (director.gag?.name === name) {
          director.tick(STEP);
          director.mando.pieces.head!.localToWorld(head.set(0, characters.mando.headMiddle, 0));
          // Her belly and the middle of her head: each about 12 cm from its own skin, and his head about 25 from its middle.
          for (const up of [0.13, 0.3]) expect(director.kimi.pieces.body!.localToWorld(hers.set(0, up, 0)).distanceTo(head), `${name}, ${location} ${action}`).toBeGreaterThan(0.37);
        }
      }
    }
    expect([...had].sort()).toEqual(mine.map(([name]) => name).sort());
  }, 300_000);

  it("never drag her list, or a page of it, through the furniture or him", () => {
    // Piece by piece, as a box round a whole chair is mostly air. The front door moves.
    apartment.group.updateMatrixWorld(true);
    const solid = [
      ...Object.entries(apartment.furniture).flatMap(([name, { children }]) => (name === "frontDoor" ? [] : children.map((part) => [name, part] as const))),
      ...apartment.walls.children.flatMap((wall) => wall.children).map((part) => ["a wall", part] as const),
    ].flatMap(([name, part]) => (part instanceof Mesh ? [[name, new Box3().setFromObject(part)] as const] : []));
    const [head, point] = [new Vector3(), new Vector3()];
    for (const [location, action] of [["livingArea", null], ["livingArea", "watchTv"], ["kitchen", "cookMeal"], ["bedroom", "filmContent"]] as [MandoLocation, MandoActionName | null][]) {
      let director: Director | undefined;
      for (const [name] of mine.filter(([, { during }]) => during === "bringUpPastFailures")) {
        director = opened(name, location, action, director);
        if (!comes(director, name)) continue;
        const sheets = ["failureList", "page0", "page1", "page2", "page3", "page4"].flatMap((each) => director!.group.getObjectByName(each) ?? []);
        const through = new Set<string>();
        while (director.gag?.name === name) {
          const { seconds } = director.gag;
          director.tick(STEP);
          director.mando.pieces.head!.localToWorld(head.set(0, characters.mando.headMiddle, 0));
          // A net of points over each sheet that's out.
          for (const sheet of sheets.filter((each) => each.visible)) {
            for (const across of [-0.13, 0, 0.13]) {
              for (let down = 0.02; down < 0.65; down += 0.1) {
                sheet.localToWorld(point.set(across, -down, 0));
                for (const [piece, box] of solid) if (box.containsPoint(point)) through.add(`${sheet.name} in ${piece} at ${seconds.toFixed(1)}`);
                if (point.distanceTo(head) < 0.27) through.add(`${sheet.name} in his head at ${seconds.toFixed(1)}`);
              }
            }
          }
        }
        expect([...through], `${name}, ${location} ${action}`).toEqual([]);
      }
    }
  }, 300_000);

  it("roll her list out over clear floor only, right on it", () => {
    const name = "listRollsOff";
    expect(comes(opened(name, "livingArea", "watchTv"), name)).toBe(false);
    const director = opened(name, "livingArea", null);
    expect(comes(director, name)).toBe(true);
    while (director.gag!.seconds < 3.5) director.tick(STEP);
    director.group.updateMatrixWorld(true);
    const onFloor = director.group.getObjectByName("listOnFloor")!;
    expect(onFloor.visible).toBe(true);
    expect(Math.abs(onFloor.getWorldPosition(new Vector3()).y - VISUALS.apartment.floorThickness)).toBeLessThan(gagRoom.touches);
  }, 300_000);
});
