import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS, degrees } from "../config/visuals";
import { bobAt, createKimiAnimator, ease, stretchAt } from "./kimi-motion";
import { createKimi } from "./models";

const motion = VISUALS.characters.kimi.motion;
const topSpeed = VISUALS.characters.kimi.speed;
const FRAME = 1 / 60;

/** Runs the animator for `seconds` with the same input, collecting a value each frame. */
function collect(seconds: number, step: () => void): void {
  for (let t = 0; t < seconds; t += FRAME) step();
}

describe("Kimi's motion maths", () => {
  it("bobs within its height, peaking a quarter of the way through each bob", () => {
    for (let t = 0; t < 5; t += 0.05) expect(Math.abs(bobAt(t, motion))).toBeLessThanOrEqual(motion.bob.height + 1e-12);
    expect(bobAt(0.25 / motion.bob.perSecond, motion)).toBeCloseTo(motion.bob.height);
  });

  it("squashes and stretches without changing her volume", () => {
    for (let t = 0; t < 3; t += 0.1) {
      for (const flying of [0, 0.5, 1]) {
        const { x, y, z } = stretchAt(t, flying, motion, new Vector3());
        expect(x * y * z).toBeCloseTo(1, 10);
        expect(y).toBeGreaterThanOrEqual(1 - motion.squash - 1e-12);
        expect(y).toBeLessThanOrEqual(1 + motion.squash + 1e-12);
        expect(z).toBeCloseTo(1 + motion.flightStretch * flying);
      }
    }
  });

  it("is tallest while rising fastest (the middle of the bob's upswing)", () => {
    expect(stretchAt(0, 0, motion, new Vector3()).y).toBeCloseTo(1 + motion.squash);
    expect(stretchAt(0.5 / motion.bob.perSecond, 0, motion, new Vector3()).y).toBeCloseTo(1 - motion.squash);
  });

  it("eases towards a target without overshooting, faster with more time", () => {
    expect(ease(0, 1, motion.blendRate, 0)).toBe(0);
    const short = ease(0, 1, motion.blendRate, 0.1);
    const long = ease(0, 1, motion.blendRate, 1);
    expect(short).toBeGreaterThan(0);
    expect(long).toBeGreaterThan(short);
    expect(long).toBeLessThan(1);
    expect(ease(0, 1, motion.blendRate, 100)).toBeCloseTo(1);
  });
});

