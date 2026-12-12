// What's on in the room right now: which of the furniture's reactions, how
// far, and which particle effects. Worked out from the world, how Mando
// should look (look-now.ts) and whether he's there yet, so the same world
// always gives the same answer. It decides nothing about the world.

import type { EpochMs, WorldState } from "@kimi-mando/shared";
import type { EffectName, FloorPoint, KimiMoodName, ReactionName, Visuals } from "../config/visuals";
import { lampsAt } from "../scene/daylight";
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
  /** He's walking there. */
  readonly onFoot: boolean;
  readonly mando: FloorPoint | null;
  readonly kimi: FloorPoint;
  /** The particles what Kimi's doing lets out, once she's there doing it (kimi-flight.ts). */
  readonly kimiEffects?: readonly EffectName[];
  /** The shown game time: it says how far the lamps are on (left out: by day). */
  readonly time?: EpochMs | null;
  /** What the room does for what she's at, once she's there (the TV, for his game). */
  readonly kimiRoom?: readonly ReactionName[];
  /** Kimi has got the ring light on, setting the camera up. */
  readonly kimiRingLight?: boolean;
  /** The neon sign is off, so it gives no light either (the studio page). */
  readonly signOff?: boolean;
}

export function roomNow(world: WorldState, mando: MandoNow, where: Whereabouts, kimiMood: KimiMoodName, visuals: Visuals): RoomNow {
  const reactions: Partial<Record<ReactionName, number>> = {};
  // Kimi has set the camera up, or is just getting it going: its ring light is softly on until he films.
  if (world.help.cameraSetUp || where.kimiRingLight) reactions.ringLight = visuals.characters.setUpRingLight;
  const effects: EffectName[] = [];
  // What he does shows only once he's there doing it, never on the way; walking, only what he carries does anything.
  if (where.settled) {
    for (const name of mando.room) reactions[name] = visuals.reactions[name].growing ? mando.done : 1;
    effects.push(...mando.effects);
  } else if (where.onFoot) {
    effects.push(...mando.walkEffects);
  }
  for (const name of where.kimiRoom ?? []) reactions[name] = 1;
  // Moving out: each box lands as he gets to the pile with it, and stays.
  const boxes = where.settled ? mando.boxes.there : mando.boxes.onTheWay;
  if (boxes >= 1) reactions.firstBox = 1;
  if (boxes >= 2) reactions.secondBox = 1;
  // What's left to eat (prepped meals are counted in it) is seen whenever the door is open.
  if (world.apartment.fridge.meals > 0) reactions.fridgeFood = 1;
  if (world.apartment.fridge.preppedMeals > 0) reactions.fridgePrepped = 1;
  // The worse the mess, the more heaps of it lie about.
  if (world.apartment.mess > 0) reactions.mess = world.apartment.mess / 100;
  if (fridgeWanted(world, mando, where, visuals)) reactions.fridgeOpen = 1;
  const lamps = where.time ? lampsAt(where.time, visuals) : 0;
  if (lamps > 0) {
    reactions.lampByBed = lamps;
    // With him asleep or out, the one by his bed is enough.
    const asleep = where.settled && mando.asleep;
    if (where.mando !== null && !asleep) reactions.otherLamps = lamps;
    // The neon sign says when he's back while he's out, so it stays on. It only turns down for the night.
    if (!asleep && !where.signOff) reactions.neonSign = lamps;
  }
  effects.push(...(where.kimiEffects ?? []));
  const mood = visuals.characters.kimi.moodEffects[kimiMood];
  if (mood) effects.push(mood);
  return { reactions, effects };
}

/**
 * Whether someone needs the fridge open: Mando getting food while he's at it
 * (the one thing that doesn't wait for him to settle: he only passes by), or
 * Kimi prepping a meal, all the while she's in the kitchen, unless Mando is
 * standing where its door swings.
 */
function fridgeWanted(world: WorldState, mando: MandoNow, where: Whereabouts, visuals: Visuals): boolean {
  const { openDistance, doorHinge, doorReach } = visuals.characters.fridge;
  const near = (at: FloorPoint | null, to: FloorPoint, distance: number): boolean => at !== null && Math.hypot(at[0] - to[0], at[1] - to[1]) < distance;
  const { x, z } = visuals.apartment.rooms.kitchen;
  const [kimiX, kimiZ] = where.kimi;
  const kimiInKitchen = kimiX > x[0] && kimiX < x[1] && kimiZ > z[0] && kimiZ < z[1];
  const kimi = world.kimi.activity;
  const kimiUsesIt = kimi !== null && (visuals.characters.kimi.looks[kimi.action]?.usesFridge ?? false);
  return (
    (mando.usesFridge && near(where.mando, visuals.characters.spots.fridge.at, openDistance)) ||
    (kimiUsesIt && kimiInKitchen && !near(where.mando, doorHinge, doorReach))
  );
}
