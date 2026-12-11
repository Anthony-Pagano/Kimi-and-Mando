// One thinking turn for Mando: fill his prompt template with his situation, get
// { thought, speech, action, minutes }, check it, and apply the action. See docs/design/brain-loop.md.
// Bad replies and impossible actions are rejected with a reason he sees next
// time; nothing is quietly fixed. A failing AI call never crashes the run.

import type { ActionRequest, EpochMs, WorldState } from "@kimi-mando/shared";
import { startAction } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { AGENT_SETTINGS, type NeedsDisplay } from "../config/settings";
import { EMPTY_MEMORY, rememberAction, rememberThought, type ShortTermMemory } from "../memory/short-term";
import { mandoPromptValues } from "../perception/mando-view";
import { buildMandoPrompt } from "../prompt/build-prompt";
import type { PromptFile } from "../prompt/prompt-file";
import { parseMandoResponse } from "../response/parse-response";
import { eventForMando } from "./describe-event";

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
  readonly outcome: "started" | "rejected" | "invalid" | "failed";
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
  promptFile: PromptFile,
  trigger: string,
  display: NeedsDisplay = AGENT_SETTINGS.needsDisplay,
): Promise<TurnResult> {
  const at = world.time;
  const empty = { at, trigger, thought: null, speech: null, action: null };
  const prompt = buildMandoPrompt(promptFile, mandoPromptValues(world, mind.memory, { heard: null, talkAllowed: true, lastRejection: mind.lastRejection }, display));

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

  const { thought, speech } = parsed.response;
  const action: ActionRequest =
    parsed.response.minutes === undefined
      ? { action: parsed.response.action }
      : { action: parsed.response.action, minutes: parsed.response.minutes };
  let memory = rememberThought(mind.memory, { at, text: thought });
  if (speech !== "") memory = rememberAction(memory, { at, text: `said "${speech}"` });
  const said = { at, trigger, thought, speech, action };

  const started = startAction(world, action);
  if (!started.ok) {
    const reason = `You tried ${action.action}: ${started.reason}`;
    return {
      world,
      mind: { memory, lastThoughtAt: at, lastRejection: reason },
      record: { ...said, outcome: "rejected", reason: started.reason },
    };
  }

  memory = rememberAction(memory, { at, text: eventForMando(started.event, started.world) ?? "" });
  return {
    world: started.world,
    mind: { memory, lastThoughtAt: at, lastRejection: null },
    record: { ...said, outcome: "started", reason: null },
  };
}
