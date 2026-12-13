// Where Kimi goes for her actions and what she does there, played through
// the director on the real apartment.

import type { KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Box3, Color, Mesh, Vector3, type MeshStandardMaterial, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees, type Visuals } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { besideHim } from "./beside-him";
import { createDirector, type Director } from "./director";

const HOUR = 3_600_000;
const morning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const { time } = morning;
const start: WorldState = { ...morning, items: { phone: "withMando", controller: "livingArea" }, mando: { ...morning.mando, activity: null, location: "livingArea" } };

interface Ask {
  readonly mando?: readonly [MandoLocation, MandoActionName | null];
  readonly kimi?: KimiActionName | null;
  /** How far through her action it is. */
  readonly done?: number;
  readonly change?: Partial<WorldState>;
}
/** The world with each of them at something. What's been done of hers sets the time, so asking for more of it is the same action going on. */
function world({ mando: [location, action] = ["livingArea", "watchTv"], kimi = null, done = 0.5, change = {} }: Ask): WorldState {
  return {
    ...start,
    ...change,
    time: time + done * HOUR,
    mando: { ...start.mando, location, activity: action && { action, startedAt: time - HOUR, endsAt: time + 2 * HOUR } },
    kimi: { ...start.kimi, activity: kimi && { action: kimi, startedAt: time, endsAt: time + HOUR, words: "…" } },
  };
}
const show = (director: Director, ask: Ask): void => director.apply({ state: world(ask), log: [], pace: 0 });
function run(director: Director, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    director.tick(1 / 30);
    each?.();
  }
}
/** The real config without the gags at home: this is about her actions themselves, and a gag changes what she does for a moment. */
const PLAIN: Visuals = besideHim({ ...VISUALS, gags: { ...VISUALS.gags, mandoHome: {}, kimiHome: {} } });
/** The same without the scenes of his cloud, for when he's home: building them takes longer than all the rest of a page. */
const AT_HOME: Visuals = { ...PLAIN, cloud: { ...VISUALS.cloud, scenes: {} } };
// One home for every page, as building one takes a while. Each page starts with everything in it off.
const apartment = createApartment(VISUALS);
/** A page opened on this, a moment later. */
function opened(ask: Ask): Director {
  const director = createDirector(apartment, ask.mando?.[0] === "away" ? PLAIN : AT_HOME, { random: () => 0.5 });
  show(director, ask);
  run(director, 2);
  return director;
}
const bodyAt = (director: Director): Vector3 => {
  director.kimi.root.updateMatrixWorld(true);
  return director.kimi.pieces.body!.getWorldPosition(new Vector3());
};
const headOf = (director: Director): Vector3 => {
  director.mando.root.updateMatrixWorld(true);
  return director.mando.pieces.head!.localToWorld(new Vector3(0, VISUALS.characters.mando.headMiddle, 0));
};
/** The audience's right, on the floor plan, from the camera's first place. */
function audiencesRight(): Vector3 {
  const { position, target } = VISUALS.camera;
  return new Vector3(position[2] - target[2], 0, target[0] - position[0]).normalize();
}
/** From the home to the camera's first place. */
const toAudience = new Vector3(...VISUALS.camera.position).sub(new Vector3(...VISUALS.camera.target)).normalize();
/** Every point of what's drawn in one of these colours within something, in the room. */
function pointsIn(thing: Object3D, ...colors: string[]): Vector3[] {
  thing.updateWorldMatrix(true, true);
  const points: Vector3[] = [];
  thing.traverse((each) => {
    if (!(each instanceof Mesh) || !colors.some((color) => new Color(color).equals((each.material as MeshStandardMaterial).color))) return;
    const all = each.geometry.getAttribute("position");
    for (let index = 0; index < all.count; index++) points.push(new Vector3().fromBufferAttribute(all, index).applyMatrix4(each.matrixWorld));
  });
  return points;
}
/** How far points reach along a direction, from the least to the most. */
const reach = (points: readonly Vector3[], way: Vector3): number => {
  const along = points.map((point) => point.dot(way));
  return Math.max(...along) - Math.min(...along);
};
/** Everything that stands in the home: each part of the furniture, and the walls, by name. */
function standing(): [name: string, box: Box3][] {
  apartment.group.updateMatrixWorld(true);
  return [
    ...Object.entries(apartment.furniture).flatMap(([name, piece]) => (name === "frontDoor" ? [] : piece.children.filter((part) => part instanceof Mesh).map((part) => [name, part] as const))),
    ...apartment.walls.children.flatMap((wall) => wall.children).map((part) => ["a wall", part] as const),
  ].map(([name, part]) => [name, new Box3().setFromObject(part)]);
}
/** How many of an effect's particles are out. */
const particles = (director: Director, name: string): number =>
  director.group.getObjectByName("particles")!.getObjectByName(name)!.children.filter((each) => each.visible).length;

