// One thinking turn for Mando: fill his prompt template with his situation, get
// { thought, speech, action, minutes }, check it, and apply the action.
// See docs/design/brain-loop.md. Bad replies and impossible actions are
// rejected with a reason he sees next time; nothing is quietly fixed. A failing
// AI call never crashes the run.
//
// His speech is said out loud only when his action goes ahead: a rejected turn
// says nothing, and he tries again next time.

import type { ActionRequest, EpochMs, WorldState } from "@kimi-mando/shared";
import { isHobbyAction, readNote, startAction, VIDEO_ACTIONS } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { AGENT_SETTINGS, type NeedsDisplay } from "../config/settings";
import type { VideoNote } from "../content/past-videos";
import { whyNotSay } from "../content/text-rules";
import { EMPTY_LONG_TERM, type LongTermMemory } from "../memory/long-term";
import { EMPTY_MEMORY, rememberAction, rememberThought, type ShortTermMemory } from "../memory/short-term";
import { mandoPromptValues } from "../perception/mando-view";
import type { Situation } from "../perception/situation";
import { buildMandoPrompt } from "../prompt/build-prompt";
import type { VideoInShort } from "../originality/alike";
import type { PromptFile } from "../prompt/prompt-file";
import { parseMandoResponse } from "../response/parse-response";
import { eventForMando } from "./describe-event";

/** What Mando carries between turns. */
export interface MandoMind {
  readonly memory: ShortTermMemory;
  /** Big moments and weekly reflections, kept for good. */
  readonly longTerm: LongTermMemory;
  readonly lastThoughtAt: EpochMs | null;
  /** Why his last choice didn't work, shown in his next prompt. */
  readonly lastRejection: string | null;
  /** What he wrote down about how his videos did, oldest first. He sees it when he makes one. */
  readonly videoNotes: readonly VideoNote[];
  /** Every video that ever went up, in short and for good. Only code reads it, to tell when a new one is too much like one of them. */
  readonly videosMade: readonly VideoInShort[];
}

export const NEW_MIND: MandoMind = { memory: EMPTY_MEMORY, longTerm: EMPTY_LONG_TERM, lastThoughtAt: null, lastRejection: null, videoNotes: [], videosMade: [] };

/** The conversation as one agent's turn sees it: what was just said to them, and whether talking is still allowed. */
export type Hearing = Pick<Situation, "heard" | "justSpoke" | "talkAllowed">;
export const QUIET: Hearing = { heard: null, talkAllowed: true };

/** What happened in one turn, for the log. */
export interface TurnRecord {
  readonly at: EpochMs;
  readonly trigger: string;
  readonly thought: string | null;
  readonly speech: string | null;
  readonly action: ({ readonly action: string } & Omit<ActionRequest, "action">) | null;
  readonly outcome: "started" | "rejected" | "invalid" | "failed";
  readonly reason: string | null;
  /** How they came across, if the reply said (optional; for the viewer). */
  readonly mood?: string;
}

export interface TurnResult<Mind> {
  readonly world: WorldState;
  readonly mind: Mind;
  readonly record: TurnRecord;
  /** What the other agent hears from this turn, or null. */
  readonly spoken: string | null;
  /** The turn's action went ahead and was only talk (or waiting): it keeps a conversation going rather than ending it. */
  readonly talking: boolean;
  /** The hobby of his that Kimi said something encouraging about, if she did and he heard it. */
  readonly cheer?: string;
}

export async function mandoTurn(
  world: WorldState,
  mind: MandoMind,
  client: ChatClient,
  promptFile: PromptFile,
  trigger: string,
  hearing: Hearing = QUIET,
  display: NeedsDisplay = AGENT_SETTINGS.needsDisplay,
): Promise<TurnResult<MandoMind>> {
  const at = world.time;
  const empty = { at, trigger, thought: null, speech: null, action: null };
  const situation: Situation = { ...hearing, lastRejection: mind.lastRejection };
  const prompt = buildMandoPrompt(promptFile, mandoPromptValues(world, mind.memory, mind.longTerm, situation, display));

  let text: string;
  try {
    text = await client.complete(prompt);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { world, mind: { ...mind, lastThoughtAt: at }, record: { ...empty, outcome: "failed", reason }, spoken: null, talking: false };
  }

  // He's seen her note now (it was in his prompt), so it moves into his memory.
  let memory = mind.memory;
  const note = world.mando.location === "away" ? { world, note: null } : readNote(world);
  if (note.note !== null) memory = rememberAction(memory, { at, text: `read a note from Kimi: "${note.note}"` });
  const seen = note.world;

  const parsed = parseMandoResponse(text);
  if (!parsed.ok) {
    return {
      world: seen,
      mind: { ...mind, memory, lastThoughtAt: at, lastRejection: parsed.reason },
      record: { ...empty, outcome: "invalid", reason: parsed.reason },
      spoken: null,
      talking: false,
    };
  }

  const { thought, speech, minutes, video, topic, about, again } = parsed.response;
  const action: ActionRequest = {
    action: parsed.response.action,
    ...(minutes === undefined ? {} : { minutes }),
    ...(video === undefined || !VIDEO_ACTIONS.includes(parsed.response.action) ? {} : { video }),
    ...(topic === undefined || !isHobbyAction(parsed.response.action) ? {} : { topic }),
    ...(parsed.response.action !== "requestItem" ? {} : { ...(topic === undefined ? {} : { topic }), ...(about === undefined ? {} : { about }) }),
    ...(parsed.response.action !== "research" ? {} : { ...(topic === undefined ? {} : { topic }), ...(about === undefined ? {} : { about }), ...(again === true ? { again } : {}) }),
  };
  memory = rememberThought(memory, { at, text: thought });
  const mood = parsed.response.mood;
  const said = { at, trigger, thought, speech, action, ...(mood === undefined ? {} : { mood }) };

  const refusal = talkRefusal(action, speech, hearing) ?? topicRefusal(action);
  const started = refusal === null ? startAction(seen, action) : { ok: false as const, reason: refusal };
  if (!started.ok) {
    const reason = `You tried ${action.action}: ${started.reason}`;
    return {
      world: seen,
      mind: { ...mind, memory, lastThoughtAt: at, lastRejection: reason },
      record: { ...said, outcome: "rejected", reason: started.reason },
      spoken: null,
      talking: false,
    };
  }

  if (speech !== "") memory = rememberAction(memory, { at, text: `said "${speech}"` });
  memory = rememberAction(memory, { at, text: eventForMando(started.event, started.world) ?? action.action });
  return {
    world: started.world,
    mind: { ...mind, memory, lastThoughtAt: at, lastRejection: null },
    record: { ...said, outcome: "started", reason: null },
    spoken: speech === "" ? null : speech,
    talking: action.action === "talkToKimi",
  };
}

/** Talking to Kimi needs something to say, and stops once the conversation has hit its cap. */
function talkRefusal(action: ActionRequest, speech: string, hearing: Hearing): string | null {
  if (action.action !== "talkToKimi") return null;
  if (!hearing.talkAllowed) return "You've been talking a while: do something instead.";
  if (speech.trim() === "") return "You chose to talk to Kimi but didn't say anything.";
  return null;
}

/** What he looks up goes to a search and may end up in a video, and what he asks for is there for everyone to see, so both keep to the same words as his videos. */
function topicRefusal({ action, topic = "", about = "" }: ActionRequest): string | null {
  const why = whyNotSay(`${topic} ${about}`);
  return why === null ? null : `${action === "requestItem" ? "Ask for" : "Look up"} something else: ${why}.`;
}
