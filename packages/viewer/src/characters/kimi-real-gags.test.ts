// All of Kimi's real gags at home (`GAGS.kimiHome`), each played where it
// belongs, against the furniture as it's built: she goes through none of it,
// never jumps from one place to another, and leaves everything exactly as her
// action has it. One beside Mando is tried with him at a few different things.

import type { MandoActionName, MandoLocation, WorldState } from "@kimi-mando/shared";
import { Matrix4, Mesh, Vector3, type Box3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { KIMI_GESTURE_PARTS, VISUALS, type KimiActionGag, type KimiLook, type Visuals } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector, type Director } from "./director";
import { addGesture, restingOffsets } from "./kimi-gestures";

const FRAME = 1 / 30;
const HOUR = 3_600_000;
/** Each gag is played on up to eight whole pages: a busy computer takes a while over that. */
const SLOW = 300_000;
const morning: WorldState = { ...mockStartState(Date.parse(VISUALS.mock.firstMidnight)), items: { phone: "withMando", controller: "livingArea" } };
const apartment = createApartment(VISUALS);
/** The real config, but only with what can be seen here: he stays home, so the scenes of his cloud (which take longer to build than all the rest of the page) aren't there, nor are the things of his own gags. */
const AT_HOME: Visuals = { ...VISUALS, gags: { ...VISUALS.gags, mandoHome: {} }, cloud: { ...VISUALS.cloud, scenes: {} } };
const { holds, things, gestures, looks } = VISUALS.characters.kimi;
const gags = Object.entries(VISUALS.gags.kimiHome as Readonly<Record<string, KimiActionGag>>);
/** Where he does what a gag may go with. */
const ROOMS: Partial<Record<MandoActionName, MandoLocation>> = { sleep: "bedroom", lateNightGrind: "bedroom", shower: "bathroom", cookMeal: "kitchen", eatFromFridge: "kitchen" };

/** What he may be doing meanwhile: asleep while she's at work somewhere; for a gag beside him, what it's for, or a few things in different rooms, and only standing there (null): one of them needs the floor beside him clear. */
function hisActions({ during, part = 0, whileHe }: KimiActionGag): readonly (MandoActionName | null)[] {
  const { stages } = looks[during] as KimiLook;
  return stages[part]!.at !== "mando" ? ["sleep"] : (whileHe ?? ["watchTv", "lateNightGrind", "sleep", null]);
}

/** The page with her in the gag's part of its action, and him at his. */
function opened({ during, part = 0 }: KimiActionGag, his: MandoActionName | null): Director {
  const { time } = morning;
  const { stages } = looks[during] as KimiLook;
  const [from, to] = [stages[part]!.from, stages[part + 1]?.from ?? 1];
  const done = from + (to - from) * 0.3;
  const director = createDirector(apartment, AT_HOME, { random: () => 0.5 });
  const state: WorldState = {
    ...morning,
    mando: { ...morning.mando, location: (his && ROOMS[his]) ?? "livingArea", activity: his && { action: his, startedAt: time - HOUR, endsAt: time + HOUR } },
    kimi: { ...morning.kimi, activity: { action: during, startedAt: time - done * HOUR, endsAt: time + (1 - done) * HOUR, words: "" } },
  };
  director.apply({ state, log: [], pace: 0 });
  return director;
}
/** What can be seen of the phone, the controller, what she holds, what she has made, and the little things of her gags. */
function seen(director: Director): string[] {
  const names: string[] = [];
  const watched = new Set([
    ...Object.values(holds).map(({ name }) => name),
    ...Object.keys(things),
    ...gags.flatMap(([, gag]) => Object.keys(gag.things ?? {})),
    "phoneOnNightstand",
    "controllerOnTable",
  ]);
  director.group.traverseVisible((piece) => void (watched.has(piece.name) && names.push(piece.name)));
  return names.sort();
}

