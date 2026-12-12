// What each gesture adds to Kimi's hovering: worked out from the config and
// the time alone.

import { KIMI_ACTIONS } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { KIMI_GESTURE_NAMES, KIMI_GESTURE_PARTS, VISUALS, type KimiMove } from "../config/visuals";
import { addGesture, moveAt, restingOffsets } from "./kimi-gestures";
import { createKimiAnimator } from "./kimi-motion";
import { createKimi } from "./models";

const { gestures, looks } = VISUALS.characters.kimi;
const FRAME = 1 / 60;

describe("a movement in a gesture", () => {
  const base: KimiMove = { part: "nod", by: 10, shape: "swing", lasts: 2 };

  it("starts and ends at nothing, whatever its shape", () => {
    for (const shape of ["swing", "loop", "hold"] as const) {
      const move = { ...base, shape };
      for (const seconds of [0, 1.9999, 2, 5]) expect(moveAt(move, seconds), `${shape} at ${seconds}`).toBeCloseTo(0, 2);
    }
  });

  it("swings to both sides, loops out and back, and holds in the middle", () => {
    expect(moveAt(base, 0.5)).toBeCloseTo(10);
    expect(moveAt(base, 1.5)).toBeCloseTo(-10);
    expect(moveAt({ ...base, shape: "loop" }, 1)).toBeCloseTo(10);
    for (const seconds of [0.6, 1, 1.4]) expect(moveAt({ ...base, shape: "hold" }, seconds)).toBeCloseTo(10);
  });

  it("turns right round at one speed, and gets to a held pose in the time it's given", () => {
    const loop: KimiMove = { ...base, by: -360, shape: "turn" };
    for (const share of [0, 0.25, 0.5, 0.75]) expect(moveAt(loop, 2 * share)).toBeCloseTo(-360 * share);
    // Whole turns only, or she'd end up the wrong way round.
    for (const { moves } of Object.values(gestures)) for (const { shape, by } of moves ?? []) if (shape === "turn") expect(Math.abs(by % 360)).toBe(0);
    const quick: KimiMove = { ...base, shape: "hold", snap: 0.1 };
    expect(moveAt(quick, 0.05)).toBeCloseTo(5);
    for (const seconds of [0.1, 1, 1.9]) expect(moveAt(quick, seconds)).toBeCloseTo(10);
    expect(moveAt(quick, 2)).toBeCloseTo(0);
  });

  it("waits for its start, and comes again only if it says so", () => {
    expect(moveAt({ ...base, after: 1 }, 0.5)).toBe(0);
    expect(moveAt({ ...base, after: 1 }, 1.5)).toBeCloseTo(10);
    expect(moveAt(base, 3.5)).toBe(0);
    expect(moveAt({ ...base, every: 3 }, 3.5)).toBeCloseTo(10);
  });
});

describe("Kimi's gestures", () => {
  it("are named by every one of her actions", () => {
    for (const action of KIMI_ACTIONS) {
      expect(looks[action].stages.length, action).toBeGreaterThan(0);
      for (const stage of looks[action].stages) expect(KIMI_GESTURE_NAMES, action).toContain(stage.gesture);
    }
  });

  it("add nothing at no weight, and nothing but their pose and moves", () => {
    for (const name of KIMI_GESTURE_NAMES) {
      const offsets = restingOffsets();
      addGesture(offsets, gestures[name], 1.3, 0);
      for (const part of KIMI_GESTURE_PARTS) expect(offsets[part], `${name} ${part}`).toBeCloseTo(0);
    }
  });

  it("leave her exactly as if they'd never been, once they're over, and never change her volume", () => {
    for (const name of KIMI_GESTURE_NAMES) {
      const [acting, plain] = [createKimi(VISUALS), createKimi(VISUALS)];
      const [a, b] = [createKimiAnimator(acting, VISUALS), createKimiAnimator(plain, VISUALS)];
      const input = { speed: 0, lookAt: null, speaker: null };
      // Her wings beat at another rate for a while, so only where they swing about is compared (below).
      const swing = { acting: new Vector3(Infinity, -Infinity, 0), plain: new Vector3(Infinity, -Infinity, 0) };
      let off = 0;
      for (let t = 0; t < 14; t += FRAME) {
        a.update(FRAME, { ...input, gesture: t < 5 ? { name, seconds: t } : { name: "none", seconds: t - 5 } });
        b.update(FRAME, input);
        const { x, y, z } = acting.pieces.body!.scale;
        off = Math.max(off, Math.abs(x * y * z - 1));
        if (t < 10) continue;
        for (const [which, kimi] of [["acting", acting], ["plain", plain]] as const) {
          const wing = kimi.pieces.wingLeft!.rotation.z;
          swing[which].set(Math.min(swing[which].x, wing), Math.max(swing[which].y, wing), kimi.pieces.wingLeft!.rotation.y);
        }
      }
      expect(off, name).toBeLessThan(1e-10);
      for (const piece of ["body", "head", "tail"]) {
        const [now, usual] = [acting.pieces[piece]!, plain.pieces[piece]!];
        expect(now.position.distanceTo(usual.position), `${name}: ${piece}`).toBeLessThan(1e-4);
        expect(now.quaternion.angleTo(usual.quaternion), `${name}: ${piece}`).toBeLessThan(0.01);
      }
      expect(swing.acting.distanceTo(swing.plain), `${name}: wings`).toBeLessThan(0.02);
    }
  }, 300_000);
});

describe("the poke", () => {
  it("comes round in step with the hops, so she pokes while she's stopped", () => {
    const { hop } = VISUALS.characters.kimi;
    for (const move of gestures.poke.moves!) {
      expect(move.every).toBeCloseTo(hop.stays + hop.moves);
      expect(move.lasts).toBeLessThanOrEqual(hop.stays);
    }
  });
});

describe("after hiding something", () => {
  it("looks guilty to the very end: pats on the spot, and looks both ways", () => {
    // A few game minutes at real time: long after her dive.
    const seen = { lowest: 0, bent: 0, left: 0, right: 0 };
    for (let seconds = 100; seconds < 110; seconds += 0.1) {
      const offsets = restingOffsets();
      addGesture(offsets, VISUALS.characters.kimi.gestures.dive, seconds, 1);
      seen.lowest = Math.min(seen.lowest, offsets.up);
      seen.bent = Math.max(seen.bent, offsets.pitch);
      seen.left = Math.max(seen.left, offsets.headTurn);
      seen.right = Math.min(seen.right, offsets.headTurn);
    }
    expect(seen.lowest).toBeLessThan(-0.1);
    expect(seen.bent).toBeGreaterThan(30);
    expect(seen.left).toBeGreaterThan(50);
    expect(seen.right).toBeLessThan(-50);
  });
});