describe("the four ways Kimi talks to him", () => {
  const TALKS = ["talkToMando", "encourageOrPraise", "guiltTrip", "bringUpPastFailures"] as const;

  it("bring her round to one place beside his head, further forward, wherever he is", () => {
    const { distance, direction } = VISUALS.characters.kimi.beside.talking;
    const places: [MandoLocation, MandoActionName | null][] = [["livingArea", "watchTv"], ["kitchen", "cookMeal"], ["bedroom", "filmContent"], ["bathroom", "shower"]];
    for (const mando of places) {
      const director = opened({ mando });
      for (const kimi of TALKS) {
        show(director, { mando, kimi });
        run(director, 1);
        const beside = director.kimi.root.position.clone().sub(headOf(director));
        // Beside his camera, its light keeps her a little further out.
        const further = beside.x * direction[0] + beside.z * direction[2] - distance;
        expect(further, `${kimi}, ${mando[1]}`).toBeGreaterThan(-0.05);
        expect(further, `${kimi}, ${mando[1]}`).toBeLessThan(mando[1] === "filmContent" ? 0.2 : 0.05);
        expect(Math.abs(beside.x * direction[2] - beside.z * direction[0]), `${kimi}, ${mando[1]}`).toBeLessThan(0.05);
      }
    }
  });

  it("are told apart by height, and by which way she's turned", () => {
    const seen = Object.fromEntries(
      TALKS.map((kimi) => {
        const director = opened({ kimi });
        let height = 0;
        let count = 0;
        run(director, 5, () => {
          height += bodyAt(director).y;
          count += 1;
        });
        const toHim = headOf(director).sub(director.kimi.root.position).setY(0).normalize();
        const forward = new Vector3(0, 0, 1).applyQuaternion(director.kimi.root.quaternion);
        return [kimi, { height: height / count, turned: forward.angleTo(toHim) }];
      }),
    ) as Record<(typeof TALKS)[number], { height: number; turned: number }>;
    expect(seen.encourageOrPraise.height).toBeGreaterThan(seen.talkToMando.height + 0.1);
    // Both turned to the audience: to see her wings as she talks, and to see the list.
    expect(seen.talkToMando.turned).toBeGreaterThan(degrees(60));
    expect(seen.talkToMando.turned).toBeLessThan(degrees(110));
    expect(seen.bringUpPastFailures.turned).toBeGreaterThan(degrees(60));
    expect(seen.bringUpPastFailures.turned).toBeLessThan(degrees(100));
    expect(seen.encourageOrPraise.turned).toBeLessThan(degrees(10));
    expect(seen.guiltTrip.turned).toBeGreaterThan(degrees(130));
  });

  it("has a long list hanging from her paws only as she brings up his failures, and clear of him", () => {
    for (const mando of [["livingArea", "scrollPhone"], ["kitchen", "cookMeal"], ["livingArea", "talkToKimi"]] as const) {
      const director = opened({ mando, kimi: "bringUpPastFailures" });
      expect(held(director)).toEqual(["failureList"]);
      const list = director.kimi.root.getObjectByName("failureList")!;
      const right = audiencesRight();
      const point = new Vector3();
      run(director, 4, () => {
        director.group.updateMatrixWorld(true);
        // As the audience sees them, side by side: all of him is left of all of it.
        const edge = (thing: Object3D, side: 1 | -1): number => {
          let furthest = -Infinity;
          thing.traverseVisible((each) => {
            if (!(each instanceof Mesh)) return;
            const points = each.geometry.getAttribute("position");
            for (let index = 0; index < points.count; index += 3) furthest = Math.max(furthest, side * right.dot(point.fromBufferAttribute(points, index).applyMatrix4(each.matrixWorld)));
          });
          return side * furthest;
        };
        expect(edge(list, -1), mando[1]).toBeGreaterThan(edge(director.mando.pieces.head!, 1));
      });
      show(director, { mando });
      // Rolled up in no time.
      run(director, 0.2);
      expect(held(director)).toEqual([]);
    }
  });

  it("shows the audience the list's face, a red cross at each of four lines, and reads down it before she looks up at him", () => {
    const { parts } = VISUALS.characters.kimi.holds.failureList;
    const [sheet] = parts;
    const red = parts.filter(({ color }) => color === "#E23B3B");
    // Two strokes crossing at each line.
    const lines = new Set(red.map(({ at }) => at[1]));
    expect(lines.size).toBe(4);
    for (const line of lines) expect(red.filter(({ at }) => at[1] === line).map((stroke) => ("turn" in stroke ? stroke.turn![2] : 0))).toEqual([45, -45]);

    const director = opened({ mando: ["livingArea", "scrollPhone"], kimi: "bringUpPastFailures" });
    const list = director.kimi.root.getObjectByName("failureList")!;
    const head = director.kimi.pieces.head!;
    const nods: number[] = [];
    const turns: number[] = [];
    run(director, 4, () => {
      list.updateWorldMatrix(true, true);
      expect(new Vector3(0, 0, 1).transformDirection(list.matrixWorld).dot(toAudience)).toBeGreaterThan(0.7);
      nods.push(head.rotation.x);
      turns.push(head.rotation.y);
    });
    // The crosses stand out on that face, and are big enough to see.
    const crosses = pointsIn(list, "#E23B3B");
    const front = Math.max(...pointsIn(list, sheet!.color).filter(({ y }) => y > crosses[0]!.y - 0.05).map((point) => point.dot(new Vector3(0, 0, 1).transformDirection(list.matrixWorld))));
    expect(Math.max(...crosses.map((point) => point.dot(new Vector3(0, 0, 1).transformDirection(list.matrixWorld))))).toBeGreaterThan(front + 0.003);
    expect(reach(crosses, audiencesRight())).toBeGreaterThan(0.07);
    // Down the list, looking straight ahead of her; then up, and round to him.
    const lowest = nods.indexOf(Math.max(...nods));
    expect(nods[lowest]! - Math.min(...nods)).toBeGreaterThan(degrees(35));
    expect(Math.abs(turns[lowest]!)).toBeLessThan(degrees(10));
    const atHim = turns.indexOf(Math.min(...turns));
    expect(turns[atHim]!).toBeLessThan(degrees(-60));
    expect(nods[atHim]!).toBeLessThan(nods[lowest]! - degrees(35));
  });

  it("takes her list out only once she's beside him, and puts it away when he walks off, so it's never dragged through anything", () => {
    for (const [before, ...rooms] of [
      // She sets off from the fridge, the desk or wherever she's tidying; then he goes to another room while she's still at it.
      ["prepMeal", ["kitchen", "eatFromFridge"], ["livingArea", "watchTv"]],
      ["makePlan", ["kitchen", "cookMeal"], ["bedroom", "filmContent"]],
      ["leaveNote", ["bedroom", "filmContent"], ["kitchen", "doDishes"]],
      ["tidyApartment", ["livingArea", "scrollPhone"], ["kitchen", "eatFromFridge"]],
      ["makePlan", ["livingArea", "gamingMarathon"], ["bathroom", null]],
    ] as [KimiActionName, ...[MandoLocation, MandoActionName | null][]][]) {
      const director = opened({ mando: rooms[0]!, kimi: before });
      const solid = standing();
      const list = director.kimi.root.getObjectByName("failureList")!;
      const through = new Set<string>();
      for (const [index, mando] of rooms.entries()) {
        show(director, { mando, kimi: "bringUpPastFailures", done: 0.3 + index * 0.3 });
        let hidden = 0;
        run(director, 20, () => {
          if (!list.visible) {
            hidden += 1;
            return;
          }
          const head = headOf(director);
          // A net of points over the sheet, as far as it's unrolled.
          for (const across of [-0.13, 0, 0.13]) {
            for (let down = 0.02; down < 0.65; down += 0.07) {
              const point = list.localToWorld(new Vector3(across, -down, 0));
              for (const [name, box] of solid) if (box.containsPoint(point)) through.add(`${mando.join(" ")}: ${name}`);
              if (point.distanceTo(head) < 0.27) through.add(`${mando.join(" ")}: his head`);
            }
          }
        });
        expect(hidden, `on her way, ${mando.join(" ")}`).toBeGreaterThan(30);
        expect(held(director), `beside him, ${mando.join(" ")}`).toEqual(["failureList"]);
        expect(list.scale.y, "unrolled").toBe(1);
      }
      expect([...through], `after ${before}`).toEqual([]);
    }
  }, 300_000);

  it("never has the list in front of the ring light while he films", () => {
    const director = opened({ mando: ["bedroom", "filmContent"], kimi: "bringUpPastFailures" });
    run(director, 2);
    const list = new Box3();
    const ring = new Box3().setFromObject(apartment.furniture["ringLight"]!.getObjectByName("ring")!);
    run(director, 4, () => {
      director.group.updateMatrixWorld(true);
      list.setFromObject(director.kimi.root.getObjectByName("failureList")!);
      expect(list.min.y).toBeGreaterThan(ring.max.y);
    });
  });

  it("let out lines by her snout as she talks, hearts for praise and a huff for a guilt trip, only while she's at it", () => {
    for (const [kimi, effect] of [["talkToMando", "speech"], ["encourageOrPraise", "hearts"], ["guiltTrip", "kimiSmoke"]] as const) {
      const director = opened({ kimi });
      expect(particles(director, effect), kimi).toBeGreaterThan(0);
      show(director, {});
      run(director, VISUALS.effects[effect].life + 0.1);
      expect(particles(director, effect), `after ${kimi}`).toBe(0);
    }
    expect(particles(opened({ kimi: "talkToMando" }), "hearts")).toBe(0);
  });
});

