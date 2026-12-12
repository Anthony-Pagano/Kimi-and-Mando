// Plays everything he does at every place he really does it, and checks that
// his arms and what he holds go into nothing: not the furniture, not the
// walls, and not Kimi, who hovers beside his head.

import { MANDO_ACTIONS, type MandoActionName, type Room } from "@kimi-mando/shared";
import { AnimationMixer, Box3, Matrix4, Mesh, Plane, Sphere, Triangle, Vector3, type Object3D } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { degrees, VISUALS, type ClipName, type MandoLook, type PropHold, type Spot, type SpotName } from "../config/visuals";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { placeShown } from "../scene/place-shown";
import { gagHolds } from "./home-gags";
import { loadKimi } from "./load-kimi";
import { loadMando, type MandoModel } from "./load-mando";
import { mandoNow } from "./look-now";
import { clipFor, liftFor } from "./mando-clips";
import type { CharacterModel } from "./models";
import { createHeldProps, type HeldProps } from "./props";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array };
const { characters, apartment: home } = VISUALS;
const spots = characters.spots;
/** How many moments of each clip are looked at; of a gag's, which is longer and livelier, one this often, in seconds. */
const STEPS = 16;
const GAG_STEP = 1 / 8;

function fileBytes(name: string): ArrayBuffer {
  const bytes = fs.readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** A clip he plays at a spot, with what he holds there. */
interface Scene {
  readonly spot: SpotName;
  readonly clip: ClipName;
  readonly holds: readonly PropHold[];
  /** What he's doing as he plays it there. */
  readonly doing: Set<MandoActionName | null>;
  /** Kimi gets out of his way herself (a gag of his where she ducks). */
  readonly sheDodges?: boolean;
  /** It's a gag: Kimi stays beside where his head was as it began. */
  readonly gag?: boolean;
}

/** Everything he can be seen doing, and where: each action in each room, all the way through it. */
function everyScene(): Scene[] {
  const start = mockStartState(Date.parse(VISUALS.mock.firstMidnight));
  const found = new Map<string, Scene>();
  // Talking comes last: it keeps him wherever the others took him.
  const actions = [null, ...MANDO_ACTIONS.filter((action) => action !== "talkToKimi"), "talkToKimi"] as (MandoActionName | null)[];
  for (const action of actions) {
    for (const room of Object.keys(home.rooms) as Room[]) {
      for (const share of [0, 0.25, 0.5, 0.75, 0.99]) {
        for (const preppedMeal of [false, true]) {
          const places = action === "talkToKimi" ? [...new Set([...found.values()].map(({ spot }) => spot))].filter((name) => spots[name].room === room) : [null];
          for (const current of places) {
            const activity = action && { action, startedAt: 0, endsAt: 1000, boosts: { preppedMeal } };
            const now = mandoNow({ ...start.mando, location: room, activity }, start.items, share * 1000, current, VISUALS);
            if (now.target === "away") continue;
            const clip = clipFor(now.clip, spots[now.target].pose, false, "walk", VISUALS);
            const scene = { spot: now.target, clip, holds: now.holds };
            // Several actions can look the same: played once, for all of them.
            const key = JSON.stringify(scene);
            if (!found.has(key)) found.set(key, { ...scene, doing: new Set() });
            found.get(key)!.doing.add(action);
          }
        }
      }
    }
  }
  // How he takes the news of a post, his phone still in his claws as he held it to post or to read his numbers. (These come from `popReactions`, not from the look table.)
  for (const { spot, clip, doing } of [...found.values()]) {
    const { postContent, checkFollowerStats } = characters.mando.looks;
    const phone = clip === "phoneUp" ? postContent.phone : clip === "phoneClose" ? checkFollowerStats.phone : undefined;
    if (!phone) continue;
    for (const news of ["cheer", "slump"] as const) found.set(`${news} ${spot} ${clip}`, { spot, clip: news, holds: [phone], doing });
    found.set(`lost ${spot}`, { spot, clip: "slump", holds: [VISUALS.popReactions.lost.phone!], doing });
  }
  // Holding up what he found, at each place he searches.
  for (const spot of ["searchBedroom", "searchKitchen", "searchLiving"] as const) {
    for (const hold of Object.values(VISUALS.found.holds)) found.set(`found ${spot} ${hold.prop}`, { spot, clip: VISUALS.found.clip, holds: [hold], doing: new Set(["searchForItem"]) });
  }
  return [...found.values(), ...gagScenes([...found.values()])];
}

/** His gags inside what he does, at each place he does it. (What else moves about in them is left out: most of it is meant to touch things.) */
function gagScenes(scenes: readonly Scene[]): Scene[] {
  const found = new Map<string, Scene>();
  for (const gag of Object.values(VISUALS.gags.mandoHome)) {
    const { during, spots: only, within, clip, seatedClip, kimi: answer } = gag;
    const look: MandoLook = characters.mando.looks[during];
    const own = within ?? look.clip;
    // At his stop on the way.
    if (look.via && only?.includes(look.via)) found.set(`${look.via} ${clip}`, { spot: look.via, clip, holds: gagHolds(gag, []), doing: new Set([during]), gag: true });
    for (const scene of scenes) {
      // Other actions can use the same clip, with other things in his claws.
      if (!scene.doing.has(during)) continue;
      const seated = scene.clip === look.seatedClip;
      if (scene.clip !== own && !seated) continue;
      if (only && !only.includes(scene.spot)) continue;
      // `everyScene` also has him at things in rooms he never does them in, standing about.
      if (look.where !== "stay" && scene.spot.endsWith("Idle")) continue;
      const played = seated && seatedClip ? seatedClip : clip;
      if (characters.mando.clips.poses[played] !== spots[scene.spot].pose) continue;
      const each = { spot: scene.spot, clip: played, holds: gagHolds(gag, scene.holds), sheDodges: answer === "ducks", gag: true };
      found.set(JSON.stringify(each), { ...each, doing: new Set([during]) });
    }
  }
  return [...found.values()];
}

/** A solid thing, as its flat sides: a point is inside if it's behind every one. (Nearly all our shapes bulge outwards, so that holds. A hollow one, the sink's tub or a bent tap, counts as open: his hands belong in the tub.) */
interface Solid {
  readonly name: string;
  readonly box: Box3;
  readonly sides: Plane[];
}

function solidOf(name: string, part: Mesh): Solid {
  const at = part.geometry.getAttribute("position");
  const order = part.geometry.index;
  const corner = (index: number): Vector3 => new Vector3().fromBufferAttribute(at, order ? order.getX(index) : index).applyMatrix4(part.matrixWorld);
  const sides = new Map<string, Plane>();
  for (let index = 0; index < (order?.count ?? at.count); index += 3) {
    const triangle = new Triangle(corner(index), corner(index + 1), corner(index + 2));
    if (triangle.getArea() < 1e-8) continue;
    const side = triangle.getPlane(new Plane());
    sides.set([...side.normal.toArray(), side.constant].map((each) => each.toFixed(3)).join(), side);
  }
  return { name, box: new Box3().setFromObject(part, true), sides: [...sides.values()] };
}

/** Each thing's sides, kept: the room is asked for three times, with only the stove a little different, and nothing in it moves. */
const solidParts = new Map<Mesh, Solid>();

function solidsOf(name: string, object: Object3D): Solid[] {
  object.updateWorldMatrix(true, true);
  const solids: Solid[] = [];
  object.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    if (!solidParts.has(part)) solidParts.set(part, solidOf(name, part));
    solids.push(solidParts.get(part)!);
  });
  return solids;
}

