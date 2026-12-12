import { describe, expect, test } from "vitest";
import { mouthFrom } from "./mouth";
import type { Sound } from "./sound";

/** A second of silence, a loud second, then a second of silence. */
const RATE = 2400;
const voice: Sound = { rate: RATE, samples: Float32Array.from({ length: 3 * RATE }, (_, i) => (i >= RATE && i < 2 * RATE ? 0.6 * Math.sin(i / 3) : 0)) };

describe("mouthFrom", () => {
  test("stays shut when he says nothing", () => {
    expect(mouthFrom(null, 0, 5, 24)).toEqual([0, 0, 0, 0, 0]);
  });

  test("opens while the voice is loud and is shut around it", () => {
    const mouth = mouthFrom(voice, 1, 120, 24);
    expect(mouth).toHaveLength(120);
    // The voice starts 1 s in, and is loud from 2 s to 3 s: frames 48 to 72.
    expect(mouth.slice(0, 47).every((open) => open === 0)).toBe(true);
    expect(Math.max(...mouth.slice(48, 72))).toBeGreaterThan(0.5);
    expect(mouth.slice(74).every((open) => open === 0)).toBe(true);
  });

  test("is never less than shut or more than open", () => {
    const loud: Sound = { rate: RATE, samples: new Float32Array(RATE).fill(1) };
    for (const open of mouthFrom(loud, 0, 24, 24)) {
      expect(open).toBeGreaterThanOrEqual(0);
      expect(open).toBeLessThanOrEqual(1);
    }
  });
});
