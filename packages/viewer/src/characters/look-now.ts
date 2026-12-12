// What to show of Mando right now: where he should be, what he plays, what
// he holds, and where his phone and the controller are. It reads only the
// world's state, the look table in the config and the shown time, so the
// same state and time always give the same answer. It decides nothing about
// the world: the world says his room and action; this picks how that looks.

import type { EpochMs, MandoState, WorldState } from "@kimi-mando/shared";
import type { ClipName, EffectName, KimiThingName, LookChange, MandoLook, PhoneRest, PropHold, ReactionName, SpotName, Visuals } from "../config/visuals";

/** Where Mando should be: a spot, or out of the apartment. */
export type Target = SpotName | "away";

/** What to show of him now. */
export interface MandoNow {
  readonly target: Target;
  /** What he plays once settled there; null for his pose's basic clip. */
  readonly clip: ClipName | null;
  /** What he plays walking, and holds on the way (his phone too, if he'll have it there). */
  readonly walkClip: ClipName;
  readonly walkHolds: readonly PropHold[];
  /** The particles what he's carrying lets out on the way. */
  readonly walkEffects: readonly EffectName[];
  /** What he holds once he's there (his phone too, if it's in his hand). */
  readonly holds: readonly PropHold[];
  /** What he carries from his stop on the way (`via`) to there; empty for nothing. */
  readonly fromStop: readonly PropHold[];
  /** How many of his moving boxes are on the pile by the door: while he's on his way to this stop, and once he's there. */
  readonly boxes: { readonly onTheWay: number; readonly there: number };
  /** His phone: in his hand, lying by him (at `phoneRest`), or not shown (in his pocket, or hidden by Kimi). */
  readonly phone: "hand" | "rest" | "none";
  readonly phoneRest: PhoneRest | null;
  /** The controller: in his hands, on the coffee table, or not shown (hidden by Kimi). */
  readonly controller: "hands" | "table" | "none";
  /** What the furniture does for his action, and the particles it lets out (shown once he's there: see room-now.ts). */
  readonly room: readonly ReactionName[];
  readonly effects: readonly EffectName[];
  /** A spot to stop at on his way, when he starts this action; null for none. */
  readonly via: SpotName | null;
  /** He stops there only for this, if it's lying there (null: he stops whatever happens), and plays this there. */
  readonly viaFor: KimiThingName | null;
  readonly viaClip: ClipName | null;
  /** He's asleep once he's there: his eyes are closed, whatever his mood. */
  readonly asleep: boolean;
  /** He has his clothes off once he's there. */
  readonly undressed: boolean;
  /** The fridge opens for him while he's near it. */
  readonly usesFridge: boolean;
  /** How much of his action he spends at this place, from 0 to 1: all of it, but for the stops of a round. */
  readonly share: number;
  /** How far through his action he is, from 0 to (just short of) 1. */
  readonly done: number;
  /** How far through it he goes on looking like this: until its next part or stop, or (1) its end. */
  readonly until: number;
}

/**
 * How far through an action `time` is: 0 at its start, held just short of 1
 * (the config's `actionProgressCap`), so the look stays at its last part
 * until the world says the action is over.
 */
export function fractionDone(activity: { readonly startedAt: EpochMs; readonly endsAt: EpochMs }, time: EpochMs, cap: number): number {
  const length = activity.endsAt - activity.startedAt;
  const done = length > 0 ? (time - activity.startedAt) / length : 0;
  return Math.max(0, Math.min(cap, done));
}

/**
 * What to show of Mando, for his state, the items, the shown game time
 * (null before there is one: the start of his action) and where he is now
 * (null before the first update; talking keeps him there).
 */