/** How deep a point is inside a solid, in metres (0: outside it). */
function depthIn(point: Vector3, { box, sides }: Solid): number {
  if (!box.containsPoint(point)) return 0;
  let depth = Infinity;
  for (let index = 0; index < sides.length; index++) {
    const side = sides[index]!;
    depth = Math.min(depth, -side.distanceToPoint(point));
    if (depth > 0) continue;
    // Likely outside this side for the next point too: that one is asked first.
    sides[index] = sides[0]!;
    sides[0] = side;
    return 0;
  }
  return depth;
}

let mando: MandoModel;
let kimi: CharacterModel;
let held: HeldProps;
beforeAll(async () => {
  // The face pictures can't be decoded here (no browser images), which three reports and carries on from.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    (globalThis as Record<string, unknown>).self ??= globalThis;
    mando = await loadMando(fileBytes("mando"), VISUALS);
    kimi = await loadKimi(fileBytes("kimi"), VISUALS);
  } finally {
    vi.restoreAllMocks();
  }
  held = createHeldProps(mando, VISUALS);
});

/** What he reaches with: his arms and hands, and what he holds. Each with a name and its points (each only once), as they are in their own part. */
interface Reaching {
  readonly name: string;
  readonly part: Mesh;
  readonly points: readonly Vector3[];
  /** A ball all its points fit in. */
  readonly ball: Sphere;
}

