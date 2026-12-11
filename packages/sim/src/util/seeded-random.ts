// A repeatable stand-in for Math.random: the same seed gives the same numbers,
// so a run can be repeated with the same luck (payouts, stumbling, timing).
// The algorithm is mulberry32, a small, well-known generator that's plenty for
// a game (not for anything secret).

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