describe("Kimi's animator", () => {
  /** Counts how often a wing passes its resting angle going up, over `seconds`. */
  function wingBeats(speed: number, seconds: number): number {
    const kimi = createKimi(VISUALS);
    const animator = createKimiAnimator(kimi, VISUALS);
    const wing = kimi.pieces.wingLeft!;
    const rest = wing.rotation.z;
    // Let flying blend in fully first.
    collect(3, () => animator.update(FRAME, { speed, lookAt: null, speaker: null }));
    let beats = 0;
    let before = wing.rotation.z - rest;
    collect(seconds, () => {
      animator.update(FRAME, { speed, lookAt: null, speaker: null });
      const now = wing.rotation.z - rest;
      if (before < 0 && now >= 0) beats++;
      before = now;
    });
    return beats;
  }

  it("beats her wings slowly hovering and fast at top speed", () => {
    expect(wingBeats(0, 4)).toBeCloseTo(motion.wings.hoverBeatsPerSecond * 4, -0.5);
    expect(wingBeats(topSpeed, 4)).toBeCloseTo(motion.wings.flyingBeatsPerSecond * 4, -0.5);
  });

  it("swings each wing within its angle, both up at once", () => {
    const kimi = createKimi(VISUALS);
    const animator = createKimiAnimator(kimi, VISUALS);
    const left = kimi.pieces.wingLeft!;
    const right = kimi.pieces.wingRight!;
    const [restLeft, restRight] = [left.rotation.z, right.rotation.z];
    collect(2, () => {
      animator.update(FRAME, { speed: 0, lookAt: null, speaker: null });
      expect(Math.abs(left.rotation.z - restLeft)).toBeLessThanOrEqual(degrees(motion.wings.angle) + 1e-9);
      // Mirror images: the left (+x) wing lifts with +z turns, the right with −z.
      expect(left.rotation.z - restLeft).toBeCloseTo(-(right.rotation.z - restRight));
    });
  });

  it("gestures with one wing up and the other down, then the other way round, as she talks", () => {
    const kimi = createKimi(VISUALS);
    const animator = createKimiAnimator(kimi, VISUALS);
    const left = kimi.pieces.wingLeft!;
    const right = kimi.pieces.wingRight!;
    const [restLeft, restRight] = [left.rotation.z, right.rotation.z];
    /** How much higher her left wing is than her right one, in degrees. */
    const apart: number[] = [];
    let seconds = 0;
    collect(6, () => {
      animator.update(FRAME, { speed: 0, lookAt: null, speaker: null, gesture: { name: "talk", seconds: (seconds += FRAME) } });
      apart.push((left.rotation.z - restLeft + (right.rotation.z - restRight)) / degrees(1));
    });
    expect(Math.max(...apart)).toBeGreaterThan(80);
    expect(Math.min(...apart)).toBeLessThan(-80);
  });

  it("leans forward into her flight, more at top speed, up to the lean limit", () => {
    const kimi = createKimi(VISUALS);
    const animator = createKimiAnimator(kimi, VISUALS);
    collect(3, () => animator.update(FRAME, { speed: topSpeed / 2, lookAt: null, speaker: null }));
    const half = kimi.pieces.body!.rotation.x;
    collect(3, () => animator.update(FRAME, { speed: topSpeed * 3, lookAt: null, speaker: null }));
    const full = kimi.pieces.body!.rotation.x;
    expect(half).toBeGreaterThan(0);
    expect(full).toBeGreaterThan(half);
    expect(full).toBeLessThanOrEqual(degrees(motion.lean) + 1e-6);
  });

  it("moves only her own pieces: where she is and which way she faces stay the director's", () => {
    const kimi = createKimi(VISUALS);
    kimi.root.position.set(1, 2, 3);
    kimi.root.rotation.y = 0.5;
    const animator = createKimiAnimator(kimi, VISUALS);
    collect(2, () => animator.update(FRAME, { speed: topSpeed, lookAt: new Vector3(5, 2, 3), speaker: "mando" }));
    expect(kimi.root.position.toArray()).toEqual([1, 2, 3]);
    expect(kimi.root.rotation.y).toBe(0.5);
  });

  it("turns her head towards someone talking beside her, then back when they're done", () => {
    const kimi = createKimi(VISUALS);
    kimi.root.updateMatrixWorld(true);
    const animator = createKimiAnimator(kimi, VISUALS);
    const head = kimi.pieces.head!;
    // Someone at her left (+x), level with her head.
    const beside = new Vector3(2, 0.3, 0);
    collect(3, () => animator.update(FRAME, { speed: 0, lookAt: beside, speaker: "mando" }));
    expect(head.rotation.y).toBeGreaterThan(degrees(60));
    expect(head.rotation.y).toBeLessThanOrEqual(degrees(motion.listen.headTurnMax) + 1e-6);
    // Mando talking: her curious tilt.
    expect(Math.abs(head.rotation.z)).toBeGreaterThan(degrees(motion.listen.curiousTilt) * 0.9);
    collect(3, () => animator.update(FRAME, { speed: 0, lookAt: null, speaker: null }));
    expect(Math.abs(head.rotation.y)).toBeLessThan(degrees(2));
    expect(Math.abs(head.rotation.z)).toBeLessThan(degrees(1));
  });

  it("never twists her head past its limit, even for someone right behind her", () => {
    const kimi = createKimi(VISUALS);
    kimi.root.updateMatrixWorld(true);
    const animator = createKimiAnimator(kimi, VISUALS);
    collect(3, () => animator.update(FRAME, { speed: 0, lookAt: new Vector3(0.01, 0.3, -2), speaker: "mando" }));
    expect(Math.abs(kimi.pieces.head!.rotation.y)).toBeLessThanOrEqual(degrees(motion.listen.headTurnMax) + 1e-6);
  });

  it("leans in when she's the one talking, without the curious tilt", () => {
    const kimi = createKimi(VISUALS);
    kimi.root.updateMatrixWorld(true);
    const animator = createKimiAnimator(kimi, VISUALS);
    collect(3, () => animator.update(FRAME, { speed: 0, lookAt: new Vector3(0, 0.3, 2), speaker: "kimi" }));
    expect(kimi.pieces.body!.rotation.x).toBeCloseTo(degrees(motion.listen.leanIn), 2);
    expect(Math.abs(kimi.pieces.head!.rotation.z)).toBeLessThan(degrees(1));
  });

  /** The angle between where her head faces and a point. */
  function headAngleTo(kimi: ReturnType<typeof createKimi>, point: Vector3): number {
    kimi.root.updateMatrixWorld(true);
    const head = kimi.pieces.head!;
    const from = head.getWorldPosition(new Vector3());
    const forward = new Vector3(0, 0, 1).transformDirection(head.matrixWorld);
    return forward.angleTo(point.clone().sub(from));
  }

  it("aims her head right at a point both to the side and below, even while leaning into flight", () => {
    for (const speed of [0, topSpeed]) {
      const kimi = createKimi(VISUALS);
      kimi.root.rotation.y = 0.3;
      const animator = createKimiAnimator(kimi, VISUALS);
      // To her side and a little down: within her neck's reach.
      const point = new Vector3(1.2, -0.3, 1);
      collect(4, () => animator.update(FRAME, { speed, lookAt: point, speaker: null }));
      expect(headAngleTo(kimi, point), `at speed ${speed}`).toBeLessThan(degrees(3));
    }
  });

  it("keeps the nod a nod at a big turn: her head doesn't roll sideways", () => {
    const kimi = createKimi(VISUALS);
    const animator = createKimiAnimator(kimi, VISUALS);
    collect(4, () => animator.update(FRAME, { speed: 0, lookAt: new Vector3(2, -1, 0.8), speaker: null }));
    kimi.root.updateMatrixWorld(true);
    // Her head's "up" stays in the upright plane through where she looks: no sideways roll.
    const head = kimi.pieces.head!;
    const up = new Vector3(0, 1, 0).transformDirection(head.matrixWorld);
    const forward = new Vector3(0, 0, 1).transformDirection(head.matrixWorld);
    const side = new Vector3().crossVectors(forward, new Vector3(0, 1, 0)).normalize();
    expect(Math.abs(up.dot(side))).toBeLessThan(0.05);
  });

  it("never snaps round when a loop or a roll is broken off, at whatever moment", () => {
    for (const name of ["loopsRound", "rollsOver"] as const) {
      for (let stopsAt = 0; stopsAt < 2.5; stopsAt += 0.05) {
        const kimi = createKimi(VISUALS);
        const animator = createKimiAnimator(kimi, VISUALS);
        const turned = kimi.pieces.body!.quaternion;
        const still = { speed: 0, lookAt: null, speaker: null } as const;
        // She hovers first, as she always does before one.
        collect(1, () => animator.update(FRAME, still));
        const before = turned.clone();
        for (let t = 0; t < stopsAt + 2; t += FRAME) {
          animator.update(FRAME, t < stopsAt ? { ...still, gesture: { name, seconds: t } } : still);
          expect((turned.angleTo(before) * 180) / Math.PI, `${name} broken off at ${stopsAt.toFixed(2)} s, ${t.toFixed(2)} s in`).toBeLessThan(20);
          before.copy(turned);
        }
      }
    }
  });
});