/** The points of each shape, kept: the same arms are in every scene. */
const pointsOf = new Map<Mesh["geometry"], readonly Vector3[]>();

function reaching(): Reaching[] {
  const found: Reaching[] = [];
  mando.root.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    let name = "";
    for (let each: Object3D | null = part; each && !name; each = each.parent) {
      if (each.name.startsWith("prop:")) name = each.name.slice("prop:".length);
      else if (/^mixamorig(Left|Right)(Arm|ForeArm|Hand)$/.test(each.name)) name = each.name.startsWith("mixamorigLeft") ? "left arm" : "right arm";
      else if (each.name.startsWith("mixamorig")) return;
    }
    if (!name) return;
    const { geometry } = part;
    if (!pointsOf.has(geometry)) {
      const at = geometry.getAttribute("position");
      const points = new Map<string, Vector3>();
      for (let index = 0; index < at.count; index++) {
        const point = new Vector3().fromBufferAttribute(at, index);
        // One point for each 2 cm of it is plenty.
        points.set(point.toArray().map((each) => Math.round(each * 50)).join(), point);
      }
      pointsOf.set(geometry, [...points.values()]);
      geometry.computeBoundingSphere();
    }
    found.push({ name, part, points: pointsOf.get(geometry)!, ball: geometry.boundingSphere! });
  });
  return found;
}

/** How deep what he reaches with goes into things, at its worst, and when, for each thing: "couch mop left arm in wall". */
function deepest(): Map<string, { depth: number; seconds: number }> {
  const apartment = createApartment(VISUALS);
  apartment.group.updateMatrixWorld(true);
  /** Everything solid in the apartment, all its pieces out at once, but for these. */
  const roomWithout = (...hidden: readonly string[]): Solid[] => {
    for (const name of hidden) apartment.pieces[name]!.visible = false;
    const solids = [...Object.entries(apartment.furniture).flatMap(([name, piece]) => solidsOf(name, piece)), ...solidsOf("wall", apartment.walls)];
    for (const name of hidden) apartment.pieces[name]!.visible = true;
    return solids;
  };
  const room = roomWithout();
  // The pan and the pot take turns on the same ring: what he stirs with says which one is there.
  const roomCooking = roomWithout("stove.pot", "stove.openCup");
  const roomNoodles = roomWithout("stove.pan");
  // Kimi, standing at 0 and facing forward: his points are moved to where she'd be, not the other way round.
  kimi.root.position.set(0, 0, 0);
  const her = solidsOf("kimi", kimi.root);
  const worst = new Map<string, { depth: number; seconds: number }>();
  const point = new Vector3();
  /** Where a part is, seen from the solids it may go into. */
  const toSolids = new Matrix4();
  const asThereIs = new Matrix4();
  for (const { spot: name, clip, holds, gag, sheDodges = false } of everyScene()) {
    const spot: Spot = spots[name];
    const played = mando.clips.find((each) => each.name === clip)!;
    const mixer = new AnimationMixer(mando.root);
    mixer.clipAction(played).play();
    held.show(holds);
    // Long enough for what he held before to be gone, and this to be full size.
    held.update(1);
    const parts = reaching();
    mando.root.position.set(spot.at[0], home.floorThickness, spot.at[1]);
    mando.root.rotation.y = degrees(spot.facing);
    mando.pieces.body!.position.y = liftFor(spot.pose, spot.seat ?? 0, VISUALS);
    // Only what's within his reach.
    const reach = new Box3().setFromCenterAndSize(new Vector3(spot.at[0], 1, spot.at[1]), new Vector3(4, 4, 4));
    const here = clip !== "stir" ? room : holds.some(({ prop }) => prop === "spatula") ? roomCooking : roomNoodles;
    const near = here.filter(({ box }) => box.intersectsBox(reach));
    const steps = gag ? Math.ceil(played.duration / GAG_STEP) : STEPS;
    /** From the apartment to Kimi as she was measured, standing at 0: once for each place she may be in. */
    let toHer: Matrix4[] = [];
    for (let step = 0; step < steps; step++) {
      mixer.setTime((step / steps) * played.duration);
      // Only what shows: most of what hangs on him is things he isn't holding.
      placeShown(mando.root);
      held.update(0);
      placeShown(mando.root);
      // Where she hovers, and where she comes round to to talk (see `beside` in visuals.ts), facing the way he does.
      const { talking, up, ...usual } = characters.kimi.beside;
      if (!sheDodges && (!gag || step === 0)) toHer = [usual, talking].map(({ distance, direction }) => {
        const place = mando.pieces.head!.localToWorld(new Vector3(0, characters.mando.headMiddle, 0));
        place.addScaledVector(new Vector3(...direction).normalize(), distance).setY(place.y + up[spot.pose]);
        return new Matrix4().makeRotationY(-degrees(spot.facing)).multiply(new Matrix4().makeTranslation(place.negate()));
      });
      for (const { name: what, part, points, ball } of parts) {
        for (const [solids, toThem] of [[near, asThereIs], ...toHer.map((place) => [her, place] as const)] as const) {
          // Worked out once for all its points: `localToWorld` goes up through all his bones again for each.
          toSolids.multiplyMatrices(toThem, part.matrixWorld);
          // Most things are nowhere near: leave them out before looking at any point.
          const round = ball.clone().applyMatrix4(toSolids);
          const close = solids.filter(({ box }) => box.intersectsSphere(round));
          if (close.length === 0) continue;
          for (const each of points) {
            point.copy(each).applyMatrix4(toSolids);
            for (const solid of close) {
              const depth = depthIn(point, solid);
              const key = `${name} ${clip}: ${what} in ${solid.name}`;
              if (depth > (worst.get(key)?.depth ?? 0)) worst.set(key, { depth, seconds: (step / steps) * played.duration });
            }
          }
        }
      }
    }
    mixer.stopAllAction();
  }
  return worst;
}

