// What's on in the room right now: which of the furniture's reactions, how
// far, and which particle effects. Worked out from the world, how Mando
// should look (look-now.ts) and whether he's there yet, so the same world
// always gives the same answer. It decides nothing about the world.

import type { WorldState } from "@kimi-mando/shared";
import type { EffectName, FloorPoint, KimiMoodName, ReactionName, Visuals } from "../config/visuals";
import type { ReactionAmounts } from "../scene/reactions";
import type { MandoNow } from "./look-now";

export interface RoomNow {
  /** How far each reaction is on (left out: off). */
  readonly reactions: ReactionAmounts;
  readonly effects: readonly EffectName[];
}

/** Where they are: `mando` is null while he's out of the apartment. */
export interface Whereabouts {
  /** He has reached his spot and settled into his pose there. */
  readonly settled: boolean;
  readonly mando: FloorPoint | null;
  readonly kimi: FloorPoint;
}

export function roomNow(world: WorldState, mando: MandoNow, where: Whereabouts, kimiMood: KimiMoodName, visuals: Visuals): RoomNow {
  const reactions: Partial<Record<ReactionName, number>> = {};
  // Kimi has set the camera up: its ring light is softly on until he films.
  if (world.help.cameraSetUp) reactions.ringLight = visuals.characters.setUpRingLight;
  const effects: EffectName[] = [];
  // What he does shows only once he's there doing it, never on the way.
  if (where.settled) {
    for (const name of mando.room) reactions[name] = visuals.reactions[name].growing ? mando.done : 1;
    effects.push(...mando.effects);
  }
  const mood = visuals.characters.kimi.moodEffects[kimiMood];
  if (mood) effects.push(mood);
  return { reactions, effects };
}
