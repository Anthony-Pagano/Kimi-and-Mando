// One thinking turn for Mando: show him his situation, get { thought, speech,
// action }, check it, and apply the action. See docs/design/brain-loop.md.
// Bad replies and impossible actions are rejected with a reason he sees next
// time; nothing is quietly fixed. A failing AI call never crashes the run.

import type { ActionRequest, EpochMs, WorldState } from "@kimi-mando/shared";
import { startAction } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { AGENT_SETTINGS, type NeedsDisplay } from "../config/settings";
import { EMPTY_MEMORY, rememberAction, rememberThought, type ShortTermMemory } from "../memory/short-term";
import { describeMandoView } from "../perception/mando-view";
import { buildMandoPrompt } from "../prompt/build-prompt";
import { parseMandoResponse } from "../response/parse-response";
import { describeEvent } from "./describe-event";

/** What Mando carries between turns. */
export interface MandoMind {
  readonly memory: ShortTermMemory;
  readonly lastThoughtAt: EpochMs | null;
  /** Why his last choice didn't work, shown in his next prompt. */
  readonly lastRejection: string | null;
}

export const NEW_MIND: MandoMind = { memory: EMPTY_MEMORY, lastThoughtAt: null, lastRejection: null };

/** What happened in one turn, for the log. */
export interface TurnRecord {
  readonly at: EpochMs;
  readonly trigger: string;
  readonly thought: string | null;
  readonly speech: string | null;
  readonly action: ActionRequest | null;
  readonly outcome: "started" | "idle" | "rejected" | "invalid" | "failed";
  readonly reason: string | null;
}

export interface TurnResult {
  readonly world: WorldState;
  readonly mind: MandoMind;
  readonly record: TurnRecord;
}

export async function mandoTurn(
  world: WorldState,
  mind: MandoMind,
  client: ChatClient,
  identity: string,
  trigger: string,
  display: NeedsDisplay = AGENT_SETTINGS.needsDisplay,
): Promise<TurnResult> {
  const at = world.time;
  const empty = { at, trigger, thought: null, speech: null, action: null };
  const prompt = buildMandoPrompt(identity, describeMandoView(world, mind.memory, mind.lastRejection, display));

  let text: string;
  try {
    text = await client.complete(prompt);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { world, mind: { ...mind, lastThoughtAt: at }, record: { ...empty, outcome: "failed", reason } };
  }

  const parsed = parseMandoResponse(text);
  if (!parsed.ok) {
    return {
      world,
      mind: { ...mind, lastThoughtAt: at, lastRejection: parsed.reason },
      record: { ...empty, outcome: "invalid", reason: parsed.reason },
    };
  }

  const { thought, speech, action } = parsed.response;
  let memory = rememberThought(mind.memory, { at, text: thought });
  if (speech !== "") memory = rememberAction(memory, { at, text: `said "${speech}"` });
  const said = { at, trigger, thought, speech, action };

  if (action === null) {
    return { world, mind: { memory, lastThoughtAt: at, lastRejection: null }, record: { ...said, outcome: "idle", reason: null } };
  }

  const started = startAction(world, action);
  if (!started.ok) {
    const reason = `You tried ${action.action}: ${started.reason}`;
    return {
      world,
      mind: { memory, lastThoughtAt: at, lastRejection: reason },
      record: { ...said, outcome: "rejected", reason: started.reason },
    };
  }

  memory = rememberAction(memory, { at, text: describeEvent(started.event) });
  return {
    world: started.world,
    mind: { memory, lastThoughtAt: at, lastRejection: null },
    record: { ...said, outcome: "started", reason: null },
  };
}