/** How far he may go into something, in metres: touching it, or pressed in a little. */
const TOUCHING = 0.012;
/** What he's meant to touch, and how far into it that may take him. */
const MEANT_TO: Readonly<Record<string, number>> = {
  // Down in the pan, which counts as solid here.
  "stove stir: spatula in stove": 0.035,
  "stove stir: right arm in stove": 0.035,
  // Down among the noodles in the pot.
  "stove stir: chopsticks in stove": 0.035,
  // His claws round the pan's handle, and by the pan.
  "stove flipPan: right arm in stove": 0.035,
  "stove allTheSalt: right arm in stove": 0.035,
  // Stirring on, as above, while his other claws do something else.
  "stove warmClaws: right arm in stove": 0.035,
  "stove steamFluff: right arm in stove": 0.035,
  "stove steamFluff: spatula in stove": 0.035,
  // Pressed into the rug.
  "cleanLiving mop: mop in rug": 0.02,
  "cleanLiving mopDance: mop in rug": 0.02,
  "cleanLiving rugSweep: mop in rug": 0.02,
  "cleanLiving mopGuitar: mop in rug": 0.02,
  // He has fallen over on this arm, into the soft seat.
  "couch raceFall: right arm in couch": 0.07,
  // Fast asleep on the floor, on this arm, in the soft rug.
  "couchLie napFall: left arm in rug": 0.02,
  // Rolling over his own arms, straight at his sides, in the soft mattress: they're inside the rolled-up blanket, so nobody sees it.
  "bed blanketRoll: left arm in bed": 0.085,
  "bed blanketRoll: right arm in bed": 0.085,
};

describe("his arms and what he holds", () => {
  it("go into no furniture, no wall and never into Kimi, whatever he does and wherever", () => {
    const tooDeep = [...deepest()]
      .filter(([what, { depth }]) => depth > (MEANT_TO[what] ?? TOUCHING))
      .map(([what, { depth, seconds }]) => `${what}, ${(depth * 100).toFixed(1)} cm, ${seconds.toFixed(1)} s in`);
    expect(tooDeep).toEqual([]);
  }, 300_000);
});
