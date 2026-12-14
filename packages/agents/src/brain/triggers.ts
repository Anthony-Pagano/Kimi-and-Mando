// When each agent thinks. See docs/design/brain-loop.md, "When they think".
//
// Both only think while idle: actions can't be interrupted, so a thought during
// one couldn't lead to anything.
// - Mando thinks right after an action finishes, when Kimi speaks to him, when
//   he finds something, on rent day, when something happens to him (a windfall
//   or a bill), when the result of one of his videos comes in, when
//   something he asked for turns up, when a feeling changes (say he becomes hungry), or on the
//   15-minute heartbeat.
// - Kimi thinks when he speaks to her, when her action finishes, when he gets
//   home, finishes a big action or finds something, on rent day, when something
//   happens to him, when a video's result comes in, when a new week starts, or
//   on her heartbeat: 15 minutes while he can hear her, a slower 30 to 60
//   minutes while he's out or in a big action, and 2 to 3 hours while he sleeps.
//   Finishing her own talking doesn't call her again while he's mid-action:
//   he can't answer until he's done, and she'd only talk over him. Nor does
//   the end of her own fun: her next check comes when it would have anyway.

import type { EpochMs, WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS, isAsleep, isBig, isFun, isTalking, mandoCanHear } from "@kimi-mando/sim";
import { describeConfidence, describeMess, describeNeeds } from "../perception/feelings";
import type { KimiMind } from "./kimi-turn";

const MS_PER_MINUTE = 60 * 1000;

/** Every feeling as a word, in a fixed order, so two moments can be compared. */
function feelings(world: WorldState): readonly string[] {
  const needWords = describeNeeds(world.mando.needs, "words").map((line) => line.split(": ")[1] ?? line);
  return [...needWords, describeConfidence(world.mando.belief, world.fortune), describeMess(world.apartment.mess)];
}

/** Why Mando should think now, or null if he shouldn't. */
export function thinkingTrigger(
  before: WorldState,
  after: WorldState,
  events: readonly WorldEvent[],
  lastThoughtAt: EpochMs | null,
  heardKimi = false,
): string | null {
  if (after.mando.activity !== null) return null;

  const finished = events.find((e) => e.type === "actionFinished");
  if (finished?.type === "actionFinished") return `finished ${finished.action}`;
  if (heardKimi) return "Kimi spoke to you";
  const found = events.find((e) => e.type === "itemFound");
  if (found?.type === "itemFound") return `found the ${found.item}`;
  if (events.some((e) => e.type === "rentPaid" || e.type === "evicted")) return "rent day";
  if (events.some((e) => e.type === "luckEvent")) return "something happened";
  if (events.some((e) => e.type === "videoResult")) return "a video's result came in";
  if (events.some((e) => e.type === "itemArrived")) return "something you asked for turned up";

  const was = feelings(before);
  const changed = feelings(after).find((word, i) => word !== was[i]);
  if (changed !== undefined) return `now feels ${changed}`;

  const heartbeatMs = DIALS.thinking.heartbeatMinutes * MS_PER_MINUTE;
  if (lastThoughtAt === null || after.time - lastThoughtAt >= heartbeatMs) return "heartbeat";
  return null;
}

/** Why Kimi should think now, or null if she shouldn't. */
export function kimiTrigger(
  before: WorldState,
  after: WorldState,
  events: readonly WorldEvent[],
  mind: KimiMind,
  mandoSpoke: boolean,
): string | null {
  if (after.kimi.activity !== null) return null;
  if (mandoSpoke) return "Mando spoke to you";

  for (const event of events) {
    // Her own fun asks nothing of her as it ends; if he has just come home, that's what she thinks about.
    if (event.type === "kimiActionFinished" && !isFun(event.action)) {
      const heCanAnswer = after.mando.activity === null;
      if (!isTalking(event.action) || heCanAnswer) return `you finished ${event.action}`;
    }
    if (event.type === "actionFinished" && isBig(event.action)) return `Mando finished ${event.action}`;
    if (event.type === "itemFound") return `Mando found the ${event.item}`;
    if (event.type === "rentPaid" || event.type === "evicted") return "rent day";
    if (event.type === "newWeek") return "a new week began";
    if (event.type === "luckEvent") return "something happened to Mando";
    if (event.type === "videoResult") return "the result of Mando's video came in";
  }
  if (before.mando.location === "away" && after.mando.location !== "away") return "Mando got home";

  if (mind.lastThoughtAt === null) return "heartbeat";
  const canHear = mandoCanHear(after);
  const asleep = isAsleep(after);
  const minutes = canHear ? DIALS.thinking.heartbeatMinutes : asleep ? mind.nextAsleepCheckMinutes : mind.nextAloneCheckMinutes;
  if (after.time - mind.lastThoughtAt < minutes * MS_PER_MINUTE) return null;
  if (canHear) return "heartbeat";
  return asleep ? "checking in while Mando is asleep" : "checking in while Mando can't hear you";
}