describe("Kimi's huff at a guilt trip", () => {
  it("is one puff now and then, not a stream", () => {
    const director = opened({ kimi: "guiltTrip" });
    let puffs = 0;
    let before = new Set<Object3D>();
    run(director, 13, () => {
      const out = new Set(director.group.getObjectByName("particles")!.getObjectByName("kimiSmoke")!.children.filter((each) => each.visible));
      for (const puff of out) if (!before.has(puff)) puffs += 1;
      before = out;
    });
    // About ten in 13 seconds.
    expect(puffs).toBeGreaterThan(7);
    expect(puffs).toBeLessThan(13);
  });
});

describe("Kimi with nothing to do", () => {
  it("looks slowly about beside him, so she's plainly awake", () => {
    for (const kimi of [null, "wait"] as const) {
      const director = opened({ kimi });
      const turns: number[] = [];
      run(director, 6, () => turns.push(director.kimi.pieces.head!.rotation.y));
      expect(Math.max(...turns)).toBeGreaterThan(degrees(15));
      expect(Math.min(...turns)).toBeLessThan(degrees(-15));
    }
  });

  it("fidgets now and then: a drift to the side, a small hop, a tilt of her head", () => {
    for (const kimi of [null, "wait"] as const) {
      const director = opened({ kimi });
      const { body, head } = director.kimi.pieces;
      const [side, up, tilt]: number[][] = [[], [], []];
      run(director, 20, () => {
        side!.push(body!.position.x);
        up!.push(body!.position.y);
        tilt!.push(head!.rotation.z);
      });
      const range = (values: number[]): number => Math.max(...values) - Math.min(...values);
      expect(range(side!), `${kimi}`).toBeGreaterThan(0.2);
      // More than she bobs.
      expect(range(up!), `${kimi}`).toBeGreaterThan(0.15);
      expect(Math.max(...tilt!), `${kimi}`).toBeGreaterThan(degrees(15));
    }
  });

  it("keeps still while a line is being said, as they look at each other", () => {
    const director = opened({ kimi: null });
    const side: number[] = [];
    run(director, 20, () => {
      director.hear("mando", 1);
      side.push(director.kimi.pieces.body!.position.x);
    });
    expect(Math.max(...side.slice(60)) - Math.min(...side.slice(60))).toBeLessThan(0.02);
  });
});

