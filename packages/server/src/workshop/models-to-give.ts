// Which models the site gives out: what's in the flat, and what was there a
// moment ago, for whoever looks back at the last day. Never more than fit in
// memory. Otherwise someone asking for every old one in turn would have the
// server read and zip them again and again.

import type { HobbyItem, WorldState } from "@kimi-mando/shared";

/** By when each was asked for, the most needed first. */
export function modelsToGive({ workshop }: WorldState, most: number): readonly number[] {
  const had = (workshop?.items ?? []).filter(({ hereAt }) => hereAt !== undefined).sort((a, b) => (b.hereAt ?? 0) - (a.hereAt ?? 0));
  const here = had.filter(({ state }) => state === "here");
  /** The one that was in its place before it. */
  const before = here.flatMap((now): HobbyItem[] => had.filter((one) => one.hobby === now.hobby && one.state === "replaced").slice(0, 1));
  return [...new Set([...here, ...before, ...had].map(({ askedAt }) => askedAt))].slice(0, most);
}
