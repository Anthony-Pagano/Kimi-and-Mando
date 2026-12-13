import type { ContentOutcome, KimiActionName, MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Box3, Vector3, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { EFFECT_NAMES, MANDO_FACE_NAMES, VISUALS, degrees, faceName, type ClipName, type FloorPoint, type SpotName, type Visuals } from "../config/visuals";
import type { LogEntry, Words, WorldUpdate } from "../data/feed";
import { mockStartState } from "../data/mock-script";
import { createApartment, type Apartment } from "../scene/apartment";
import { createNavGrid } from "./nav-grid";
import { besideHim } from "./beside-him";
import { createDirector, type Director } from "./director";
import { popsFor } from "./event-pops";
import { distanceToLeg } from "./mando-moves";

const { spots, walking, kimi: kimiConfig } = VISUALS.characters;
const floor = VISUALS.apartment.floorThickness;
// The mock's morning, but with his phone on him (the mock day starts with it hidden by Kimi overnight).
const mockMorning = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
const start: WorldState = { ...mockMorning, items: { ...mockMorning.items, phone: "withMando" } };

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
/** Whether he's at one of his spots. */
const at = (director: Director, spot: SpotName): boolean => {
  const [x, z] = floorPointOf(director);
  const [spotX, spotZ] = VISUALS.characters.spots[spot].at;
  return Math.hypot(x - spotX, z - spotZ) < 0.05;
};
const kimiPosition = (director: Director): Vector3 => director.kimi.root.position.clone();
/** The middle of his head, in the room. */
const headOf = (director: Director): Vector3 => {
  director.mando.root.updateMatrixWorld(true);
  return director.mando.pieces.head!.localToWorld(new Vector3(0, VISUALS.characters.mando.headMiddle, 0));
};

/** What he holds that shows, each as "prop@grip". */
const visibleProps = (director: Director): string[] => {
  const seen: string[] = [];
  director.mando.root.traverse((each) => {
    if (each.name.startsWith("prop:") && each.visible) seen.push(`${each.name.slice(5)}@${each.parent!.name}`);
  });
  return seen;
};

/**
 * The real config without the gags. They come at moments of their own and
 * have their own tests, and each makes him or her do something else for a
 * while: here it's about what they do without one.
 */
const NO_GAGS: Visuals = besideHim({ ...VISUALS, gags: { ...VISUALS.gags, kimi: {}, mandoHome: {}, kimiHome: {} } });
/** The same without his cloud's scenes either: most of what it takes to make a director. For tests at home that make many. */
const AT_HOME: Visuals = { ...NO_GAGS, cloud: { ...VISUALS.cloud, scenes: {} } };

let director: Director;
let apartment: Apartment;
beforeEach(() => {
  // A repeatable stand-in for Math.random (a simple seeded generator).
  let seed = 1;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  apartment = createApartment(VISUALS);
  director = createDirector(apartment, NO_GAGS, { random });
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

  it("puts Kimi to the right of his head as the audience sees it, whatever he does and whichever way he faces", () => {
    const places: [MandoLocation, MandoActionName | null][] = [
      ["livingArea", null],
      ["livingArea", "gamingMarathon"],
      ["livingArea", "nap"],
      ["kitchen", "cookMeal"],
      ["kitchen", "eatInstantNoodles"],
      ["bedroom", "filmContent"],
      ["bedroom", "sleep"],
      ["bathroom", "shower"],
      ["bathroom", "scrollPhone"],
    ];
    const { position, target } = VISUALS.camera;
    // Across the screen to the right, on the floor plan: a quarter turn from the way the camera looks.
    const across = new Vector3(position[2] - target[2], 0, target[0] - position[0]).normalize();
    for (const [room, action] of places) {
      const fresh = createDirector(apartment, NO_GAGS);
      fresh.apply(update(room, action));
      fresh.tick(0);
      run(fresh, 0.5);
      const gap = kimiPosition(fresh).sub(headOf(fresh));
      const beside = new Vector3(gap.x, 0, gap.z);
      expect(Math.abs(beside.length() - 0.6), `${action}: how far`).toBeLessThan(0.02);
      expect(beside.angleTo(across), `${action}: to the right`).toBeLessThan(degrees(5));
    }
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
      if (Math.abs(director.frontDoor.rotation.y) > degrees(45)) doorOpened = true;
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
    // Once the cloud he was in has gone.
    run(director, VISUALS.cloud.goes + 0.1);
    expect(director.mando.root.visible).toBe(true);
    expect(floorPointOf(director)[0]).toBeGreaterThan(5.5); // starting outside
    run(director, 20);
    expect(floorPointOf(director)[0]).toBeCloseTo(spots.livingIdle.at[0]);
  });

  it("floats Kimi above him, not on him, when he lies down", () => {
    director.apply(update("bedroom", "sleep"));
    director.tick(0);
    run(director, 2);
    // Her feet are above the middle of his head.
    expect(kimiPosition(director).y - headOf(director).y).toBeGreaterThan(0.1);
  });

  it("keeps Kimi beside his head as he moves", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(update("kitchen", "cookMeal"));
    run(director, 25);
    expect(kimiPosition(director).distanceTo(headOf(director))).toBeLessThan(0.7);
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
    // The action here is nearly over: she has backed off to see how it looks.
    const at = VISUALS.characters.kimiSpots.cameraBack!.at;
    expect(kimiPosition(director).x).toBeCloseTo(at[0], 1);
    expect(kimiPosition(director).z).toBeCloseTo(at[1], 1);
  });

  it("shows his phone only while he has it", () => {
    director.apply(update("livingArea", null));
    expect(visibleProps(director)).toEqual(["phone@gripRight"]);
    director.apply(update("livingArea", null, { items: { controller: "livingArea", phone: "hidden" } }));
    run(director, 0.3);
    expect(visibleProps(director)).toEqual([]);
  });

  it("gets up and steps out the front of the couch, not through it", () => {
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    director.apply(update("kitchen", "cookMeal"));
    let closest = Infinity;
    run(director, 20, () => {
      const [x, z] = floorPointOf(director);
      closest = Math.min(closest, Math.hypot(x - spots.couch.from![0], z - spots.couch.from![1]));
    });
    // Right past that point (a frame's step can fall just either side of it).
    expect(closest).toBeLessThan(0.03);
  });

  it("changes course mid-walk smoothly, from where he is", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(update("bedroom", "lateNightGrind"));
    run(director, 2);
    director.apply(update("kitchen", "cookMeal"));
    let last = floorPointOf(director);
    let biggestStep = 0;
    run(director, 25, () => {
      const now = floorPointOf(director);
      biggestStep = Math.max(biggestStep, Math.hypot(now[0] - last[0], now[1] - last[1]));
      last = now;
    });
    expect(biggestStep).toBeLessThanOrEqual(walking.speed / 30 + 1e-9);
    expect(floorPointOf(director)[0]).toBeCloseTo(spots.stove.at[0]);
    expect(floorPointOf(director)[1]).toBeCloseTo(spots.stove.at[1]);
  });

  it("never walks through furniture or walls, apart from stepping into and out of a seat", () => {
    const grid = createNavGrid(createApartment(VISUALS), VISUALS);
    /** On the short step between some seat's `from` and `at`. */
    const nearSeatLeg = (point: FloorPoint): boolean =>
      Object.values(spots).some((spot) => spot.from !== undefined && distanceToLeg(point, spot.from, spot.at) < 0.05);
    const trips: [MandoLocation, MandoActionName | null][] = [
      ["bedroom", "sleep"],
      ["kitchen", "cookMeal"],
      ["bathroom", "shower"],
      ["kitchen", "eatFromFridge"],
      ["away", "workShift"],
      ["livingArea", "gamingMarathon"],
    ];
    director.apply(update("livingArea", null));
    director.tick(0);
    for (const [room, action] of trips) {
      director.apply(update(room, action));
      run(director, 30, () => {
        if (!director.mando.root.visible) return;
        const point = floorPointOf(director);
        if (!grid.isFree(point)) expect(nearSeatLeg(point), `${action} at ${point.join(", ")}`).toBe(true);
      });
    }
  });

  it("steps out of the seat he's in even if plans change again while he's getting up", () => {
    const grid = createNavGrid(createApartment(VISUALS), VISUALS);
    for (const delay of [0.1, 0.3, 0.6]) {
      const fresh = createDirector(createApartment(VISUALS), AT_HOME);
      fresh.apply(update("livingArea", "watchTv"));
      fresh.tick(0);
      fresh.apply(update("kitchen", "eatFromFridge"));
      run(fresh, delay);
      fresh.apply(update("bedroom", "sleep"));
      run(fresh, 30, () => {
        const point = floorPointOf(fresh);
        if (grid.isFree(point)) return;
        const onCouchStep = distanceToLeg(point, spots.couch.from!, spots.couch.at) < 0.05;
        const onBedStep = distanceToLeg(point, spots.bed.from!, spots.bed.at) < 0.05;
        expect(onCouchStep || onBedStep, `after ${delay} s, at ${point.join(", ")}`).toBe(true);
      });
    }
  });

  it("keeps Kimi wandering indoors when she does an action the table doesn't know, with him away", () => {
    director.apply(withKimi(update("away", "workShift"), "flyToTheMoon" as KimiActionName));
    director.tick(0);
    run(director, 20);
    expect(kimiPosition(director).x).toBeLessThan(VISUALS.apartment.rooms.livingArea.x[1]);
  });

  it("never parks Kimi inside furniture taller than she flies", () => {
    const apartment = createApartment(VISUALS);
    const wanderer = createDirector(apartment, NO_GAGS, { random: (() => {
      let seed = 7;
      return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
    })() });
    apartment.group.updateMatrixWorld(true);
    const tall = Object.values(apartment.furniture)
      .map((piece) => new Box3().setFromObject(piece))
      .filter((box) => box.max.y > floor + kimiConfig.flyHeight);
    wanderer.apply(update("away", "workShift"));
    wanderer.tick(0);
    let previous = kimiPosition(wanderer);
    run(wanderer, 300, () => {
      const now = kimiPosition(wanderer);
      // Resting (lingering at a wander point): not inside the fridge or the shower.
      if (now.distanceTo(previous) < 1e-4) {
        for (const box of tall) expect(box.containsPoint(now)).toBe(false);
      }
      previous = now;
    });
  });

  /** A turn of Mando's saying a line, heard (or not) as `words`. */
  const mandoSays = (words: Words): LogEntry => ({
    kind: "mind",
    mind: {
      at: 0,
      who: "mando",
      response: { thought: "Hmm.", speech: "Leave me alone.", action: "talkToKimi" },
      trigger: "heartbeat",
      outcome: "started",
      reason: null,
      words,
    },
  });
  /** A turn of Kimi's saying a line, heard (or not) as `words`. */
  const kimiSays = (words: Words): LogEntry => ({
    kind: "mind",
    mind: {
      at: 0,
      who: "kimi",
      response: { thought: "Come on.", speech: "Rent's due Monday.", action: "talkToMando" },
      trigger: "heartbeat",
      outcome: "started",
      reason: null,
      words,
    },
  });
  const withLog = (base: WorldUpdate, log: LogEntry[]): WorldUpdate => ({ ...base, log });
  /** The angle between where Kimi's head faces and the middle of Mando's head. */
  const headAngleToMando = (): number => {
    director.mando.root.updateMatrixWorld(true);
    director.kimi.root.updateMatrixWorld(true);
    const headAt = director.kimi.pieces.head!.getWorldPosition(new Vector3());
    const mandoAt = headOf(director);
    const forward = new Vector3(0, 0, 1).transformDirection(director.kimi.pieces.head!.matrixWorld);
    return forward.angleTo(mandoAt.sub(headAt));
  };

  it("turns Kimi's head to Mando when he says something aloud, and back once it's over", () => {
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    run(director, 5);
    const head = director.kimi.pieces.head!;
    // Only looking about by herself, not tilted or nodding.
    expect(Math.abs(head.rotation.x) + Math.abs(head.rotation.z)).toBeLessThan(degrees(2));
    expect(Math.abs(head.rotation.y)).toBeLessThanOrEqual(degrees(21));
    director.apply(withLog(update("livingArea", "talkToKimi"), [mandoSays("aloud")]));
    director.hear("mando");
    run(director, 2);
    // Turned towards him (her body, her head or both), with a curious tilt.
    const toMando = (): number => {
      director.mando.root.updateMatrixWorld(true);
      director.kimi.root.updateMatrixWorld(true);
      const headAt = director.kimi.pieces.head!.getWorldPosition(new Vector3());
      const mandoAt = headOf(director);
      const forward = new Vector3(0, 0, 1).transformDirection(director.kimi.pieces.head!.matrixWorld);
      return forward.angleTo(mandoAt.sub(headAt));
    };
    expect(toMando()).toBeLessThan(degrees(4));
    expect(Math.abs(head.rotation.z)).toBeGreaterThan(degrees(10));
    run(director, VISUALS.characters.kimi.motion.listen.seconds + 1);
    // Upright again, in between her own little tilts.
    const tilts: number[] = [];
    run(director, 4, () => tilts.push(Math.abs(head.rotation.z)));
    expect(Math.min(...tilts)).toBeLessThan(degrees(1));
  });

  it("looks him in the face, leaning in, when she's the one talking", () => {
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    run(director, 5);
    director.apply(withLog(update("livingArea", "watchTv"), [kimiSays("aloud")]));
    director.hear("kimi");
    run(director, 2);
    expect(headAngleToMando()).toBeLessThan(degrees(4));
    expect(director.kimi.pieces.body!.rotation.x).toBeGreaterThan(degrees(5));
  });

  it("reacts to a line only once it's heard, not as the turn arrives", () => {
    /** How her head is turned a while after a line has come, heard or not yet. */
    const headAfter = (line: LogEntry[], heard: boolean): number[] => {
      const fresh = createDirector(createApartment(VISUALS), AT_HOME);
      fresh.apply(update("livingArea", "watchTv"));
      fresh.tick(0);
      run(fresh, 5);
      fresh.apply(withLog(update("livingArea", "watchTv"), line));
      if (heard) fresh.hear("kimi");
      run(fresh, 2);
      const { x, y, z } = fresh.kimi.pieces.head!.rotation;
      return [x, y, z];
    };
    const quiet = headAfter([], false);
    expect(headAfter([kimiSays("aloud")], false)).toEqual(quiet);
    expect(headAfter([kimiSays("aloud")], true)).not.toEqual(quiet);
  });

  it("knows who is where they'll say their line: at their place, or on the way out", () => {
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    expect([director.inPlace("mando"), director.inPlace("kimi")]).toEqual([true, true]);
    director.apply(update("kitchen", "cookMeal"));
    run(director, 1);
    expect(director.inPlace("mando")).toBe(false);
    run(director, 15);
    expect([director.inPlace("mando"), director.inPlace("kimi")]).toEqual([true, true]);
    // Leaving: he says it as he goes.
    director.apply(update("away", "workShift"));
    run(director, 0.5);
    expect(director.inPlace("mando")).toBe(true);
    for (let seconds = 0; director.mando.root.visible && seconds < 30; seconds += 0.1) run(director, 0.1);
    // Alone she just flies about: one place is as good as another, also on her way between two.
    run(director, 12);
    run(director, 20, () => expect(director.inPlace("kimi")).toBe(true));
    // On her way to do something for him.
    const alone = update("away", "workShift");
    director.apply({ ...alone, state: { ...alone.state, kimi: { ...alone.state.kimi, activity: { action: "leaveNote", startedAt: 1, endsAt: 2, words: "" } } } });
    director.tick(1 / 60);
    expect(director.inPlace("kimi")).toBe(false);
  });

  it("keeps the stage empty until the world is known", () => {
    const waiting = createDirector(createApartment(VISUALS), AT_HOME);
    waiting.tick(1 / 60);
    expect(waiting.group.visible).toBe(false);
    waiting.apply(update("livingArea", "watchTv"));
    waiting.tick(1 / 60);
    expect(waiting.group.visible).toBe(true);
  });

  it("beats Kimi's wings faster while she flies across the room than while she hovers", () => {
    /** Upward passes of her left wing through its resting angle in `seconds`. */
    const beats = (seconds: number): number => {
      const wing = director.kimi.pieces.wingLeft!;
      const rest = kimiConfig.model.children!.find((piece) => piece.name === "wingLeft")!.turn![2];
      let count = 0;
      let before = wing.rotation.z - degrees(rest);
      run(director, seconds, () => {
        const now = wing.rotation.z - degrees(rest);
        if (before < 0 && now >= 0) count++;
        before = now;
      });
      return count;
    };
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    run(director, 20);
    const hovering = beats(2);
    // Kimi flies off to the desk across the apartment.
    director.apply(withKimi(update("livingArea", "watchTv"), "makePlan"));
    run(director, 0.5);
    const flying = beats(1.5);
    expect(flying / 1.5).toBeGreaterThan(hovering / 2 + 1);
  });

  it("plays walk on the way and the spot's clip once he's there", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    expect(director.mandoClip).toBe("idle");
    director.apply(update("livingArea", "watchTv"));
    run(director, 0.5);
    expect(director.mandoClip).toBe("walk");
    run(director, 20);
    expect(director.mandoClip).toBe("watch");
  });

  it("really swings his legs on every walk, not just the first", () => {
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    for (const [room, action] of [["bedroom", "sleep"], ["kitchen", "cookMeal"]] as const) {
      director.apply(update(room, action));
      let widest = 0;
      run(director, 3, () => {
        widest = Math.max(widest, Math.abs(director.mando.pieces.legLeft!.rotation.x));
      });
      expect(widest, `walking to the ${room}`).toBeGreaterThan(degrees(15));
      run(director, 30);
    }
  });

  it("changes clip where he is when only his action changes", () => {
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    const seat = floorPointOf(director);
    // The couch is also where he scrolls his phone in the living area.
    director.apply(update("livingArea", "scrollPhone"));
    // Half way through the blend: lifting his phone, not snapping to it.
    run(director, VISUALS.characters.mando.clips.blendSeconds / 2);
    const phoneArm = director.mando.pieces.armRight!.rotation.x;
    expect(phoneArm).toBeLessThan(degrees(-45));
    expect(phoneArm).toBeGreaterThan(degrees(-80));
    run(director, 2);
    expect(director.mandoClip).toBe("sitPhone");
    expect(director.mando.pieces.armRight!.rotation.x).toBeLessThan(degrees(-85));
    expect(floorPointOf(director)).toEqual(seat);
    // Talking to Kimi from the couch: he stays seated.
    director.apply(update("livingArea", "talkToKimi"));
    run(director, 2);
    expect(director.mandoClip).toBe("sitTalk");
    expect(director.mando.pieces.legs!.rotation.x).toBeCloseTo(degrees(-90));
  });

  it("gets up off the bed smoothly: no jump in height", () => {
    director.apply(update("bedroom", "sleep"));
    director.tick(0);
    const body = director.mando.pieces.body!;
    const lying = body.position.y;
    expect(lying).toBeGreaterThan(0.5);
    director.apply(update("bedroom", null));
    const { hop } = VISUALS.characters;
    // He starts and ends each move gently, so he's quicker than that in between.
    const mostPerFrame = (3 * lying) / ((hop.lieSeconds + hop.seconds) * 30);
    // From his height before the update: the director moves him in `apply` too.
    let before = lying;
    expect(Math.abs(body.position.y - before)).toBeLessThan(mostPerFrame * 1.05);
    run(director, hop.lieSeconds + hop.seconds + 0.2, () => {
      expect(Math.abs(body.position.y - before)).toBeLessThan(mostPerFrame * 1.05);
      before = body.position.y;
    });
    expect(body.position.y).toBeCloseTo(0);
  });

  it("shows the moods on new turns: his face, her smoke, and keeps them when a turn has none", () => {
    const withMood = (who: "mando" | "kimi", mood: string | undefined, at: number): LogEntry => ({
      kind: "mind",
      mind: {
        at,
        who,
        response: { thought: "…", speech: "", action: who === "mando" ? "scrollPhone" : "wait", ...(mood ? { mood } : {}) },
        trigger: "heartbeat",
        outcome: "started",
        reason: null,
        words: null,
      } as never,
    });
    const faceShown = (): string[] =>
      MANDO_FACE_NAMES.map(faceName).filter((name) => director.mando.pieces[name]!.visible);
    const smoke = (): number => director.group.getObjectByName("kimiSmoke")!.children.filter((child) => child.visible).length;

    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    expect(director.moods).toEqual({ mando: "bored", kimi: "calm" });
    expect(faceShown()).toEqual(["faceBored"]);
    run(director, 2);
    expect(smoke()).toBe(0);

    director.apply(withLog(update("livingArea", "scrollPhone"), [withMood("mando", "smug", 1), withMood("kimi", "frustrated", 2)]));
    run(director, 2);
    expect(faceShown()).toEqual(["faceSmug"]);
    expect(smoke()).toBeGreaterThan(0);

    director.apply(withLog(update("livingArea", "scrollPhone"), [withMood("mando", undefined, 3)]));
    run(director, 1);
    expect(director.moods).toEqual({ mando: "smug", kimi: "frustrated" });
    expect(faceShown()).toEqual(["faceSmug"]);
  });

  it("catches up on a backlog: the latest moods show, and Kimi doesn't react to old lines", () => {
    const said = (who: "mando" | "kimi", mood: string, at: number): LogEntry => ({
      kind: "mind",
      mind: {
        at,
        who,
        response: { thought: "…", speech: "Hey.", action: who === "mando" ? "talkToKimi" : "talkToMando", mood },
        trigger: "heartbeat",
        outcome: "started",
        reason: null,
        words: "aloud",
      } as never,
    });
    director.apply(update("livingArea", "watchTv"));
    director.tick(0);
    const head = director.kimi.pieces.head!;
    run(director, 1);
    const before = head.rotation.clone();
    director.catchUp([said("mando", "guilty", 1), said("kimi", "fed up", 2)]);
    expect(director.moods).toEqual({ mando: "guilty", kimi: "fed up" });
    expect(director.mando.pieces.faceGuilty!.visible).toBe(true);
    // A backlog is the whole history now: one with no moods (a new game) starts them over.
    director.catchUp([said("kimi", "", 3)]);
    expect(director.moods).toEqual({ mando: "bored", kimi: "calm" });
    director.catchUp([said("mando", "guilty", 1), said("kimi", "fed up", 2)]);
    // No one said anything just now: her head keeps doing what it was.
    run(director, 1);
    expect(Math.abs(head.rotation.y - before.y)).toBeLessThan(0.05);
  });

  describe("when his followers answer", () => {
    const POPS = ["popHearts", "popStars", "popFewHearts", "popPuff", "popArrows"];
    const posted = (outcome: ContentOutcome): LogEntry => ({ kind: "event", event: { type: "contentPosted", at: 1, video: { filmedAt: 0, title: "Me and my fridge" }, outcome, coins: 1, followers: 2 } });
    const checked = (gained: number): LogEntry => ({ kind: "event", event: { type: "statsChecked", at: 1, followers: 100, gained } });
    const withLog = (base: WorldUpdate, log: LogEntry[]): WorldUpdate => ({ ...base, log });
    const particlesOf = (name: string): Object3D[] => director.group.getObjectByName(name)!.children;
    /** How many of each come out over the next few seconds. */
    const comeOut = (): Record<string, number> => {
      const count: Record<string, number> = {};
      const out = new Set<Object3D>();
      run(director, 4, () => {
        for (const name of POPS) {
          for (const each of particlesOf(name)) {
            if (each.visible && !out.has(each)) count[name] = (count[name] ?? 0) + 1;
            if (each.visible) out.add(each);
            else out.delete(each);
          }
        }
      });
      return count;
    };

    it("bursts once for each event, as the event says", () => {
      director.apply(update("livingArea", "postContent"));
      const cases: [LogEntry, Record<string, number>][] = [
        [posted("viral"), { popHearts: 7, popStars: 7 }],
        [posted("big"), { popHearts: 7 }],
        [posted("decent"), { popFewHearts: 5 }],
        [posted("eh"), { popArrows: 4 }],
        [{ kind: "event", event: { type: "videoResult", at: 1, video: { filmedAt: 0, title: "Fridge" }, outcome: "dead", coins: 0, views: 3, likes: 0 } }, { popPuff: 1 }],
        [posted("dead"), { popPuff: 1 }],
        [checked(4), { popArrows: 4 }],
        [checked(0), { popPuff: 1 }],
        [checked(-4), { popPuff: 1 }],
      ];
      for (const [entry, expected] of cases) {
        director.apply(withLog(update("livingArea", "postContent"), [entry]));
        expect(comeOut()).toEqual(expected);
      }
    });

    it("doesn't burst for anything that was there when the page opened, nor for a turn the world refused", () => {
      director.catchUp([posted("viral")]);
      director.apply(withLog(update("livingArea", "postContent"), [posted("viral")]));
      expect(comeOut()).toEqual({});
      director.catchUp([posted("viral")]);
      const refused = { kind: "mind", mind: { at: 2, who: "mando", response: { thought: "…", speech: "", action: "postContent" }, trigger: "heartbeat", outcome: "rejected", reason: "No.", words: null } } as never;
      director.apply(withLog(update("livingArea", "postContent"), [refused]));
      expect(comeOut()).toEqual({});
    });

    it("slumps or cheers when the rent is taken, if he's on his phone, with nothing bursting out of it; not asleep, nor out", () => {
      const taken = (type: "rentPaid" | "evicted"): LogEntry =>
        type === "evicted" ? { kind: "event", event: { type, at: 1, coinsTaken: 91, followersLost: 21 } } : { kind: "event", event: { type, at: 1, rent: 100, coinsLeft: 12 } };
      const clipsAt = (base: WorldUpdate, type: "rentPaid" | "evicted"): Set<string> => {
        director = createDirector(createApartment(VISUALS), AT_HOME);
        director.apply(base);
        run(director, 2);
        director.apply(withLog(base, [taken(type)]));
        const clips = new Set<string>();
        run(director, 1, () => clips.add(director.mandoClip ?? "none"));
        expect(comeOut()).toEqual({});
        return clips;
      };
      expect(clipsAt(update("livingArea", "scrollPhone"), "evicted")).toEqual(new Set(["slump"]));
      expect(clipsAt(update("livingArea", "scrollPhone"), "rentPaid")).toEqual(new Set(["cheer"]));
      for (const base of [update("bedroom", "sleep"), update("away", "workShift")]) expect(clipsAt(base, "evicted").has("slump")).toBe(false);
    });

    const staysFor = (entry: LogEntry): number => VISUALS.popReactions[popsFor([entry])[0]!].seconds;

    it("doesn't burst while he's out of the home, nor once he's back", () => {
      director.apply(update("away", "workShift"));
      run(director, 0.5);
      director.apply(withLog(update("away", "workShift"), [posted("viral"), checked(4)]));
      expect(comeOut()).toEqual({});
      director.apply(update("livingArea", "scrollPhone"));
      run(director, 12, () => expect(director.mandoClip).not.toBe("cheer"));
    });

    it("means nothing to him without his phone, or when he has gone on to something else before it comes", () => {
      const noPhone = { items: { ...start.items, phone: "hidden" } } as const;
      for (const [doing, change] of [["postContent", noPhone], ["watchTv", {}]] as const) {
        for (const before of [0.5, 8]) {
          director = createDirector(createApartment(VISUALS), AT_HOME);
          director.apply(update("kitchen", "doDishes", change));
          run(director, 0.5);
          director.apply(update("livingArea", doing, change));
          // On his way there, and there.
          run(director, before);
          director.apply(withLog(update("livingArea", doing, change), [posted("viral")]));
          run(director, 8, () => expect(director.mandoClip, `${doing} after ${before} s`).not.toBe("cheer"));
        }
      }
    });

    // He used to turn round at once. In fast-forward the next thing has always begun by the time the news is there, so he never reacted.
    it("goes on to his seat with news that comes on the way, wherever he's wanted next, and then goes there", () => {
      const idle = VISUALS.characters.spots.kitchenIdle.at;
      const fromHome = (): number => Math.hypot(floorPointOf(director)[0] - idle[0], floorPointOf(director)[1] - idle[1]);
      director.apply(update("kitchen", null));
      run(director, 0.5);
      director.apply(update("livingArea", "postContent"));
      run(director, 3.5);
      expect(fromHome()).toBeGreaterThan(0.5);
      director.apply(withLog(update("kitchen", null), [posted("dead")]));
      let slumped = 0;
      run(director, VISUALS.newsKeeps + staysFor(posted("dead")), () => {
        if (director.mandoClip !== "slump") return;
        slumped += 1 / 30;
        expect(at(director, "couch")).toBe(true);
      });
      expect(slumped).toBeGreaterThan(staysFor(posted("dead")) - 0.1);
      run(director, 8);
      expect(fromHome()).toBeLessThan(0.1);
    });

    /** Every kind of news, and what he should do about it. */
    const LOST = checked(-4);
    const NEWS: readonly [LogEntry, ClipName | null][] = [
      [posted("viral"), "cheer"],
      [posted("big"), "cheer"],
      [posted("decent"), "cheer"],
      [posted("eh"), null],
      [posted("dead"), "slump"],
      [checked(4), "cheer"],
      [LOST, "slump"],
      [checked(0), null],
    ];

    it("cheers or slumps from the moment of the burst, or just looks if there's nothing to react to, and only then goes on", () => {
      for (const [entry, reaction] of NEWS) {
        director = createDirector(createApartment(VISUALS), AT_HOME);
        director.apply(update("livingArea", "postContent"));
        run(director, 0.5);
        const from = floorPointOf(director);
        director.apply(withLog(update("kitchen", "cookMeal"), [entry]));
        const name = JSON.stringify(entry);
        expect(director.mandoClip, name).toBe(reaction ?? "phoneUp");
        run(director, staysFor(entry) - 0.1);
        expect(floorPointOf(director), name).toEqual(from);
        expect(director.mandoClip, name).toBe(reaction ?? "phoneUp");
        // Lost followers are a chart, whatever he had on his phone before.
        expect(visibleProps(director), name).toEqual([entry === LOST ? "phoneChart@gripRight" : "phonePost@gripRight"]);
        run(director, 1);
        expect(director.mandoClip, name).toBe("walk");
        expect(floorPointOf(director), name).not.toEqual(from);
      }
    });

    it("has a falling chart on his phone only once the news is that he lost followers, and until he goes on", () => {
      /** Which charts show on the phone in his claws. */
      const charts = (): string[] => {
        const seen: string[] = [];
        director.mando.root.traverseVisible((each) => {
          if (each.name === "rising" || each.name === "falling") seen.push(each.name);
        });
        return seen;
      };
      for (const [gained, shown] of [[-4, "falling"], [0, "rising"], [4, "rising"]] as const) {
        director = createDirector(createApartment(VISUALS), AT_HOME);
        director.apply(update("livingArea", "checkFollowerStats"));
        run(director, 3, () => expect(charts(), `${gained}`).toEqual(["rising"]));
        director.apply(withLog(update("livingArea", "checkFollowerStats"), [checked(gained)]));
        run(director, staysFor(checked(gained)) - 0.1, () => expect(charts(), `${gained}`).toEqual([shown]));
        // Still at it after that, he looks at his numbers as before.
        run(director, 1);
        expect(charts(), `${gained}`).toEqual(["rising"]);
      }
    });

    /** Off from filming to post it, and the news is there before he is. */
    const newsOnTheWay = (next: WorldUpdate): void => {
      director.apply(update("livingArea", "filmContent"));
      run(director, 0.5);
      director.apply(update("livingArea", "postContent"));
      run(director, 0.5);
      expect(director.mandoClip).toBe("walk");
      director.apply(withLog(next, [posted("viral")]));
    };
    const out = (): number => POPS.reduce((sum, name) => sum + particlesOf(name).filter((each) => each.visible).length, 0);

    it("keeps news that comes while he's on his way until he's sitting there, and then bursts and cheers at once", () => {
      newsOnTheWay(update("livingArea", null));
      let [burst, cheered, time] = [Infinity, Infinity, 0];
      run(director, VISUALS.newsKeeps, () => {
        time += 1 / 30;
        if (out() > 0) burst = Math.min(burst, time);
        if (director.mandoClip === "cheer") cheered = Math.min(cheered, time);
      });
      expect(burst).toBeGreaterThan(0.5);
      expect(burst).toBeLessThan(VISUALS.newsKeeps);
      expect(Math.abs(burst - cheered)).toBeLessThan(0.05);
      // And then on with nothing to do.
      run(director, 3);
      expect(director.mandoClip).not.toBe("cheer");
      expect(director.inPlace("mando") || director.mandoClip === "walk").toBe(true);
    });

    it("reacts first when the next thing has begun already, and only once he's sitting", () => {
      for (const next of [update("kitchen", "cookMeal"), update("livingArea", "watchTv"), update("away", "workShift")]) {
        director = createDirector(createApartment(VISUALS), AT_HOME);
        newsOnTheWay(next);
        let cheered = 0;
        run(director, 8, () => {
          if (director.mandoClip !== "cheer") return;
          cheered += 1 / 30;
          // In his seat, not on his feet.
          expect(at(director, "couch")).toBe(true);
        });
        expect(cheered).toBeGreaterThan(VISUALS.newsGets - 0.1);
        run(director, 15);
        expect(director.inPlace("mando")).toBe(true);
      }
    });

    it("drops it when it's too old, and goes on", () => {
      // From the far end of the home it's old before he's there.
      director.apply(update("bedroom", "sleep"));
      run(director, 0.5);
      director.apply(update("livingArea", "postContent"));
      run(director, 0.5);
      director.apply(withLog(update("livingArea", null), [posted("viral")]));
      run(director, 12, () => {
        expect(out()).toBe(0);
        expect(director.mandoClip).not.toBe("cheer");
      });
    });

    it("isn't in place to say his next line while he's still taking the news in", () => {
      director.apply(update("livingArea", "postContent"));
      run(director, 0.5);
      director.apply(withLog(update("kitchen", "cookMeal"), [posted("dead")]));
      run(director, 1);
      expect(director.inPlace("mando")).toBe(false);
    });

    it("stops reacting if he stays where he is", () => {
      director.apply(update("livingArea", "postContent"));
      run(director, 0.5);
      director.apply(withLog(update("livingArea", "scrollPhone"), [posted("dead")]));
      expect(director.mandoClip).toBe("slump");
      run(director, staysFor(posted("dead")) + 0.1);
      expect(director.mandoClip).toBe("sitPhone");
    });

    it("reacts in full to news that comes as the posting itself runs out", () => {
      const posting = update("livingArea", "postContent");
      const ending = { ...posting, state: { ...posting.state, time: 1 }, pace: 1, until: 1 };
      director.apply(posting);
      run(director, 0.5);
      director.apply(withLog(ending, [posted("dead")]));
      run(director, staysFor(posted("dead")) - 0.1);
      expect(director.mandoClip).toBe("slump");
    });

    // It used to be cut after a third of what's next, however short: in fast-forward that was over before it could be seen. Now it always gets `newsGets` seconds.
    it("stays for less of it when what's next is short and somewhere else, but long enough to see, and hurries there", () => {
      // Cooking takes three real seconds here: a third of that is gone long before he's done.
      const start = update("kitchen", "cookMeal");
      const activity = start.state.mando.activity!;
      const pace = (activity.endsAt - activity.startedAt) / 3000;
      const state = { ...start.state, time: activity.startedAt };
      director.apply(update("livingArea", "postContent"));
      run(director, 0.5);
      director.apply({ state, log: [posted("dead")], pace, until: activity.endsAt });
      run(director, VISUALS.newsGets - 0.1);
      expect(director.mandoClip).toBe("slump");
      run(director, 0.2);
      expect(director.mandoClip).not.toBe("slump");
      let [last, fastest] = [floorPointOf(director), 0];
      run(director, 2, () => {
        const at = floorPointOf(director);
        fastest = Math.max(fastest, Math.hypot(at[0]! - last[0]!, at[1]! - last[1]!) * 60);
        last = at;
      });
      expect(fastest).toBeGreaterThan(VISUALS.characters.walking.speed * 1.2);
    });

    it("slumps all the way through when what's next is in the same seat, however short", () => {
      const start = update("livingArea", "watchTv");
      const activity = start.state.mando.activity!;
      director.apply(update("livingArea", "postContent"));
      run(director, 0.5);
      director.apply({ state: { ...start.state, time: activity.startedAt }, log: [posted("dead")], pace: (activity.endsAt - activity.startedAt) / 4000, until: activity.endsAt });
      // Shorter than this and it's over as his head has only just gone down.
      expect(staysFor(posted("dead"))).toBeGreaterThanOrEqual(3);
      run(director, staysFor(posted("dead")) - 0.1);
      expect(director.mandoClip).toBe("slump");
      run(director, 0.2);
      expect(director.mandoClip).toBe("watch");
    });
  });

  describe("looking at each other", () => {
    /** How far (radians) his face points from the middle of her head. */
    const offHer = (): number => {
      director.group.updateMatrixWorld(true);
      const face = new Vector3(0, 0, 1).transformDirection(director.mando.pieces.head!.matrixWorld);
      return face.angleTo(director.kimi.pieces.head!.getWorldPosition(new Vector3()).sub(headOf(director)));
    };

    it("he turns his head to her while a line shows, and back to what he's doing after", () => {
      const talk = withKimi(update("livingArea", null), "talkToMando");
      director.apply(talk);
      run(director, 3);
      const before = offHer();
      expect(before).toBeGreaterThan(degrees(25));
      director.hear("kimi", 3);
      run(director, 0.9);
      expect(offHer()).toBeLessThan(degrees(15));
      run(director, 4);
      expect(Math.abs(offHer() - before)).toBeLessThan(degrees(8));
    });

    it("he looks at her all the time he talks to her, but not asleep, nor on his way", () => {
      director.apply(update("livingArea", "talkToKimi"));
      run(director, 3);
      expect(offHer()).toBeLessThan(degrees(15));
      for (const [room, action] of [["bedroom", "sleep"], ["kitchen", "cookMeal"]] as const) {
        const [heard, quiet] = [0, 1].map(() => {
          const each = createDirector(createApartment(VISUALS), AT_HOME, { random: () => 0.5 });
          if (action !== "sleep") each.apply(update("bedroom", null));
          each.apply(update(room, action));
          return each;
        }) as [Director, Director];
        // Not even for a guilt trip.
        heard.hear("kimi", 5, "guiltTrip");
        for (const each of [heard, quiet]) run(each, 1);
        expect(heard.mando.pieces.head!.quaternion.angleTo(quiet.mando.pieces.head!.quaternion), action).toBeLessThan(degrees(0.1));
      }
    });

    it("he nods when she talks to him, looks away from a guilt trip, and his head sinks at his failures", () => {
      const { mando } = VISUALS.characters;
      const noAnswers = { ...NO_GAGS, characters: { ...VISUALS.characters, mando: { ...mando, gaze: { ...mando.gaze, answers: {} } } } };
      for (const [action, least] of [["talkToMando", 8], ["guiltTrip", 20], ["bringUpPastFailures", 5]] as const) {
        const [answers, doesnt] = [NO_GAGS, noAnswers].map((visuals) => {
          const each = createDirector(createApartment(VISUALS), visuals, { random: () => 0.5 });
          each.apply(withKimi(update("livingArea", null), action));
          run(each, 3);
          each.hear("kimi", 5, action);
          return each;
        }) as [Director, Director];
        let most = 0;
        for (let t = 0; t < 3; t += 1 / 30) {
          for (const each of [answers, doesnt]) each.tick(1 / 30);
          most = Math.max(most, answers.mando.pieces.head!.quaternion.angleTo(doesnt.mando.pieces.head!.quaternion));
        }
        expect(most, action).toBeGreaterThan(degrees(least));
      }
    });

    /** The furthest his head gets (radians) from where a second Mando has his, one who is told nothing, in the three seconds after this line. */
    const answersWith = (world: WorldUpdate, ...line: Parameters<Director["hear"]>): number => {
      const pair = [0, 1].map(() => {
        const each = createDirector(createApartment(VISUALS), AT_HOME, { random: () => 0.5 });
        each.apply(world);
        run(each, 3);
        return each;
      }) as [Director, Director];
      pair[0].hear(...line);
      let most = 0;
      for (let t = 0; t < 3; t += 1 / 30) {
        for (const each of pair) each.tick(1 / 30);
        most = Math.max(most, pair[0].mando.pieces.head!.quaternion.angleTo(pair[1].mando.pieces.head!.quaternion));
      }
      return most;
    };

    it("he answers the line he hears, by the action it was said with, whatever she's at by then", () => {
      // He's talking to her, so he looks at her all along: only his answer is different.
      const praising = withKimi(update("livingArea", "talkToKimi"), "encourageOrPraise");
      const guilt = answersWith(withKimi(update("livingArea", "talkToKimi"), "guiltTrip"), "kimi", 5, "guiltTrip");
      expect(guilt).toBeGreaterThan(degrees(20));
      expect(answersWith(praising, "kimi", 5, "guiltTrip")).toBeCloseTo(guilt, 1);
      // Said with something he has no answer to.
      expect(answersWith(praising, "kimi", 5, "leaveNote")).toBeLessThan(degrees(0.1));
    });

    it("he doesn't answer his own line", () => {
      // Her action, as a check: his own has no answer anyway.
      expect(answersWith(withKimi(update("livingArea", "talkToKimi"), "guiltTrip"), "mando", 5, "guiltTrip")).toBeLessThan(degrees(0.1));
    });

    it("he neither looks at her nor answers while he's still taking in news", () => {
      const pair = [0, 1].map(() => {
        const each = createDirector(createApartment(VISUALS), AT_HOME, { random: () => 0.5 });
        each.apply(update("livingArea", "postContent"));
        run(each, 1);
        each.apply({ ...update("livingArea", "postContent"), log: [{ kind: "event", event: { type: "contentPosted", at: 1, video: { filmedAt: 0, title: "Me and my fridge" }, outcome: "dead", coins: 1, followers: 2 } }] });
        run(each, 0.2);
        return each;
      }) as [Director, Director];
      const apart = (): number => pair[0].mando.pieces.head!.quaternion.angleTo(pair[1].mando.pieces.head!.quaternion);
      pair[0].hear("kimi", 5, "guiltTrip");
      const slumps = VISUALS.popReactions.dead.seconds;
      for (let t = 0.3; t < slumps - 0.1; t += 1 / 30) {
        for (const each of pair) each.tick(1 / 30);
        expect(apart()).toBeLessThan(degrees(0.1));
      }
      // Then he does look, as the line is still there.
      for (const each of pair) run(each, 1);
      expect(apart()).toBeGreaterThan(degrees(10));
    });

    it("he looks at her as he comes home, if she's there by the door, and not for long", () => {
      /** How far his head is from where his walk has it, most over the first two seconds and over the next few: home to Kimi by the door, or at work of her own. */
      const turnsToHer = (kimiBusy: boolean): readonly [number, number] => {
        const { mando } = VISUALS.characters;
        const never = { ...NO_GAGS, characters: { ...VISUALS.characters, mando: { ...mando, gaze: { ...mando.gaze, greets: { ...mando.gaze.greets, seconds: 0 } } } } };
        const pair = [NO_GAGS, never].map((visuals) => {
          const each = createDirector(createApartment(VISUALS), visuals, { random: () => 0.5 });
          const shift = update("away", "workShift");
          const { startedAt, endsAt } = shift.state.mando.activity!;
          // Back in eight real seconds.
          const pace = (endsAt - startedAt) / 8000;
          const nearlyBack = { ...shift, state: { ...shift.state, time: startedAt }, pace, until: endsAt };
          each.apply(kimiBusy ? withKimi(nearlyBack, "makePlan") : nearlyBack);
          run(each, 7.9);
          each.apply(kimiBusy ? withKimi(update("livingArea", null), "makePlan") : update("livingArea", null));
          // He comes in once the cloud he was in has gone.
          for (let t = 0; t < 2 && !each.mando.root.visible; t += 1 / 30) each.tick(1 / 30);
          expect(each.mando.root.visible).toBe(true);
          return each;
        }) as [Director, Director];
        return [mando.gaze.greets.seconds, 4].map((seconds, part) => {
          let most = 0;
          for (let t = 0; t < seconds; t += 1 / 30) {
            for (const each of pair) each.tick(1 / 30);
            if (part === 0 || t > 1) most = Math.max(most, pair[0].mando.pieces.head!.quaternion.angleTo(pair[1].mando.pieces.head!.quaternion));
          }
          return most;
        }) as [number, number];
      };
      const [comingIn, after] = turnsToHer(false);
      expect(comingIn).toBeGreaterThan(degrees(35));
      expect(comingIn).toBeLessThan(degrees(60));
      expect(after).toBeLessThan(degrees(3));
      expect(Math.max(...turnsToHer(true))).toBeLessThan(degrees(0.1));
    });

    it("he nods at praise, twice", () => {
      director.apply(withKimi(update("livingArea", null), "encourageOrPraise"));
      run(director, 3);
      director.hear("kimi", 4, "encourageOrPraise");
      run(director, 0.95);
      const heights: number[] = [];
      run(director, 1.3, () => {
        director.mando.root.updateMatrixWorld(true);
        heights.push(new Vector3(0, 0, 1).transformDirection(director.mando.pieces.head!.matrixWorld).y);
      });
      const dips = heights.filter((y, i) => i > 0 && i < heights.length - 1 && y < heights[i - 1]! && y <= heights[i + 1]!);
      expect(dips).toHaveLength(2);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.12);
    });
  });

  describe("when he finds what he was searching for", () => {
    const finds = (item: "phone" | "controller", caughtKimi: boolean): LogEntry => ({ kind: "event", event: { type: "itemFound", at: 1, item, searching: true, caughtKimi } });
    const searching = (hidden: "phone" | "controller"): WorldUpdate => {
      const base = update("livingArea", "searchForItem", { items: { ...start.items, [hidden]: "hidden" } });
      // At the last of his stops, in the living area.
      const activity = { ...base.state.mando.activity!, startedAt: 0, endsAt: 1000 };
      return { ...base, state: { ...base.state, time: 900, mando: { ...base.state.mando, activity } } };
    };
    const onTable = (): boolean => {
      let seen = false;
      director.group.traverse((each) => (seen ||= each.name === "controllerOnTable" && each.visible));
      return seen;
    };
    const apart = (): number => Math.hypot(kimiPosition(director).x - headOf(director).x, kimiPosition(director).z - headOf(director).z);

    it("holds it up where he is, and only then goes on", () => {
      for (const [item, caught] of [["phone", false], ["controller", true]] as const) {
        director = createDirector(createApartment(VISUALS), AT_HOME);
        director.apply(searching(item));
        run(director, 2);
        const from = floorPointOf(director);
        director.apply({ ...update("livingArea", "watchTv"), log: [finds(item, caught)] });
        expect(director.mandoClip).toBe("found");
        run(director, (caught ? VISUALS.found.seconds.caught : VISUALS.found.seconds.unseen) - 0.1);
        expect(director.mandoClip, item).toBe("found");
        expect(floorPointOf(director), item).toEqual(from);
        expect(visibleProps(director), item).toEqual([`${item}@gripRight`]);
        if (item === "controller") expect(onTable()).toBe(false);
        run(director, 1);
        expect(director.mandoClip, item).not.toBe("found");
        if (item === "controller") expect(onTable()).toBe(true);
        // And it's out of his claws for good.
        run(director, 8);
        expect(visibleProps(director), item).toEqual([]);
      }
    });

    it("looks at Kimi if he has worked out it was her, and she turns her back; if not, neither does", () => {
      const after = (caught: boolean): { off: number; turned: number } => {
        director = createDirector(createApartment(VISUALS), AT_HOME);
        director.apply(searching("controller"));
        run(director, 2);
        director.apply({ ...update("livingArea", null), log: [finds("controller", caught)] });
        run(director, caught ? 2.4 : 1.5);
        director.group.updateMatrixWorld(true);
        const face = new Vector3(0, 0, 1).transformDirection(director.mando.pieces.head!.matrixWorld).setY(0);
        const toHer = kimiPosition(director).sub(headOf(director)).setY(0);
        const hers = new Vector3(0, 0, 1).applyQuaternion(director.kimi.root.quaternion);
        return { off: face.angleTo(toHer), turned: hers.angleTo(toHer.clone().negate()) };
      };
      const [caught, unseen] = [after(true), after(false)];
      expect(caught.off).toBeLessThan(degrees(20));
      expect(caught.turned).toBeGreaterThan(degrees(130));
      expect(unseen.off).toBeGreaterThan(degrees(30));
    });

    it("turns his head to her only if he has caught her, and not at once", () => {
      /** How far his head is, at two moments, from where it'd be if he never looked at her. */
      const turned = (caught: boolean): readonly number[] => {
        const [him, never] = [NO_GAGS, { ...NO_GAGS, found: { ...VISUALS.found, looksAtHer: Infinity } }].map((visuals) => {
          const each = createDirector(createApartment(VISUALS), visuals);
          each.apply(searching("controller"));
          run(each, 2);
          each.apply({ ...update("livingArea", null), log: [finds("controller", caught)] });
          return each;
        }) as [Director, Director];
        return [VISUALS.found.looksAtHer - 0.1, VISUALS.found.seconds.unseen - VISUALS.found.looksAtHer].map((seconds) => {
          for (const each of [him, never]) run(each, seconds);
          return him.mando.pieces.head!.quaternion.angleTo(never.mando.pieces.head!.quaternion);
        });
      };
      // First the thing itself, for long enough to see what it is.
      expect(VISUALS.found.looksAtHer).toBeGreaterThanOrEqual(0.5);
      const [atOnce, later] = turned(true);
      expect(atOnce).toBeLessThan(degrees(0.1));
      expect(later).toBeGreaterThan(degrees(15));
      for (const angle of turned(false)) expect(angle).toBeLessThan(degrees(0.1));
    });

    it("counts only what he finds by searching, in front of us", () => {
      const before = finds("controller", true);
      director.catchUp([before]);
      director.apply({ ...searching("controller"), log: [before] });
      run(director, 1);
      expect(director.mandoClip).toBe("search");
      // It turned up by itself.
      director.apply({ ...searching("controller"), log: [{ kind: "event", event: { type: "itemFound", at: 1, item: "controller", searching: false, caughtKimi: false } }] });
      run(director, 1);
      expect(director.mandoClip).toBe("search");
      // And at something else he isn't looking for anything.
      director.apply(update("livingArea", "watchTv"));
      run(director, 8);
      director.apply({ ...update("livingArea", "watchTv"), log: [before] });
      run(director, 1);
      expect(director.mandoClip).toBe("watch");
    });

    it("leaves her to her own work if she has any", () => {
      director.apply(withKimi(searching("controller"), "makePlan"));
      run(director, 8);
      const from = kimiPosition(director);
      director.apply({ ...withKimi(update("livingArea", null), "makePlan"), log: [finds("controller", true)] });
      run(director, 2);
      expect(kimiPosition(director).distanceTo(from)).toBeLessThan(0.05);
      expect(apart()).toBeGreaterThan(1);
    });
  });

  it("waits quietly for the first update: frames before it don't move or break anything", () => {
    const waiting = createDirector(createApartment(VISUALS), AT_HOME);
    expect(() => {
      for (let frame = 0; frame < 120; frame++) waiting.tick(1 / 60);
    }).not.toThrow();
    waiting.apply(update("livingArea", "watchTv"));
    expect(() => run(waiting, 1)).not.toThrow();
  });
});

