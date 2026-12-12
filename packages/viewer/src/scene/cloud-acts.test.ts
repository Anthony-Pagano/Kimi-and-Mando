// The acts in his cloud follow each other without a jump: whatever he's at
// there, every gag starts and ends as his plain act does, with him and all his
// things where they were.

import { Object3D, Vector3, type Quaternion } from "three";
import { describe, expect, it } from "vitest";
import { degrees, VISUALS, type CloudKey } from "../config/visuals";
import { cloudPlace } from "./cloud";
import { createThingMover } from "./moving-things";

const still = new Object3D();
const mover = createThingMover({ set: still, right: still, left: still, head: still });
mover.look();

interface Seen {
  readonly name: string;
  readonly at: Vector3;
  readonly turn: Quaternion;
  readonly size: Vector3;
}
/** Where everything is that can be seen `into` seconds into an act. */
function seenAt(things: Readonly<Record<string, readonly CloudKey[]>>, into: number): Seen[] {
  return Object.entries(things).flatMap(([name, keys]) => {
    const thing = new Object3D();
    mover.put(thing, keys, into);
    return thing.visible ? [{ name, at: thing.position, turn: thing.quaternion, size: thing.scale }] : [];
  });
}
const near = (one: Seen, other: Seen): boolean =>
  one.at.distanceTo(other.at) < 0.005 && one.turn.angleTo(other.turn) < 0.02 && one.size.distanceTo(other.size) < 0.02;

describe.each(Object.entries(VISUALS.cloud.scenes))("his acts in the cloud, at %s", (_, scene) => {
  const { plain, gags, things, turned } = scene!;
  // Where he is if the act doesn't say.
  const standing: readonly CloudKey[] = [{ at: 0, on: "set", to: [0, 0, 0], turn: [0, turned, 0] }];
  // Things with the same look may change places (the goods on the shelves move up by one).
  const alike = (one: string, other: string): boolean => things[one] === things[other];
  const acts = Object.entries({ plain, ...gags });
  const begins = seenAt({ ...plain.things, him: plain.him ?? standing }, 0);

  it.each(acts)("%s starts and ends where his plain act starts", (name, act) => {
    for (const into of [0, act.seconds]) {
      const seen = seenAt({ ...act.things, him: act.him ?? standing }, into);
      expect(seen.map((thing) => thing.name).length, `${name} at ${into} s: ${seen.map((thing) => thing.name)}`).toBe(begins.length);
      for (const thing of begins) {
        const same = seen.some((other) => (other.name === thing.name || alike(other.name, thing.name)) && near(thing, other));
        expect(same, `${thing.name}, ${into} s into ${name}`).toBe(true);
      }
    }
  });

  it.each(acts)("%s has its moments in order, all within its time", (_name, act) => {
    for (const [thing, keys] of Object.entries({ ...act.things, him: act.him ?? [] })) {
      keys.forEach(({ at }, index) => {
        expect(at, `${thing} ${index}`).toBeGreaterThanOrEqual(keys[index - 1]?.at ?? 0);
        expect(at, `${thing} ${index}`).toBeLessThanOrEqual(act.seconds + 1e-6);
      });
    }
  });
});

it("topples his pile of boxes beside the rent in the corner, not onto it, in a window of 1440 by 810", () => {
  const { scenes, camera, middle, width, place } = VISUALS.cloud;
  const { leaningPile } = scenes.workShift!.gags;
  const { counts } = place.corners.wide;
  const spot = cloudPlace(1440, 810, VISUALS);
  const [cos, sin] = [Math.cos(degrees(camera.down)), Math.sin(degrees(camera.down))];
  const [box, corner] = [new Object3D(), new Vector3()];
  let furthest = 0;
  for (const [name, keys] of Object.entries(leaningPile!.things).filter(([thing]) => thing.startsWith("pile"))) {
    for (let at = 8; at < leaningPile!.seconds; at += 1 / 30) {
      mover.put(box, keys, at);
      if (!box.visible) continue;
      box.updateMatrixWorld(true);
      for (const [x, y, z] of [[0.21, 0.044, 0.17], [0.21, -0.044, 0.17], [-0.21, 0.044, 0.17], [-0.21, -0.044, 0.17]] as const) {
        box.localToWorld(corner.set(x, y, z));
        const [up, near] = [corner.y - middle[1], corner.z - middle[2]];
        // The camera looks down a little, and what's nearer to it looks bigger.
        const share = camera.distance / (camera.distance - (near * cos + up * sin)) / width;
        const [right, down] = [spot.x + (corner.x - middle[0]) * share * spot.width, spot.y - (up * cos - near * sin) * share * spot.width];
        if (down < counts.foot) furthest = Math.max(furthest, right);
        expect(right > 1440 - counts.width - 10 && down < counts.foot, `${name}, ${at.toFixed(2)} s in: ${right.toFixed()}, ${down.toFixed()}`).toBe(false);
      }
    }
  }
  expect(furthest).toBeGreaterThan(0);
});