/** What she holds, and what of her work shows in the room. */
const held = (director: Director): string[] =>
  director.kimi.root.getObjectByName("kimiHolds")!.children.filter((each) => each.visible).map((each) => each.name);
const lying = (director: Director): string[] =>
  director.group.getObjectByName("kimiThings")!.children.filter((each) => each.visible).map((each) => each.name);

describe("Kimi writing", () => {
  const { holds, things } = VISUALS.characters.kimi;

  it("has her pencil on the paper, for a note, a plan and an idea", () => {
    for (const [kimi, paper] of [["leaveNote", "notePaper"], ["makePlan", "planPaper"], ["prepareContentIdea", "ideaPaper"]] as const) {
      const director = opened({ mando: ["away", "workShift"], kimi, done: 0.4 });
      expect(held(director), kimi).toEqual(["pencil"]);
      expect(lying(director), kimi).toEqual([paper]);
      let lowest = Infinity;
      const sheet = director.group.getObjectByName(paper)!.getWorldPosition(new Vector3());
      run(director, 3, () => {
        director.kimi.root.updateMatrixWorld(true);
        // The pencil's own point is where it's held.
        const tip = director.kimi.root.getObjectByName("pencil")!.getWorldPosition(new Vector3());
        lowest = Math.min(lowest, tip.y - sheet.y);
        expect(Math.hypot(tip.x - sheet.x, tip.z - sheet.z), kimi).toBeLessThan(0.12);
      });
      expect(Math.abs(lowest), `${kimi}: from the paper`).toBeLessThan(0.03);
    }
    expect(holds.pencil.parts.length + things.notePaper.parts.length).toBeGreaterThan(0);
  });

  it("carries her idea to the ring light, and leaves it there", () => {
    const director = opened({ kimi: "prepareContentIdea", done: 0.5 });
    show(director, { kimi: "prepareContentIdea", done: 0.65 });
    director.tick(1 / 30);
    director.tick(1 / 30);
    expect(held(director)).toEqual(["ideaSquare"]);
    expect(lying(director)).toEqual([]);
    // Never in two places, or none, on the way.
    run(director, 8, () => expect([...held(director), ...lying(director)]).toEqual(["ideaSquare"]));
    expect(lying(director)).toEqual(["ideaSquare"]);
    // Once her action's over, only the state says whether it's there.
    show(director, { change: { help: { ...start.help, contentIdea: "…" } } });
    expect(lying(director)).toEqual(["ideaSquare"]);
    show(director, {});
    expect([...held(director), ...lying(director)]).toEqual([]);
  });

  it("shows the audience a big play sign on her idea: on the sheet, in her paws and on the ring light", () => {
    const right = audiencesRight();
    const up = toAudience.clone().cross(right);
    const writing = opened({ kimi: "prepareContentIdea", done: 0.4 });
    const stuck = opened({ kimi: "prepareContentIdea", done: 0.9 });
    // Where it was in her paws as she got to the ring light.
    const carrying = opened({ kimi: "prepareContentIdea", done: 0.5 });
    show(carrying, { kimi: "prepareContentIdea", done: 0.65 });
    const inPaws = carrying.kimi.root.getObjectByName("ideaSquare")!;
    run(carrying, 8);
    for (const [where, square] of [
      ["on the sheet", writing.group.getObjectByName("kimiThings")!.getObjectByName("ideaPaper")!],
      ["in her paws", inPaws],
      ["on the ring light", stuck.group.getObjectByName("kimiThings")!.getObjectByName("ideaSquare")!],
    ] as const) {
      const sign = pointsIn(square, VISUALS.characters.kimi.holds.ideaSquare.parts[1]!.color);
      const [wide, high] = [reach(sign, right), reach(sign, up)];
      expect(wide, where).toBeGreaterThan(0.1);
      expect(high, where).toBeGreaterThan(0.1);
      // It points to the audience's right: tall at its left end, and nearly nothing at its right.
      const left = Math.min(...sign.map((point) => point.dot(right)));
      const [start, end] = [sign.filter((point) => point.dot(right) < left + wide / 3), sign.filter((point) => point.dot(right) > left + (wide * 5) / 6)];
      expect(reach(start, up), where).toBeGreaterThan(2 * reach(end, up));
      expect(new Vector3(0, 0, 1).transformDirection(square.matrixWorld).dot(toAudience), where).toBeGreaterThan(0.6);
    }
  });

  it("sticks her idea right on the ring light", () => {
    const director = opened({ kimi: "prepareContentIdea", done: 0.9 });
    director.group.updateMatrixWorld(true);
    const ring = VISUALS.apartment.furniture.find(({ name }) => name === "ringLight")!.pieces!.find(({ name }) => name === "ring")!.parts[0]!;
    if (ring.shape !== "torus") throw new Error("the ring isn't a ring");
    const square = director.group.getObjectByName("ideaSquare")!;
    const { size } = things.ideaSquare.parts[0] as { size: readonly [number, number, number] };
    const ringPiece = apartment.furniture["ringLight"]!.getObjectByName("ring")!;
    ringPiece.updateWorldMatrix(true, false);
    const placed = director.group.getObjectByName("kimiThings")!.getObjectByName("ideaSquare") ?? square;
    let nearest = Infinity;
    for (let angle = 0; angle < 2 * Math.PI; angle += 0.02) {
      // A point in the middle of the ring's tube, as the square sees it.
      const point = placed.worldToLocal(ringPiece.localToWorld(new Vector3(Math.cos(angle) * ring.radius, Math.sin(angle) * ring.radius, 0)));
      const out = [Math.abs(point.x) - size[0] / 2, Math.abs(point.y) - size[1] / 2, Math.abs(point.z) - size[2] / 2].map((far) => Math.max(0, far));
      nearest = Math.min(nearest, Math.hypot(...out));
    }
    expect(nearest).toBeLessThan(ring.tube);
  });

  it("starts a page opened near the end at the last part", () => {
    const director = opened({ kimi: "prepareContentIdea", done: 0.9 });
    expect(held(director)).toEqual([]);
    expect(lying(director)).toEqual(["ideaSquare"]);
  });
});

