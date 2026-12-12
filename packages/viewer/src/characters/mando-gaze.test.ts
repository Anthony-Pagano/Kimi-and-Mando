import { Quaternion, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { degrees, VISUALS, type ClipName } from "../config/visuals";
import { placeholderMando } from "./load-mando";
import { createMandoAnimator } from "./mando-animator";
import { createMandoGaze } from "./mando-gaze";

const { gaze: config, headMiddle } = VISUALS.characters.mando;
const FRAME = 1 / 60;

/** Mando playing a clip, facing `facing`; `run` plays on, looking at a point or not. */
function setUp(clip: ClipName, facing = 0) {
  const mando = placeholderMando(VISUALS);
  const animator = createMandoAnimator(mando.root, mando.clips, VISUALS);
  const gaze = createMandoGaze(mando, VISUALS);
  mando.root.rotation.y = degrees(facing);
  animator.play(clip);
  const head: Object3D = mando.pieces.head!;
  return {
    head,
    gaze,
    run(seconds: number, at: Vector3 | null, each?: () => void): void {
      for (let t = 0; t < seconds; t += FRAME) {
        gaze.takeOff();
        animator.update(FRAME);
        gaze.putOn(FRAME, at);
        each?.();
      }
    },
    middle: () => head.localToWorld(new Vector3(0, headMiddle, 0)),
    /** Where his face points, in the room. */
    face: () => new Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quaternion())),
  };
}

describe("his look at her", () => {
  it("never piles up: ten minutes of looking on and off, and his head is back on its clip's own angle", () => {
    for (const clip of ["idle", "sit", "sitPhone", "talk"] as const) {
      const [looking, plain] = [setUp(clip), setUp(clip)];
      const her = new Vector3(0.75, 1.3, 0.1);
      for (let minute = 0; minute < 10; minute++) {
        looking.run(40, her);
        plain.run(40, null);
        looking.gaze.answer([{ part: "nod", by: 10, shape: "loop", lasts: 1.2, times: 2 }]);
        looking.run(20, null);
        plain.run(20, null);
        expect(looking.head.quaternion.angleTo(plain.head.quaternion), `${clip}, minute ${minute}`).toBeLessThan(degrees(0.1));
      }
    }
  }, 300_000);

  it("turns smoothly and ends up on her, as far as his neck goes", () => {
    const him = setUp("idle", 40);
    const her = new Vector3(0.75, 1.3, 0.2);
    let last = him.head.quaternion.clone();
    him.run(2, her, () => {
      expect(last.angleTo(him.head.quaternion)).toBeLessThan(degrees(8));
      last = him.head.quaternion.clone();
    });
    expect(him.face().angleTo(her.clone().sub(him.middle()))).toBeLessThan(degrees(8));
    // Behind him: only as far as `turnMax`.
    him.run(2, new Vector3(-1, 1.3, -1));
    const { x, z } = him.face();
    expect(Math.abs(Math.atan2(x, z) - degrees(40))).toBeLessThan(degrees(config.turnMax + 3));
  });

  it("stops where his neck does, also with the audience behind him", () => {
    // More than this and his head is on back to front.
    expect(config.turnMax).toBeLessThanOrEqual(55);
    for (const [facing, at] of [[0, [1, 0.1]], [0, [-1, 0.1]], [-90, [0.2, 1]], [180, [1, 1]]] as const) {
      const [him, plain] = [setUp("idle", facing), setUp("idle", facing)];
      him.run(2, new Vector3(at[0], 1.3, at[1]));
      plain.run(2, null);
      const round = (face: Vector3): number => Math.atan2(face.x, face.z) - degrees(facing);
      const turned = Math.atan2(Math.sin(round(him.face())), Math.cos(round(him.face())));
      expect(Math.abs(turned), `facing ${facing}`).toBeLessThan(degrees(config.turnMax + 1));
      expect(him.face().angleTo(plain.face()), `facing ${facing}`).toBeGreaterThan(degrees(10));
    }
  });

  it("goes over smoothly from one answer to the next", () => {
    const { guiltTrip, talkToMando } = config.answers;
    // In the middle of looking away, another line of hers.
    for (const next of [guiltTrip!, talkToMando!, []]) {
      const him = setUp("idle", 40);
      const her = new Vector3(0.75, 1.3, 0.2);
      him.run(1, her);
      him.gaze.answer(guiltTrip!);
      him.run(2, her);
      let last = him.head.quaternion.clone();
      him.gaze.answer(next);
      him.run(1.5, her, () => {
        expect(last.angleTo(him.head.quaternion)).toBeLessThan(degrees(4));
        last = him.head.quaternion.clone();
      });
    }
  });

  it("never turns his face away from the audience", () => {
    for (const facing of [0, 45, 70, 90, 95]) {
      const him = setUp("sitPhone", facing);
      him.run(2, new Vector3(0.4, 1.2, -1));
      const { x, z } = him.face();
      expect(Math.abs(Math.atan2(x, z) - degrees(config.audience)), `facing ${facing}`).toBeLessThan(degrees(config.within + 3));
    }
  });
});
