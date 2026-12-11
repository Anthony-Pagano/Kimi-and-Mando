// A repeatable stand-in for Math.random: the same seed gives the same numbers,
// so a run can be repeated with the same luck (payouts, stumbling, timing).
// The algorithm is mulberry32, a small, well-known generator that's plenty for
// a game (not for anything secret). Its whole state is one number, so dice can
// be saved and made again later to carry on the same sequence.

/** One roll: the next state, and the number in [0, 1) it gives. */
function roll(state: number): { next: number; value: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { next, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}

/** Dice that can be saved: `state()` is a number that `seededDice` turns back into the same dice. */
export interface Dice {
  readonly random: () => number;
  readonly state: () => number;
}

export function seededDice(seedOrState: number): Dice {
  let state = seedOrState >>> 0;
  return {
    random: () => {
      const rolled = roll(state);
      state = rolled.next;
      return rolled.value;
    },
    state: () => state,
  };
}

export function seededRandom(seed: number): () => number {
  return seededDice(seed).random;
}