describe("Kimi carrying things", () => {
  const { coffeeTable } = VISUALS.propSpots;
  /** Where the controller can be seen: on the table, under her, or in his hands. */
  const controllers = (director: Director): string[] => {
    const seen: string[] = [];
    director.group.traverse((each) => {
      if (!each.visible) return;
      if (["controllerOnTable", "carriedController", "prop:controller"].includes(each.name)) seen.push(each.name);
    });
    return seen;
  };
  const phones = (director: Director): string[] => {
    const seen = ["phoneOnNightstand", "phoneOnCouchArm", "carriedPhone"].filter((name) => director.group.getObjectByName(name)!.visible);
    let inHand = false;
    director.mando.root.traverse((each) => (inHand ||= each.name === "prop:phone" && each.visible));
    return inHand ? [...seen, "in his hand"] : seen;
  };

  it("takes his work clothes from the bed to the front door, and they stay there", () => {
    const director = opened({ mando: ["bedroom", "sleep"] });
    show(director, { mando: ["bedroom", "sleep"], kimi: "layOutWorkStuff", done: 0.05 });
    run(director, 5);
    expect([held(director), lying(director)]).toEqual([[], ["clothesOnBed"]]);
    show(director, { mando: ["bedroom", "sleep"], kimi: "layOutWorkStuff", done: 0.2 });
    run(director, 1);
    expect([held(director), lying(director)]).toEqual([["workPile"], []]);
    run(director, 14, () => expect(held(director).length + lying(director).length).toBe(1));
    expect([held(director), lying(director)]).toEqual([[], ["workClothes"]]);
    show(director, { mando: ["bedroom", "sleep"], change: { help: { ...start.help, workStuffLaidOut: true } } });
    run(director, 1);
    expect([held(director), lying(director)]).toEqual([[], ["workClothes"]]);
  });

  it("lifts the controller once she's over it, and it's in one place until she has hidden it", () => {
    const mando = ["kitchen", "cookMeal"] as const;
    const director = opened({ mando });
    // As if time ran fast: the whole action is already done, but she isn't even there.
    show(director, { mando, kimi: "hideController", done: 0.95 });
    let lifted: Vector3 | null = null;
    const order: string[] = [];
    run(director, 14, () => {
      const where = controllers(director).join(" and ") || "hidden";
      if (order.at(-1) !== where) order.push(where);
      if (where === "carriedController") lifted ??= director.kimi.root.position.clone();
    });
    expect(order).toEqual(["controllerOnTable", "carriedController", "hidden"]);
    expect(Math.hypot(lifted!.x - coffeeTable.at[0], lifted!.z - coffeeTable.at[2])).toBeLessThan(0.3);
    // Over: hidden, as the state says.
    show(director, { mando, change: { items: { ...start.items, controller: "hidden" } } });
    run(director, 1);
    expect(controllers(director)).toEqual([]);
  });

  it("shows the controller once when he sits down to play while she's hiding it", () => {
    const director = opened({ mando: ["kitchen", "cookMeal"], kimi: "hideController", done: 0.1 });
    show(director, { mando: ["kitchen", "cookMeal"], kimi: "hideController", done: 0.4 });
    run(director, 0.5);
    expect(controllers(director)).toEqual(["carriedController"]);
    show(director, { mando: ["livingArea", "gamingMarathon"], kimi: "hideController", done: 0.5 });
    run(director, 20, () => expect(controllers(director).length).toBeLessThanOrEqual(1));
    expect(controllers(director)).toEqual(["prop:controller"]);
  });

  it("hides his phone from beside the bed or the couch, wherever he fell asleep", () => {
    for (const [mando, rest] of [[["bedroom", "sleep"], "phoneOnNightstand"], [["livingArea", "nap"], "phoneOnCouchArm"]] as const) {
      const director = opened({ mando });
      expect(phones(director)).toEqual([rest]);
      show(director, { mando, kimi: "hidePhone", done: 0.1 });
      run(director, 6);
      expect(phones(director), "before she lifts it").toEqual([rest]);
      show(director, { mando, kimi: "hidePhone", done: 0.4 });
      const order: string[] = [];
      run(director, 12, () => {
        const where = phones(director).join(" and ") || "hidden";
        if (order.at(-1) !== where) order.push(where);
      });
      expect(order).toEqual(["carriedPhone", "hidden"]);
    }
  });

  it("gives his phone back to him if he wakes before she's done", () => {
    const director = opened({ mando: ["bedroom", "sleep"], kimi: "hidePhone", done: 0.1 });
    show(director, { mando: ["bedroom", "sleep"], kimi: "hidePhone", done: 0.4 });
    run(director, 0.5);
    expect(phones(director)).toEqual(["carriedPhone"]);
    show(director, { mando: ["bedroom", "scrollPhone"], kimi: "hidePhone", done: 0.5 });
    run(director, 10, () => expect(phones(director).length).toBe(1));
    expect(phones(director)).toEqual(["in his hand"]);
  });

  it("starts a page opened in the middle with the thing already lifted", () => {
    const director = opened({ mando: ["kitchen", "cookMeal"], kimi: "hideController", done: 0.6 });
    expect(controllers(director)).toEqual([]);
  });
});

