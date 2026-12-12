// The sound effects on his menu, made from plain waves and noise, so there's
// nothing to download or license. Each one is a little recipe: how loud the
// sound is at a moment `t` seconds in. The numbers are the recipe itself,
// found by ear; nothing else depends on them.

import { seededRandom } from "@kimi-mando/sim";
import type { ShotSound } from "@kimi-mando/shared";
import type { Sound } from "./sound";

export type EffectName = Exclude<ShotSound, "none">;

interface Recipe {
  readonly seconds: number;
  /** The sound at `t` seconds. `noise` gives a random number from -1 to 1. */
  at(t: number, noise: () => number): number;
}

const wave = (hertz: number, t: number): number => Math.sin(2 * Math.PI * hertz * t);
/** Fades from 1, `speed` times faster than e-fold a second. */
const fade = (t: number, speed: number): number => Math.exp(-t * speed);
/** A wave whose pitch slides evenly from one to another over `seconds`. */
const slide = (from: number, to: number, seconds: number, t: number): number => wave(from + ((to - from) * t) / (2 * seconds), t);

/** The sad trombone's four notes: when each starts, and its pitch. The last one droops. */
const WAH = [
  { from: 0, hertz: 311 },
  { from: 0.3, hertz: 294 },
  { from: 0.6, hertz: 277 },
  { from: 0.9, hertz: 261 },
] as const;

const RECIPES: Readonly<Record<EffectName, Recipe>> = {
  pop: { seconds: 0.12, at: (t) => slide(300, 900, 0.12, t) * fade(t, 22) },
  ding: { seconds: 1, at: (t) => (0.6 * wave(1568, t) + 0.3 * wave(3136, t)) * fade(t, 5) },
  whoosh: { seconds: 0.45, at: (t, noise) => noise() * Math.sin((Math.PI * t) / 0.45) ** 2 * 0.7 },
  recordScratch: {
    seconds: 0.5,
    // Noise and a squeal, pushed forward and dragged back.
    at: (t, noise) => {
      const push = Math.abs(Math.sin((Math.PI * t) / 0.25));
      return (0.45 * noise() + 0.45 * wave(500 + 900 * push, t)) * push * fade(t, 2);
    },
  },
  drumHit: {
    seconds: 1.1,
    // Ba-dum, tss.
    at: (t, noise) => {
      const drum = (start: number, hertz: number): number => (t < start ? 0 : wave(hertz, t - start) * fade(t - start, 16));
      const cymbal = t < 0.4 ? 0 : noise() * fade(t - 0.4, 6);
      return 0.8 * drum(0, 190) + 0.8 * drum(0.18, 120) + 0.5 * cymbal;
    },
  },
  sadTrombone: {
    seconds: 1.8,
    at: (t) => {
      const note = WAH.findLast(({ from }) => t >= from)!;
      const into = t - note.from;
      const last = note === WAH.at(-1);
      const hertz = last ? note.hertz - 30 * into : note.hertz;
      // A few overtones make it brassy; the wobble is the "wah".
      const tone = wave(hertz, into) + 0.5 * wave(2 * hertz, into) + 0.3 * wave(3 * hertz, into);
      return 0.45 * tone * (0.75 + 0.25 * wave(6, into)) * Math.min(1, into * 30) * fade(into, last ? 2.2 : 4);
    },
  },
};

export function makeEffect(name: EffectName, rate: number): Sound {
  const { seconds, at } = RECIPES[name];
  // Always the same "random" noise, so a video made twice is the same.
  const random = seededRandom(1);
  const noise = (): number => random() * 2 - 1;
  return { rate, samples: Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => Math.max(-1, Math.min(1, at(i / rate, noise)))) };
}
