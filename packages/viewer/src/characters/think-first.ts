// First the thought, then the action. The world tells what somebody thinks and
// what they begin to do in one update, both at once. This sits between the
// updates and the stage (the director), and holds the action back until the
// bubbles say the thought has been read (`begins`). Meanwhile he stays as he
// was, and she does nothing yet.
//
// Only the picture waits: the world has moved on, and the history and the
// numbers along the top follow it straight away.

import type { EpochMs, WorldState } from "@kimi-mando/shared";
import type { LogEntry, WorldUpdate } from "../data/feed";

type Who = "mando" | "kimi";

/** What this needs of the stage. */
export interface ActingStage {
  apply(update: WorldUpdate): void;
  catchUp(entries: readonly LogEntry[]): void;
}

export interface ThinkFirst extends ActingStage {
  /** The thought of someone's turn at this time has been read: now they do what they chose. */
  begins(who: Who, at: EpochMs): void;
  /** The world as it's shown, or null before the first update. */
  readonly world: WorldState | null;
}

/** Who's still thinking, and the time of the turn they're thinking in. */
type Thinking = ReadonlyMap<Who, EpochMs>;

/**
 * The world to show while somebody thinks: `world`, without what they've
 * begun. `shown` is what was on stage before.
 */
export function beforeTheyAct(world: WorldState, shown: WorldState, thinking: Thinking): WorldState {
  const { activity } = world.kimi;
  const kimi = activity !== null && activity.startedAt === thinking.get("kimi") ? { ...world.kimi, activity: null } : world.kimi;
  if (!thinking.has("mando")) return { ...world, kimi };
  // Just back from being out, he comes in first, and thinks there. Otherwise he stays at what he was doing.
  const backHome = shown.mando.location === "away" && world.mando.location !== "away";
  const { location, activity: before } = backHome ? { location: world.mando.location, activity: null } : shown.mando;
  // The home stays as it was too: what he takes or uses goes as he begins. Only his phone and controller are where they are now: what she has hidden meanwhile is gone.
  return { ...shown, time: world.time, items: world.items, kimi, mando: { ...world.mando, location, activity: before } };
}

/** Puts thoughts before actions on this stage. `realNow` is the page's real time in milliseconds. */
export function createThinkFirst(stage: ActingStage, realNow: () => number = () => performance.now()): ThinkFirst {
  const thinking = new Map<Who, EpochMs>();
  let latest: { readonly update: WorldUpdate; readonly cameAt: number } | null = null;
  let shown: WorldState | null = null;

  function send(update: WorldUpdate): void {
    shown = shown === null ? update.state : beforeTheyAct(update.state, shown, thinking);
    stage.apply({ ...update, state: shown });
  }

  function begins(who: Who, at: EpochMs): void {
    // An older turn's thought: they're on to the next one already.
    if (latest === null || thinking.get(who) !== at) return;
    thinking.delete(who);
    const { update, cameAt } = latest;
    // The same world again, told later: its time has run on, and its news has been told.
    send({ ...update, log: [], ago: (update.ago ?? 0) + realNow() - cameAt });
  }

  return {
    get world() {
      return shown;
    },
    catchUp: (entries) => stage.catchUp(entries),
    apply(update) {
      // Another moment, or the page has just connected: that's how it is, with nobody to wait for.
      if (update.jump || update.backlog) thinking.clear();
      for (const entry of update.log) {
        if (entry.kind !== "mind" || entry.mind.response === null) continue;
        // On to the next turn before the last thought was read: what they chose then begins now, or they'd never be seen at it.
        const before = thinking.get(entry.mind.who);
        if (before !== undefined) begins(entry.mind.who, before);
      }
      for (const entry of update.log) {
        if (entry.kind === "mind" && entry.mind.response !== null) thinking.set(entry.mind.who, entry.mind.at);
        // He has what he was searching for: he stops, and thinks with nothing to do.
        if (entry.kind === "event" && entry.event.type === "itemFound" && entry.event.searching && shown) shown = { ...shown, mando: { ...shown.mando, activity: null } };
      }
      // They've moved: the new home is there at once, as the dark lifts.
      if (shown?.mando.activity?.action === "movingOut") thinking.delete("mando");
      latest = { update, cameAt: realNow() };
      send(update);
    },
    begins,
  };
}
