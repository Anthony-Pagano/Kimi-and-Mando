// The things for his hobbies on the made-up day (config/visuals.ts has them,
// made of simple shapes). They aren't beats of the script: that goes round
// and round, and these come only once. What's in the flat follows from the
// time alone, so it's right for whoever looks back, too.

import type { EpochMs, HobbyItem, Workshop, WorldEvent } from "@kimi-mando/shared";
import type { SampleItem } from "../config/visuals";

/** What's in the flat at this time: in each place, the last one that came. */
export function workshopAt(samples: readonly SampleItem[], time: EpochMs): Workshop {
  const newest = new Map<number, HobbyItem>();
  for (const { hobby, level, words, price, place, askedAt, hereAt } of samples) {
    const item = { hobby, level, words, price, place, askedAt: Date.parse(askedAt), hereAt: Date.parse(hereAt), state: "here" } as const;
    if (item.hereAt <= time && item.hereAt >= (newest.get(place)?.hereAt ?? 0)) newest.set(place, item);
  }
  return { open: true, items: [...newest.values()] };
}

/** What there is to tell of them after one time and up to another, in order: he asked for one, or one came. */
export function itemEvents(samples: readonly SampleItem[], after: EpochMs, until: EpochMs): WorldEvent[] {
  return samples
    .flatMap(({ hobby, level, words, price, askedAt, hereAt }): WorldEvent[] => [
      { type: "itemAsked", at: Date.parse(askedAt), hobby, level, words, price },
      { type: "itemArrived", at: Date.parse(hereAt), hobby, level, words },
    ])
    .filter(({ at }) => at > after && at <= until)
    .sort((a, b) => a.at - b.at);
}
