// How each of them feels right now, from the `mood` on their turns. A turn
// without one (the prompts don't ask for it yet) changes nothing: the last
// mood shown stays. Before any arrives, each has their default.

import { KIMI_MOODS, MANDO_MOODS, type KimiMoodName, type MandoMoodName } from "../config/visuals";
import type { LogEntry, Mind } from "../data/feed";

export interface Moods {
  readonly mando: MandoMoodName;
  readonly kimi: KimiMoodName;
}

export const DEFAULT_MOODS: Moods = { mando: MANDO_MOODS[0], kimi: KIMI_MOODS[0] };

/**
 * The mood on a turn, if it's one that character can have; otherwise null.
 * The world already drops unknown moods; checking again here costs nothing
 * and keeps a stray value (from any source) off the screen.
 */
export function moodOf(mind: Mind): MandoMoodName | KimiMoodName | null {
  if (mind.response === null) return null;
  const mood: unknown = mind.response.mood;
  const allowed: readonly string[] = mind.who === "mando" ? MANDO_MOODS : KIMI_MOODS;
  return typeof mood === "string" && allowed.includes(mood) ? (mood as MandoMoodName | KimiMoodName) : null;
}

/** The moods after these new entries: each character's latest mood, or as they were. */
export function nextMoods(current: Moods, entries: readonly LogEntry[]): Moods {
  let { mando, kimi } = current;
  for (const entry of entries) {
    if (entry.kind !== "mind") continue;
    const mood = moodOf(entry.mind);
    if (mood === null) continue;
    if (entry.mind.who === "mando") mando = mood as MandoMoodName;
    else kimi = mood as KimiMoodName;
  }
  return { mando, kimi };
}