describe("Kimi fussing over things", () => {
  const { kimiSpots } = VISUALS.characters;

  it("hops between points round the ring light, facing it at each, and gets it lit halfway", () => {
    const director = opened({ kimi: "setUpCamera", done: 0.3 });
    const ring = kimiSpots.camera.at;
    const places: Vector3[] = [];
    for (let picture = 0; picture < 4; picture++) {
      const { x, z } = director.kimi.root.position;
      // A new place is well apart from the others: 20 cm is a few pixels.
      const here = director.kimi.root.position.clone();
      if (places.every((place) => place.distanceTo(here) > 0.2)) places.push(here);
      const toRing = new Vector3(ring[0] - x, 0, ring[1] - z).normalize();
      expect(new Vector3(0, 0, 1).applyQuaternion(director.kimi.root.quaternion).angleTo(toRing)).toBeLessThan(degrees(40));
      run(director, 0.5);
    }
    expect(places.length).toBeGreaterThanOrEqual(3);
  });

  it("preps a meal from the fridge to the island and back, its lid on before she carries it off", () => {
    const mando = ["livingArea", "watchTv"] as const;
    const director = opened({ mando, kimi: "prepMeal", done: 0 });
    const order: string[] = [];
    for (let done = 0; done < 1; done += 1 / 900) {
      show(director, { mando, kimi: "prepMeal", done });
      director.tick(1 / 30);
      const where = [...held(director).map((name) => `carrying ${name}`), ...lying(director)].join(" and ") || "nothing";
      if (order.at(-1) !== where) order.push(where);
    }
    expect(order).toEqual(["nothing", "carrying mealOpen", "mealOpen", "mealShut", "carrying mealShut", "nothing"]);
  });
});

