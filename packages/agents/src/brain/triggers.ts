// When Mando thinks. See docs/design/brain-loop.md, "When they think".
//
// He only thinks while idle: actions can't be interrupted, so a thought during
// one couldn't lead to anything. When idle, he thinks right after an action
// finishes, when a feeling changes (say he becomes hungry), or on the heartbeat.

import type { EpochMs, WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import { describeConfidence, describeMess, describeNeeds } from "../perception/feelings";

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
): string | null {
  if (after.mando.activity !== null) return null;

  const finished = events.find((e) => e.type === "actionFinished");
  if (finished?.type === "actionFinished") return `finished ${finished.action}`;

  const was = feelings(before);
  const changed = feelings(after).find((word, i) => word !== was[i]);
  if (changed !== undefined) return `now feels ${changed}`;

  const heartbeatMs = DIALS.thinking.heartbeatMinutes * 60 * 1000;
  if (lastThoughtAt === null || after.time - lastThoughtAt >= heartbeatMs) return "heartbeat";
  return null;
}
