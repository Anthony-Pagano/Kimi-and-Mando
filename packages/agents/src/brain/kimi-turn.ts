// One thinking turn for Kimi: fill her prompt template, get { thought, speech,
// action }, check it, and apply the action. Points are only spent when her
// action goes ahead. See docs/design/brain-loop.md.
//
// Her speech reaches Mando only when he can hear it (home, awake, not in a big
// action, or he has just spoken to her) and the action goes ahead. For the writing actions (note, plan, idea)
// her words are written down instead of said.

import type { EpochMs, KimiActionName, WorldState } from "@kimi-mando/shared";
import { DIALS, isTalking, isWriting, startKimiAction, whyMandoCantHear } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { EMPTY_LONG_TERM, type LongTermMemory } from "../memory/long-term";
import { EMPTY_MEMORY, rememberAction, rememberThought, type ShortTermMemory } from "../memory/short-term";
import { kimiPromptValues } from "../perception/kimi-view";
import { buildPrompt } from "../prompt/build-prompt";
import type { PromptFile } from "../prompt/prompt-file";
import { parseKimiResponse } from "../response/parse-response";
import { QUIET, type Hearing, type TurnResult } from "./mando-turn";

/** What Kimi carries between turns. */
export interface KimiMind {
  readonly memory: ShortTermMemory;
  /** Big moments and weekly reflections, kept for good. */
  readonly longTerm: LongTermMemory;
  readonly lastThoughtAt: EpochMs | null;
  /** Minutes until her next check while Mando is out or busy, drawn after each turn (30 to 60). */
  readonly nextAloneCheckMinutes: number;
  /** Minutes until her next check while Mando sleeps, drawn after each turn (120 to 180). */
  readonly nextAsleepCheckMinutes: number;
  /** Why her last choice didn't work, shown in her next prompt. */
  readonly lastRejection: string | null;
}

export const NEW_KIMI_MIND: KimiMind = {
  memory: EMPTY_MEMORY,
  longTerm: EMPTY_LONG_TERM,
  lastThoughtAt: null,
  nextAloneCheckMinutes: DIALS.thinking.kimiAloneCheckMinutes.min,
  nextAsleepCheckMinutes: DIALS.thinking.kimiAsleepCheckMinutes.min,
  lastRejection: null,
};

/** A number of minutes within the range, in whole ticks. */
function drawCheck({ min, max }: { readonly min: number; readonly max: number }, random: () => number): number {
  const tick = DIALS.time.tickMinutes;
  const steps = Math.floor((max - min) / tick);
  return min + Math.min(steps, Math.floor(random() * (steps + 1))) * tick;
}

export async function kimiTurn(
  world: WorldState,
  mind: KimiMind,
  client: ChatClient,
  promptFile: PromptFile,
  trigger: string,
  hearing: Hearing = QUIET,
  random: () => number = Math.random,
): Promise<TurnResult<KimiMind>> {
  const at = world.time;
  const empty = { at, trigger, thought: null, speech: null, action: null };
  const prompt = buildPrompt(promptFile, kimiPromptValues(world, mind.memory, mind.longTerm, { ...hearing, lastRejection: mind.lastRejection }));
  const base = {
    lastThoughtAt: at,
    nextAloneCheckMinutes: drawCheck(DIALS.thinking.kimiAloneCheckMinutes, random),
    nextAsleepCheckMinutes: drawCheck(DIALS.thinking.kimiAsleepCheckMinutes, random),
  };

  let text: string;
  try {
    text = await client.complete(prompt);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { world, mind: { ...mind, ...base }, record: { ...empty, outcome: "failed", reason }, spoken: null, talking: false };
  }

  const parsed = parseKimiResponse(text);
  if (!parsed.ok) {
    return {
      world,
      mind: { ...mind, ...base, lastRejection: parsed.reason },
      record: { ...empty, outcome: "invalid", reason: parsed.reason },
      spoken: null,
      talking: false,
    };
  }

  const { thought, speech, action, cheer, mood } = parsed.response;
  let memory = rememberThought(mind.memory, { at, text: thought });
  const said = { at, trigger, thought, speech, action: { action }, ...(mood === undefined ? {} : { mood }) };

  const capped = isTalking(action) && !hearing.talkAllowed ? "You've been talking a while: do something instead, or wait." : null;
  const cantHear = whyMandoCantHear(world, hearing.justSpoke);
  const started = capped === null ? startKimiAction(world, { action, words: speech }, hearing.justSpoke) : { ok: false as const, reason: capped };
  if (!started.ok) {
    const reason = `You tried ${action}: ${started.reason}`;
    return {
      world,
      mind: { ...mind, ...base, memory, lastRejection: reason },
      record: { ...said, outcome: "rejected", reason: started.reason },
      spoken: null,
      talking: false,
    };
  }

  const spoken = speech !== "" && !isWriting(action) && cantHear === null ? speech : null;
  const remembered = actionMemory(action, speech, cantHear);
  if (remembered !== null) memory = rememberAction(memory, { at, text: remembered });
  return {
    world: started.world,
    mind: { ...mind, ...base, memory, lastRejection: null },
    record: { ...said, outcome: "started", reason: null },
    spoken,
    talking: action === "wait" || isTalking(action),
    ...(spoken === null || cheer === undefined || NO_CHEER.includes(action) ? {} : { cheer: hobbyNamed(cheer) }),
  };
}

/** Whatever she calls it, this isn't encouraging him. */
const NO_CHEER: readonly KimiActionName[] = ["guiltTrip", "bringUpPastFailures"];

/** The hobby's name by itself: she may write it as her prompt shows it, like `chess ("Hobbyist")`. */
const hobbyNamed = (cheer: string): string => cheer.replace(/\s*\("[^"]*"\)/, "").replace(/[.!]+$/, "").trim();

/** How she remembers what she just did. Waiting silently isn't worth a memory slot. */
function actionMemory(action: KimiActionName, speech: string, cantHear: string | null): string | null {
  if (action === "wait") return null;
  if (isTalking(action)) return `you said "${speech}" (${action})`;
  if (isWriting(action)) return `you started ${action}: "${speech}"`;
  if (speech === "") return `you started ${action}`;
  if (cantHear !== null) return `you said "${speech}" but Mando didn't hear: ${cantHear}`;
  return `you started ${action} and said "${speech}"`;
}
