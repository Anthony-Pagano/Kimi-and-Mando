// Moves the little things of a gag (a dough, a slice of pizza, a noodle)
// through their list of moments: where each is, what it's measured from, how
// it's turned and how big it is, worked out from how many seconds into it we
// are. The cloud uses it for what he tosses there, and so do the gags at home.

import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from "three";
import { degrees, type CloudKey, type Part, type Vec3, type Visuals } from "../config/visuals";
import { buildGroup } from "./shapes";

/** What the moments are measured from. */
export interface ThingFrames {
  /**
   * The floor between his feet, turned the way he faces ("set"). The things
   * have to hang in it, or in something in it that isn't moved or turned.
   */
  readonly set: Object3D;
  /** The claws of each hand, and his neck. */
  readonly right: Object3D;
  readonly left: Object3D;
  readonly head: Object3D;
}

export interface ThingMover {
  /** Takes in where his hands, his head and the floor are now. Call it each frame before `put`, once those are up to date (`updateMatrixWorld`). */
  look(): void;
  /** Puts a thing where its moments have it, `into` seconds into the gag, or hides it: before its first moment, at no size at all, or with no moments. */
  put(thing: Object3D, keys: readonly CloudKey[] | undefined, into: number): void;
}

const NO_TURN: Vec3 = [0, 0, 0];
const FULL: Vec3 = [1, 1, 1];
/** Nothing can be drawn at no size at all. */
const SMALLEST = 1e-3;

/** A thing, built from its parts. */
export function buildThing(name: string, parts: readonly Part[], visuals: Visuals): Object3D {
  return buildGroup({ name, pivot: NO_TURN, parts }, {}, visuals);
}

/** How far it has got from one moment to the next, sideways and up, for how far along in time it is. */
function pathOf(by: CloudKey["by"], share: number): { readonly across: number; readonly up: number } {
  if (by === "jump") return { across: Number(share >= 1), up: Number(share >= 1) };
  if (by === "evenly") return { across: share, up: share };
  if (by === "up") return { across: share, up: 1 - (1 - share) ** 2 };
  if (by === "down") return { across: share, up: share ** 2 };
  const eased = share * share * (3 - 2 * share);
  return { across: eased, up: eased };
}

export function createThingMover(frames: ThingFrames): ThingMover {
  // Scratch values reused every frame.
  const toSet = new Matrix4();
  const place = new Vector3();
  const turned = new Vector3();
  const frameTurn = new Quaternion();
  const setTurn = new Quaternion();
  const euler = new Euler();
  const from = { at: new Vector3(), turn: new Quaternion() };
  const to = { at: new Vector3(), turn: new Quaternion() };

  /** Where a moment puts a thing right now, seen from the floor between his feet, and the turn of what it's measured from. */
  function findPlace({ on, to: at }: CloudKey, out: { readonly at: Vector3; readonly turn: Quaternion }): void {
    out.turn.identity();
    out.at.set(...at);
    if (on === "set") return;
    const piece = frames[on];
    if (on === "head") {
      piece.getWorldQuaternion(frameTurn);
      frames.set.getWorldQuaternion(setTurn);
      out.turn.copy(setTurn.invert().multiply(frameTurn));
      out.at.applyQuaternion(out.turn);
    }
    out.at.add(place.setFromMatrixPosition(piece.matrixWorld).applyMatrix4(toSet));
  }

  const mixed = (one: Vec3, other: Vec3, share: number, out: Vector3): Vector3 => out.set(...one).lerp(place.set(...other), share);

  return {
    look() {
      toSet.copy(frames.set.matrixWorld).invert();
    },
    put(thing, keys, into) {
      thing.visible = keys !== undefined && into >= keys[0]!.at;
      if (!thing.visible) return;
      const index = keys!.findLastIndex((key) => key.at <= into);
      const key = keys![index]!;
      const next = keys![index + 1] ?? key;
      const length = next.at - key.at;
      const { across, up } = pathOf(next.by, length > 0 ? Math.min(1, (into - key.at) / length) : 1);
      findPlace(key, from);
      findPlace(next, to);
      thing.position.set(MathUtils.lerp(from.at.x, to.at.x, across), MathUtils.lerp(from.at.y, to.at.y, up), MathUtils.lerp(from.at.z, to.at.z, across));
      const [x, y, z] = mixed(key.turn ?? NO_TURN, next.turn ?? NO_TURN, across, turned).toArray();
      // "XZY": about its own upright axis first.
      thing.quaternion.copy(from.turn).slerp(to.turn, across).multiply(frameTurn.setFromEuler(euler.set(degrees(x), degrees(y), degrees(z), "XZY")));
      mixed(key.size ?? FULL, next.size ?? FULL, across, thing.scale);
      thing.visible = Math.min(thing.scale.x, thing.scale.y, thing.scale.z) > SMALLEST;
    },
  };
}