describe("the director, as an action goes on", () => {
  const HOUR = 3_600_000;
  /** Mando doing `action` from the start state's time for `hours`, shown `doneHours` in, with the display clock's pace and limit. */
  function timed(
    location: MandoLocation,
    action: MandoActionName,
    hours: number,
    doneHours: number,
    clock: { pace?: number; until?: number } = {},
    change: Partial<WorldState> = {},
  ): WorldUpdate {
    return {
      state: {
        ...start,
        ...change,
        time: start.time + doneHours * HOUR,
        mando: { ...start.mando, location, activity: { action, startedAt: start.time, endsAt: start.time + hours * HOUR } },
      },
      log: [],
      ...clock,
    };
  }
  const roomProp = (director: Director, name: string): boolean => director.group.getObjectByName(name)!.visible;

  it("walks from stop to stop as the shown time moves", () => {
    // Four hours of cleaning, an hour of game time each real second, held at 1.5 hours in: the second stop.
    director.apply(timed("livingArea", "deepClean", 4, 0, { pace: HOUR / 1000, until: start.time + 1.5 * HOUR }));
    director.tick(0);
    expect(at(director, "cleanKitchen")).toBe(true);
    run(director, 1.2);
    expect(director.mandoClip).toBe("walk");
    run(director, 30);
    expect(at(director, "cleanLiving")).toBe(true);
  });

  it("hurries when game time runs so fast that the way would take over a third of his action, and only then", () => {
    /** The fastest he goes from the kitchen to the shower, half an hour long, with that going by in this many real seconds. */
    const fastest = (realSeconds: number, gone = 0): number => {
      director.apply(update("kitchen", null));
      // Let him get there from wherever the last run left him.
      run(director, 20);
      director.apply(timed("bathroom", "shower", 0.5, (0.5 * gone) / realSeconds, { pace: realSeconds === Infinity ? 0 : (HOUR * 0.5) / 1000 / realSeconds }));
      let most = 0;
      let [x, z] = floorPointOf(director);
      run(director, 12, () => {
        const [nextX, nextZ] = floorPointOf(director);
        most = Math.max(most, Math.hypot(nextX - x, nextZ - z) * 30);
        [x, z] = [nextX, nextZ];
      });
      return most;
    };
    expect(fastest(60)).toBeCloseTo(walking.speed, 1);
    expect(fastest(9)).toBeCloseTo(walking.hurrySpeed, 1);
    expect(fastest(Infinity), "paused").toBeCloseTo(walking.speed, 1);
    // What has gone of it already counts.
    expect(fastest(60, 13)).toBeGreaterThan(walking.speed * 1.2);
  });

  it("hurries on a round by its share of the time, not the whole action's", () => {
    /** The fastest he goes from the bathroom to the first place he cleans, with this many real seconds for all of them. */
    const fastest = (realSeconds: number): number => {
      director = createDirector(createApartment(VISUALS), AT_HOME);
      director.apply(update("bathroom", null));
      run(director, 0.5);
      director.apply(timed("livingArea", "deepClean", 4, 0, { pace: (HOUR * 4) / 1000 / realSeconds }));
      let most = 0;
      let [x, z] = floorPointOf(director);
      run(director, 6, () => {
        const [nextX, nextZ] = floorPointOf(director);
        most = Math.max(most, Math.hypot(nextX - x, nextZ - z) * 30);
        [x, z] = [nextX, nextZ];
      });
      return most;
    };
    expect(fastest(300)).toBeCloseTo(walking.speed, 1);
    // A third of it all would be time enough, but this is one place of four.
    expect(fastest(60)).toBeGreaterThan(walking.speed * 1.2);
  });

  describe("the room he's in, for the closer view", () => {
    /** The rooms it says one after another on his way, and at each change, where he was and how far (metres) that is from where he set off. */
    const roomsOnTheWay = (from: [MandoLocation, MandoActionName | null], to: [MandoLocation, MandoActionName | null]): { room: MandoLocation; at: FloorPoint; gone: number; settled: boolean }[] => {
      director = createDirector(apartment, AT_HOME);
      director.apply(update(...from));
      run(director, 0.5);
      const [x, z] = floorPointOf(director);
      const changes = [{ room: director.mandoAt!, at: [x, z] as FloorPoint, gone: 0, settled: true }];
      director.apply(update(...to));
      // Until he has been there for a second.
      let there = 0;
      for (let t = 0; t < 16 && there < 1; t += 1 / 30) {
        director.tick(1 / 30);
        there = to[0] !== "away" && director.inPlace("mando") ? there + 1 / 30 : 0;
        if (director.mandoAt === changes.at(-1)!.room) continue;
        const [nowX, nowZ] = floorPointOf(director);
        changes.push({ room: director.mandoAt!, at: [nowX, nowZ], gone: Math.hypot(nowX - x, nowZ - z), settled: director.inPlace("mando") });
      }
      return changes;
    };

    it("changes as he walks in, not as he sets off and not only once he's there", () => {
      const changes = roomsOnTheWay(["bedroom", null], ["kitchen", "doDishes"]);
      expect(changes[0]!.room).toBe("bedroom");
      expect(changes.at(-1)!.room).toBe("kitchen");
      for (const { gone, settled } of changes.slice(1)) {
        expect(gone).toBeGreaterThan(1);
        expect(settled).toBe(false);
      }
    });

    it("changes as soon as he's the config's distance inside the room, and no sooner", () => {
      const { inside } = VISUALS.closerView;
      for (const [from, to] of [[["bedroom", null], ["livingArea", "watchTv"]], [["livingArea", null], ["bedroom", "lateNightGrind"]], [["livingArea", "watchTv"], ["kitchen", "doDishes"]]] as [[MandoLocation, MandoActionName | null], [MandoLocation, MandoActionName | null]][]) {
        const { room, at: [x, z] } = roomsOnTheWay(from, to).find((each) => each.room === to[0])!;
        const floor = VISUALS.apartment.rooms[room as keyof typeof VISUALS.apartment.rooms];
        const deep = Math.min(x - floor.x[0], floor.x[1] - x, z - floor.z[0], floor.z[1] - z);
        expect(deep, room).toBeGreaterThan(inside);
        // A frame's walk further, at most.
        expect(deep, room).toBeLessThan(inside + 0.1);
      }
    });

    it("leaves out the bedroom when he only cuts across its corner, and not when he stays there", () => {
      const rooms = (from: [MandoLocation, MandoActionName | null], to: [MandoLocation, MandoActionName | null]): MandoLocation[] => roomsOnTheWay(from, to).map(({ room }) => room);
      expect(rooms(["bathroom", "shower"], ["livingArea", "watchTv"])).toEqual(["bathroom", "livingArea"]);
      expect(rooms(["livingArea", "watchTv"], ["bathroom", "shower"])).toEqual(["livingArea", "bathroom"]);
      expect(rooms(["bathroom", "shower"], ["bedroom", null])).toEqual(["bathroom", "bedroom"]);
    });

    it("comes back to a room he was cutting across if he stays there after all", () => {
      director = createDirector(createApartment(VISUALS), AT_HOME);
      director.apply(update("bathroom", "shower"));
      run(director, 0.5);
      director.apply(update("livingArea", "watchTv"));
      let seconds = 0;
      while (director.mandoAt === "bathroom" && seconds < 20) {
        run(director, 0.1);
        seconds += 0.1;
      }
      expect(director.mandoAt).toBe("livingArea");
      director.apply(update("bedroom", null));
      run(director, 3);
      expect(director.mandoAt).toBe("bedroom");
    });

    it("never goes back and forth in a doorway or along an edge", () => {
      const ends: [MandoLocation, MandoActionName | null][] = [["bedroom", "lateNightGrind"], ["bathroom", "shower"], ["kitchen", "eatFromFridge"], ["kitchen", "doDishes"], ["livingArea", "watchTv"], ["livingArea", "filmContent"]];
      for (const from of ends) {
        for (const to of ends) {
          if (from === to) continue;
          const rooms = roomsOnTheWay(from, to).map(({ room }) => room);
          expect(new Set(rooms).size, `${from[1]} to ${to[1]}: ${rooms.join(", ")}`).toBe(rooms.length);
        }
      }
    }, 300_000);

    it("is right wherever he settles", () => {
      const { inside } = VISUALS.closerView;
      for (const [name, { room, at: [x, z] }] of Object.entries(spots)) {
        const floor = VISUALS.apartment.rooms[room];
        expect(Math.min(x - floor.x[0], floor.x[1] - x, z - floor.z[0], floor.z[1] - z), name).toBeGreaterThan(inside);
      }
    });

    it("is out once he's out of sight, and in again as he comes in", () => {
      expect(roomsOnTheWay(["livingArea", null], ["away", "workShift"]).map(({ room }) => room)).toEqual(["livingArea", "away"]);
      expect(roomsOnTheWay(["away", "workShift"], ["livingArea", "watchTv"]).map(({ room }) => room)).toEqual(["away", "livingArea"]);
    });
  });

  it("starts a page opened in the middle of a round at the stop for that time", () => {
    director.apply(timed("livingArea", "deepClean", 4, 2.5));
    director.tick(0);
    expect(at(director, "cleanBedroom")).toBe(true);
  });

  it("carries the box in his arms on the way to the pile", () => {
    director.apply(timed("livingArea", "movingOut", 4, 0.9, { pace: HOUR / 1000, until: start.time + 1.5 * HOUR }));
    director.tick(0);
    run(director, 1);
    expect(director.mandoClip).toBe("walkCarry");
    expect(visibleProps(director)).toEqual(["box@gripFront"]);
  });

  it("holds what the action's part needs once settled: the takeout box when the food comes", () => {
    director.apply(timed("livingArea", "orderTakeout", 0.5, 0.4));
    director.tick(0);
    expect(visibleProps(director)).toEqual(expect.arrayContaining(["takeoutBox@gripLeft", "fork@gripRight"]));
    expect(visibleProps(director)).not.toContain("phone@gripRight");
  });

  it("rests his phone on the nightstand while he sleeps", () => {
    director.apply(timed("bedroom", "sleep", 8, 1));
    director.tick(0);
    expect(visibleProps(director)).toEqual([]);
    expect(roomProp(director, "phoneOnNightstand")).toBe(true);
  });

  it.each([["sleep", "bedroom"], ["nap", "livingArea"]] as const)("closes his eyes once he's lying down to %s, whatever his mood, and opens them when he gets up", (action, room) => {
    const faces = (): string[] => MANDO_FACE_NAMES.filter((face) => director.mando.pieces[faceName(face)]!.visible);
    const smug: LogEntry = {
      kind: "mind",
      mind: { at: 1, who: "mando", response: { thought: "…", speech: "", action: "scrollPhone", mood: "smug" }, trigger: "heartbeat", outcome: "started", reason: null, words: null } as never,
    };
    director.apply({ ...update(room, null), log: [smug] });
    director.tick(0);
    expect(faces()).toEqual(["smug"]);
    director.apply(timed(room, action, 8, 1));
    run(director, 0.5);
    expect(faces()).toEqual(["smug"]);
    run(director, 25);
    expect(faces()).toEqual(["asleep"]);
    // A new mood while he sleeps doesn't open them.
    director.apply({ ...timed(room, action, 8, 2), log: [smug] });
    expect(faces()).toEqual(["asleep"]);
    director.apply(update(room, null));
    run(director, 0.5);
    expect(faces()).toEqual(["smug"]);
  });

  it("has the controller in his hands while gaming, and on the table once he stops", () => {
    director.apply(timed("livingArea", "gamingMarathon", 3, 1));
    director.tick(0);
    expect(visibleProps(director)).toEqual(["controller@gripFront"]);
    expect(roomProp(director, "controllerOnTable")).toBe(false);
    director.apply(update("livingArea", null));
    run(director, 0.3);
    expect(visibleProps(director)).toEqual(["phone@gripRight"]);
    expect(roomProp(director, "controllerOnTable")).toBe(true);
  });

  it("gets his food at the fridge, and carries it to the stool in both arms: nothing in his hands before that", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(timed("kitchen", "eatFromFridge", 1, 0.2));
    run(director, 0.3);
    let [beenThere, carried] = [false, 0];
    for (let frame = 0; frame < 900 && !at(director, "kitchenStool"); frame++) {
      director.tick(1 / 30);
      const props = visibleProps(director);
      if (!beenThere) expect(props).toEqual([]);
      // Walking with it (as he sets off it's still growing, and on the stool he shifts it to one hand).
      if (beenThere && director.mandoClip === "walkCarry") {
        expect(props).toEqual(["foodPlate@gripFront"]);
        carried += 1;
      }
      beenThere ||= at(director, "fridge") && director.mandoClip === "idle";
    }
    expect(carried).toBeGreaterThan(30);
    run(director, 2);
    expect(visibleProps(director)).toEqual(["foodPlate@gripLeft", "fork@gripRight"]);
  });

  it("takes the mop with him, upright at his side, from one room to the next", () => {
    director.apply(timed("livingArea", "deepClean", 4, 0, { pace: HOUR / 1000, until: start.time + 1.5 * HOUR }));
    run(director, 0.9);
    expect(visibleProps(director)).toEqual(["mop@gripFront"]);
    run(director, 1);
    expect(director.mandoClip).toBe("walk");
    expect(visibleProps(director)).toEqual(["mopUpright@gripRight"]);
  });

  it("puts his box down on the pile by the door as he gets there, and stands there with empty hands", () => {
    director.apply(timed("livingArea", "movingOut", 4, 0.9, { pace: HOUR / 1000, until: start.time + 1.5 * HOUR }));
    const first = (): boolean => apartment.pieces["movingBoxes.first"]!.visible;
    run(director, 30, () => expect(first()).toBe(at(director, "boxPile") && !["walkCarry", "turnStep"].includes(director.mandoClip!)));
    expect(first()).toBe(true);
    expect(apartment.pieces["movingBoxes.second"]!.visible).toBe(false);
    expect(visibleProps(director)).toEqual([]);
    expect(director.mandoClip).toBe("idle");
  });

  it("leaves the controller on the table until he sits down to play", () => {
    director.apply(update("kitchen", null));
    director.tick(0);
    director.apply(timed("livingArea", "gamingMarathon", 3, 1));
    run(director, 1);
    expect(director.mandoClip).toBe("walk");
    expect(roomProp(director, "controllerOnTable")).toBe(true);
    run(director, 15);
    expect(roomProp(director, "controllerOnTable")).toBe(false);
    expect(visibleProps(director)).toEqual(["controller@gripFront"]);
  });

  it("carries his phone to bed, and puts it down when he lies down", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(timed("bedroom", "sleep", 8, 1));
    run(director, 1);
    expect(visibleProps(director)).toEqual(["phone@gripRight"]);
    expect(roomProp(director, "phoneOnNightstand")).toBe(false);
    run(director, 25);
    expect(visibleProps(director)).toEqual([]);
    expect(roomProp(director, "phoneOnNightstand")).toBe(true);
  });

  // --- The trip to the fridge ---
  const doorAngle = (): number => Math.abs(apartment.pieces["fridge.door"]!.rotation.y);

  it("goes by the fridge on his way to eat: it opens for him, and shuts again once he's at the table", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(timed("kitchen", "eatFromFridge", 1, 0.1));
    let [reached, widest] = [false, 0];
    run(director, 25, () => {
      if (at(director, "fridge")) reached = true;
      widest = Math.max(widest, doorAngle());
    });
    expect(reached).toBe(true);
    expect(widest).toBeGreaterThan(degrees(80));
    expect(at(director, "kitchenStool")).toBe(true);
    expect(doorAngle()).toBe(0);
  });

  it("stands at the fridge for a moment, not walking on the spot", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(timed("kitchen", "eatFromFridge", 1, 0.1));
    let still = 0;
    run(director, 25, () => {
      if (at(director, "fridge") && director.mandoClip === "idle") still += 1 / 30;
    });
    expect(still).toBeGreaterThan(VISUALS.characters.fridge.lingerSeconds - 0.2);
    expect(still).toBeLessThan(VISUALS.characters.fridge.lingerSeconds + 0.2);
  });

  it("goes to the fridge even if he's already on the stool when he starts to eat", () => {
    director.apply(update("kitchen", "scrollPhone"));
    director.tick(0);
    expect(at(director, "kitchenStool")).toBe(true);
    director.apply(timed("kitchen", "eatFromFridge", 1, 0));
    let reached = false;
    run(director, 20, () => {
      if (at(director, "fridge")) reached = true;
    });
    expect(reached).toBe(true);
    expect(at(director, "kitchenStool")).toBe(true);
  });

  it("makes no trip when the page opens in the middle of his meal", () => {
    director.apply(timed("kitchen", "eatFromFridge", 1, 0.5));
    director.tick(0);
    expect(at(director, "kitchenStool")).toBe(true);
    run(director, 5, () => expect(at(director, "kitchenStool")).toBe(true));
  });

  it("drops the trip when his plans change on the way", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(timed("kitchen", "eatFromFridge", 1, 0.1));
    run(director, 1);
    director.apply(update("livingArea", "watchTv"));
    run(director, 20, () => expect(at(director, "fridge")).toBe(false));
    expect(at(director, "couch")).toBe(true);
  });

  it("drops the trip when he starts something else at the same spot", () => {
    director.apply(update("livingArea", null));
    director.tick(0);
    director.apply(timed("kitchen", "eatFromFridge", 1, 0.1));
    run(director, 1);
    // Noodles are eaten on the same stool, and don't come from the fridge.
    director.apply(update("kitchen", "eatInstantNoodles"));
    run(director, 20, () => expect(at(director, "fridge")).toBe(false));
    expect(at(director, "kitchenStool")).toBe(true);
  });

  // --- The room answering him ---
  /** How brightly the TV's screen glows. */
  const tvGlow = (): number => {
    const screen = apartment.pieces["tv.screen"]!.children[0] as Mesh<never, MeshStandardMaterial>;
    return screen.material.emissiveIntensity;
  };
  const tvPicture = (): number[] => {
    const screen = apartment.pieces["tv.screen"]!.children[0] as Mesh<never, MeshStandardMaterial>;
    return Array.from((screen.material.emissiveMap!.image as { data: Uint8Array }).data);
  };
  const particlesOut = (name: string): number => director.group.getObjectByName(name)!.children.filter((each) => each.visible).length;

  it("turns the TV on once he has sat down, not while he walks to it, and off when he stops", () => {
    director.apply(update("bedroom", null));
    run(director, 1);
    expect(tvGlow()).toBe(0);
    director.apply(timed("livingArea", "watchTv", 1, 0.2));
    run(director, 1);
    expect(director.mandoClip).toBe("walk");
    expect(tvGlow()).toBe(0);
    run(director, 20);
    expect(tvGlow()).toBeGreaterThan(0.5);
    director.apply(update("livingArea", null));
    run(director, 1);
    expect(tvGlow()).toBe(0);
  });

  it("changes the picture without him getting up when he goes from watching to playing", () => {
    director.apply(timed("livingArea", "watchTv", 1, 0.2));
    run(director, 1);
    const before = tvPicture();
    director.apply(timed("livingArea", "gamingMarathon", 1, 0));
    run(director, 0.1);
    expect(at(director, "couch")).toBe(true);
    const change = tvPicture().reduce((sum, value, index) => sum + Math.abs(value - before[index]!), 0) / before.length;
    expect(change).toBeGreaterThan(20);
  });

  it("shows the plates done so far when the page opens partway through the dishes", () => {
    director.apply(timed("kitchen", "doDishes", 1, 0.5));
    run(director, 0.1);
    const plates = apartment.pieces["sink.cleanPlates"]!.children;
    expect(plates.filter((each) => each.visible)).toHaveLength(Math.ceil(plates.length / 2));
  });

  it("finds what every effect comes from", () => {
    const { pieces, furniture } = apartment;
    for (const name of EFFECT_NAMES) {
      const { of, name: from } = VISUALS.effects[name].from;
      const source = of === "furniture" ? (pieces[from] ?? furniture[from]) : director[of].pieces[from];
      expect(source, name).toBeDefined();
    }
  });

  it("steams over the pan while he cooks, and stops letting any out when he's done", () => {
    director.apply(timed("kitchen", "cookMeal", 1, 0.5));
    run(director, 3);
    expect(particlesOut("cookSteam")).toBeGreaterThan(5);
    director.apply(update("kitchen", null));
    run(director, VISUALS.effects.cookSteam.life + 0.2);
    expect(particlesOut("cookSteam")).toBe(0);
  });
});