describe("Kimi tidying", () => {
  const { rounds } = VISUALS.characters.kimi;
  const floor = VISUALS.apartment.floorThickness;

  it("works low over the floor, cloth under her, and dashes from place to place round every room", () => {
    const director = opened({ kimi: "tidyApartment", done: 0.1 });
    const worked = new Set<number>();
    let sparkled = false;
    run(director, 45, () => {
      const { x, y, z } = director.kimi.root.position;
      expect(held(director)).toEqual(["cloth"]);
      const at = rounds.places.findIndex((place) => Math.hypot(place[0] - x, place[1] - z) < 0.02);
      if (at >= 0 && y < floor + rounds.up + 0.05) worked.add(at);
      sparkled ||= particles(director, "sparkles") > 0;
    });
    expect(worked.size).toBe(rounds.places.length);
    expect(sparkled).toBe(true);
  });

  it("leaves out a place where he's standing", () => {
    const at = VISUALS.characters.spots.livingFilm.at;
    const director = opened({ mando: ["livingArea", "filmContent"], kimi: "tidyApartment", done: 0.1 });
    let nearest = Infinity;
    run(director, 40, () => {
      const { x, y, z } = director.kimi.root.position;
      if (y < floor + rounds.up + 0.05) nearest = Math.min(nearest, Math.hypot(at[0] - x, at[1] - z));
    });
    expect(nearest).toBeGreaterThan(rounds.clearOfMando);
  });
});
