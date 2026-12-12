// Mando's needs over the last game day, for the graphs of the display along the top.
// Each update only says how he is now, so the page keeps the needs it has been
// shown, in memory. On connecting, a source can also say how the day before
// went, and it starts over from that.

import type { EpochMs, Needs } from "@kimi-mando/shared";
import type { NeedSample } from "../data/feed";

export interface NeedSamples {
  /** Keeps the needs at game time `at`, and lets go of any more than a window old. */
  add(at: EpochMs, needs: Needs): void;
  /** Lets go of everything: what comes next may be another game. */
  clear(): void;
  /** What's kept, oldest first. */
  list(): readonly NeedSample[];
}

export interface NeedSamplesOptions {
  /** How far back to keep, in game milliseconds (a game day). */
  readonly windowMs: number;
  /** The most samples kept, so fast-forward can't fill the memory; the oldest go first. */
  readonly limit: number;
}

export function createNeedSamples({ windowMs, limit }: NeedSamplesOptions): NeedSamples {
  let samples: NeedSample[] = [];
  return {
    add(at, needs) {
      const last = samples.at(-1);
      // Time going back means a new game: the old line is about another world.
      if (last && at < last.at) samples = [];
      // The same moment sent again (a re-sent update): the newer one wins.
      if (last && at === last.at) samples.pop();
      samples.push({ at, needs });
      // Oldest first, so everything too old is at the front.
      const oldest = samples.findIndex((sample) => sample.at >= at - windowMs);
      samples = samples.slice(Math.max(oldest, samples.length - limit));
    },
    clear: () => void (samples = []),
    list: () => samples,
  };
}