export function mandoNow(
  mando: MandoState,
  items: WorldState["items"],
  time: EpochMs | null,
  current: Target | null,
  visuals: Visuals,
): MandoNow {
  const config = visuals.characters;
  const activity = mando.activity;
  const look: MandoLook | null = activity ? config.mando.looks[activity.action] : null;
  const fraction = activity && time !== null ? fractionDone(activity, time, config.actionProgressCap) : 0;
  const target = targetFor(mando, look, fraction, current, visuals);

  // The look, with each change that applies laid over it in turn.
  const room = mando.location === "away" ? null : mando.location;
  const phase = look?.phases?.filter((each) => each.from <= fraction).at(-1);
  const changes: (LookChange | undefined)[] = [
    look ?? undefined,
    room ? look?.inRoom?.[room] : undefined,
    activity?.boosts?.preppedMeal ? look?.preppedMeal : undefined,
    phase,
  ];
  let clip: ClipName | null = null;
  let holds: readonly PropHold[] = [];
  let phoneHold: PropHold | null = look === null ? config.mando.phoneInHand : null;
  let reactions: readonly ReactionName[] = [];
  let effects: readonly EffectName[] = [];
  let fromStop: readonly PropHold[] = [];
  for (const change of changes) {
    if (!change) continue;
    if (change.clip !== undefined) clip = change.clip;
    // A phase that names its own clip is a new part of the action: it says what's held afresh.
    if (change.holds !== undefined || change === phase) holds = change.holds ?? [];
    if (change.phone !== undefined || change === phase) phoneHold = change.phone ?? null;
    if (change.room !== undefined || change === phase) reactions = change.room ?? [];
    if (change.fromStop !== undefined) fromStop = change.fromStop;
    if (change.effects !== undefined || change === phase) effects = change.effects ?? [];
  }
  const route = look && typeof look.where === "object" && "route" in look.where ? look.where.route : [];
  const stop = routeStop(route, fraction);
  if (stop?.clip !== undefined) clip = stop.clip;
  if (stop?.holds !== undefined) holds = stop.holds;
  if (stop?.room !== undefined) reactions = stop.room;
  if (stop?.effects !== undefined) effects = stop.effects;
  const stopBefore = stop ? route[route.indexOf(stop) - 1] : undefined;

  const spot = target === "away" ? null : config.spots[target];
  if (look?.seatedClip !== undefined && spot?.pose === "sit") clip = look.seatedClip;
  const lying = spot?.pose === "lie";
  let phone: MandoNow["phone"] = "none";
  if (items.phone === "withMando" && target !== "away") {
    if (lying) phone = "rest";
    else if (phoneHold) phone = "hand";
  }
  return {
    target,
    clip,
    walkClip: stop?.walkClip ?? "walk",
    // He keeps his phone in his hand till he's there, even if he's about to put it down by him.
    walkHolds: [...(stop?.walkHolds ?? []), ...(phone === "none" ? [] : [config.mando.phoneInHand])],
    walkEffects: stop?.walkEffects ?? [],
    holds: target === "away" ? [] : [...holds, ...(phone === "hand" && phoneHold ? [phoneHold] : [])],
    fromStop,
    boxes: { onTheWay: stopBefore?.boxes ?? 0, there: stop?.boxes ?? 0 },
    phone,
    phoneRest: phone === "rest" ? (spot?.phoneRest ?? null) : null,
    controller: items.controller === "hidden" ? "none" : holds.some((hold) => hold.prop === "controller") ? "hands" : "table",
    room: reactions,
    effects,
    via: look?.via ?? null,
    viaFor: look?.viaFor ?? null,
    viaClip: look?.viaClip ?? null,
    asleep: look?.asleep ?? false,
    undressed: look?.undressedAt !== undefined && look.undressedAt === target,
    usesFridge: look?.usesFridge ?? false,
    share: 1 / Math.max(1, route.length),
    done: fraction,
    until: stop ? (route.indexOf(stop) + 1) / route.length : (look?.phases?.find((each) => each.from > fraction)?.from ?? 1),
  };
}

/** The stop on a route for how far through the action he is: an equal share each. */
function routeStop<T>(route: readonly T[], fraction: number): T | null {
  return route[Math.min(route.length - 1, Math.floor(fraction * route.length))] ?? null;
}

/** Where he should be for his state and look. */
function targetFor(mando: MandoState, look: MandoLook | null, fraction: number, current: Target | null, visuals: Visuals): Target {
  const { spots, roomSpots } = visuals.characters;
  const room = mando.location;
  if (room === "away") return "away";
  const idle = roomSpots[room].idle;
  if (look === null) return idle;
  const where = look.where;
  if (where === "stay") {
    return current !== null && current !== "away" && spots[current].room === room ? current : idle;
  }
  if (where === "phoneSpot") return roomSpots[room].phone;
  if ("route" in where) return routeStop(where.route, fraction)?.spot ?? idle;
  return where.spots[room] ?? idle;
}