/** The middle of her, from her feet to the top of her head: none of it may be inside anything, by more than `sinks`. */
const MIDDLE = [0.03, 0.1, 0.2, 0.3, 0.38].map((y) => new Vector3(0, y, 0));
const sinks = 0.02;
/** `toIt` goes from a place in the home to one in the piece, worked out again only when the piece has moved from `was` (a door, the ring light): on every frame that would take longer than all the rest. */
const solid: { readonly name: string; readonly mesh: Mesh; readonly box: Box3; readonly was: Matrix4; readonly toIt: Matrix4 }[] = [];
apartment.group.updateMatrixWorld(true);
for (const piece of [...Object.values(apartment.furniture), ...apartment.walls.children]) {
  piece.traverseVisible((object: Object3D) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.computeBoundingBox();
    solid.push({ name: piece.name, mesh: object, box: object.geometry.boundingBox!.clone().expandByScalar(-sinks), was: object.matrixWorld.clone(), toIt: object.matrixWorld.clone().invert() });
  });
}
const point = new Vector3();
/** What she's inside of. */
function inside(director: Director): string[] {
  const body = director.kimi.pieces.body!;
  const hers = MIDDLE.map((each) => body.localToWorld(each.clone()));
  apartment.group.updateMatrixWorld();
  return solid
    .filter(({ mesh, box, was, toIt }) => {
      if (!was.equals(mesh.matrixWorld)) toIt.copy(was.copy(mesh.matrixWorld)).invert();
      return hers.some((each) => box.containsPoint(point.copy(each).applyMatrix4(toIt)));
    })
    .map(({ name }) => name);
}

/** Plays the gag once with him doing this, and checks every frame of it. False if it never came: there's no room for it there. */
function plays(name: string, gag: KimiActionGag, his: MandoActionName | null): boolean {
  const director = opened(gag, his);
  // Nothing is looked at yet, so fewer frames will do.
  for (let t = 0; t < 4; t += 2 * FRAME) director.tick(2 * FRAME);
  const before = seen(director);
  director.playGag(name);
  const where = (out: Vector3): Vector3 => director.kimi.pieces.body!.getWorldPosition(out);
  const [feet, last] = [new Vector3(), where(new Vector3())];
  const through = new Set<string>();
  let [on, over] = [0, 0];
  // The page starts it over a while later: up to then, and no further.
  for (let t = 0; t < 20 && over < VISUALS.gags.between - 0.2; t += FRAME) {
    director.tick(FRAME);
    if (director.gag) on = director.gag.seconds;
    else if (on > 0) over += FRAME;
    // After it she goes on with her action, and what that goes through isn't the gag's.
    if (on > 0 && director.gag) for (const hit of inside(director)) through.add(`${hit} at ${on.toFixed(1)}`);
    // Nothing she does is faster than this many metres a frame.
    expect(where(feet).distanceTo(last), `${his}, at ${on.toFixed(2)}`).toBeLessThan(0.25);
    last.copy(feet);
  }
  if (on === 0) return false;
  expect(on, `${his}: seconds it was on`).toBeGreaterThan(gag.seconds - 0.1);
  expect([...through], `${his}`).toEqual([]);
  expect(seen(director), `${his}`).toEqual(before);
  return true;
}

describe("Kimi's gags at home", () => {
  it("are two or more for each thing she does, and those that go with hiding something come before she takes it", () => {
    for (const action of new Set(gags.map(([, { during }]) => during))) expect(gags.filter(([, { during }]) => during === action).length, action).toBeGreaterThan(1);
    for (const [name, { during, part }] of gags) if (during === "hidePhone" || during === "hideController") expect(part, name).toBe(0);
  });

  it("end as they began: every move is over, and every step and thing is within the gag", () => {
    for (const [name, { gesture, seconds, steps = [], things: itsThings = {} }] of gags) {
      // Her pose all through it isn't a move: she eases into that and out of it, as with any gesture.
      const [began, offsets] = [restingOffsets(), restingOffsets()];
      addGesture(began, { ...gestures[gesture], moves: [] }, 0, 1);
      addGesture(offsets, gestures[gesture], seconds, 1);
      for (const part of KIMI_GESTURE_PARTS) expect(Math.abs(offsets[part] - began[part]), `${name}: ${part}`).toBeLessThan(1e-6);
      for (const moments of [steps.map(({ after }) => after), ...Object.values(itsThings).map(({ keys }) => keys.map(({ at }) => at))]) {
        expect([...moments].sort((one, other) => one - other), name).toEqual(moments);
        for (const moment of moments) expect(moment, name).toBeLessThanOrEqual(seconds);
      }
    }
  });

  for (const [name, gag] of gags) {
    it(`${name}: she goes through nothing, doesn't jump, and leaves all as it was`, () => {
      expect(hisActions(gag).map((his) => plays(name, gag, his))).toContain(true);
    }, SLOW);
  }
});
