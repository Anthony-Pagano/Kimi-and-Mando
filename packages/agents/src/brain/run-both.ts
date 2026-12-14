// Running Mando and Kimi together through game time: tick the world, and when
// something worth reacting to happens, give each of them a turn. The same loop
// serves fast-forward now and real time later; only the waiting between ticks
// will differ.
//
// This loop is the "world server" between the agents (brain-loop.md): it
// passes speech from one to the other and saves each thought only in its
// thinker's memory. Thoughts never cross over.
//
// Each tick: the world moves, then Mando takes a turn if he should, then Kimi,
// so she can react to what he just did or said. What she says reaches him on a
// later tick, so there's never a loop within one tick.

import type { Draft, ItemMaker, WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS, earn, isForced, mandoCanHear, tick } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { AGENT_SETTINGS, type NeedsDisplay } from "../config/settings";
import type { VideoTools } from "../content/write-video";
import { fightMomentForKimi, fightMomentForMando, rememberBig, rememberEventForKimi, rememberEventForMando, type LongTermMemory } from "../memory/long-term";
import { heardMando, kimiTurnEnded, NO_WATCH, syncWatch, uncovered, type LieWatch } from "../memory/lie-watch";
import { rememberAction, type ShortTermMemory } from "../memory/short-term";
import { remembered } from "../originality/alike";
import type { PromptFile } from "../prompt/prompt-file";
import { eventForKimi, eventForMando } from "./describe-event";
import { reflect, type ReflectionRecord } from "./reflect";
import { kimiTurn, NEW_KIMI_MIND, type KimiMind } from "./kimi-turn";
import { mandoTurn, NEW_MIND, type MandoMind, type TurnRecord } from "./mando-turn";
import { kimiTrigger, thinkingTrigger } from "./triggers";
import type { InterestTools } from "../interests/interest-prompts";
import { interestWork, type InterestTrouble } from "./interest-work";
import { itemWork } from "./item-work";
import { videoWork, type Instagram, type VideoTrouble } from "./video-work";

export type Agent = "mando" | "kimi";

/** Everything a step needs, apart from how long to run. */
export interface StepOptions {
  readonly mandoClient: ChatClient;
  readonly kimiClient: ChatClient;
  /** The author's prompt templates (prompts/mando.md and prompts/kimi.md), already parsed. */
  readonly mandoPrompt: PromptFile;
  readonly kimiPrompt: PromptFile;
  /** The weekly reflection prompts (prompts/reflection-mando.md and reflection-kimi.md), already parsed. */
  readonly mandoReflectionPrompt: PromptFile;
  readonly kimiReflectionPrompt: PromptFile;
  /** What writes and checks his videos. */
  readonly videos: VideoTools;
  /** What looking things up needs. Without it, he isn't offered it. */
  readonly interests?: InterestTools;
  /** For a live game. Without it, he can't post in one. */
  readonly instagram?: Instagram;
  /** Makes the things he asks for, for his hobbies. Without it, he isn't offered to ask. */
  readonly itemMaker?: ItemMaker;
  readonly display?: NeedsDisplay;
  /** Dice for posting results (and everything else, unless the two below are given). */
  readonly random?: () => number;
  /** Dice for finding hidden things; `random` if not given. */
  readonly findRandom?: () => number;
  /** Dice for Kimi's check-in times; `random` if not given. Kept apart so her turns can't shift the world's luck. */
  readonly kimiRandom?: () => number;
  /** Dice for the week's luck; `random` if not given. */
  readonly luckRandom?: () => number;
  readonly onTurn?: (who: Agent, record: TurnRecord, world: WorldState, spoken: string | null) => void;
  /** After each event: the tick's, then what came of his filming and posting. */
  readonly onEvent?: (event: WorldEvent, world: WorldState) => void;
  /** When one of his videos passes the check, with all of it: it's posted, or in a live game on its way up. */
  readonly onPosted?: (video: Draft) => void;
  /** Whenever a video couldn't be written, edited or checked. */
  readonly onVideoTrouble?: (trouble: VideoTrouble) => void;
  /** Whenever the search, the reading or the rating of something he looked up didn't work. */
  readonly onInterestTrouble?: (trouble: InterestTrouble) => void;
  /** After each weekly reflection call, saved or not. */
  readonly onReflection?: (record: ReflectionRecord, world: WorldState) => void;
  /** After each tick, before its events and anyone's turn. */
  readonly onTick?: (world: WorldState) => void;
}

export interface RunOptions extends StepOptions {
  /** How many game minutes to run. */
  readonly minutes: number;
}

export interface RunResult {
  readonly world: WorldState;
  readonly mando: MandoMind;
  readonly kimi: KimiMind;
  readonly turns: number;
}

/**
 * A run between steps, as plain data: save it as JSON and a later `stepRun`
 * carries on exactly where it stopped (given the same dice states).
 */
export interface RunState {
  readonly world: WorldState;
  readonly mando: MandoMind;
  readonly kimi: KimiMind;
  /** What he asked about things she hid, and what she told him. */
  readonly lies: LieWatch;
  readonly turns: number;
  /** Lines of speech in a row; any action that isn't talking resets it. */
  readonly linesInARow: number;
  /** What each has been told and hasn't had a turn to react to yet. */
  readonly mandoHeard: string | null;
  readonly kimiHeard: string | null;
  /**
   * Whether each one's last AI call failed. Then what they were told waits for
   * their heartbeat instead of retrying every tick (a rate-limited API would
   * otherwise be called every 5 game minutes).
   */
  readonly mandoFailed: boolean;
  readonly kimiFailed: boolean;
  /** Whether the opening turns ("the day begins") have happened. */
  readonly begun: boolean;
}

/** A run that hasn't begun: the first `stepRun` gives each of them a turn, and every later one is a tick. */
export function startRun(world: WorldState): RunState {
  return {
    world,
    mando: NEW_MIND,
    kimi: NEW_KIMI_MIND,
    lies: syncWatch(NO_WATCH, world),
    turns: 0,
    linesInARow: 0,
    mandoHeard: null,
    kimiHeard: null,
    mandoFailed: false,
    kimiFailed: false,
    begun: false,
  };
}

const remember = (memory: ShortTermMemory, at: number, text: string | null) =>
  text === null ? memory : rememberAction(memory, { at, text });
const keepBig = (memory: LongTermMemory, at: number, text: string | null) => (text === null ? memory : rememberBig(memory, { at, text }));

/** One step: the opening turns if the run hasn't begun, otherwise one tick and the turns it leads to. */
export async function stepRun(state: RunState, options: StepOptions): Promise<RunState> {
  const { mandoClient, kimiClient, mandoPrompt, kimiPrompt, onTurn, onEvent, onTick, onReflection } = options;
  const display = options.display ?? AGENT_SETTINGS.needsDisplay;
  const random = options.random ?? Math.random;
  const findRandom = options.findRandom ?? random;
  const kimiRandom = options.kimiRandom ?? random;
  const luckRandom = options.luckRandom ?? random;
  const cap = DIALS.thinking.conversationCap;

  let { world, mando, kimi, lies, turns, linesInARow, mandoHeard, kimiHeard, mandoFailed, kimiFailed } = state;
  const now = (): RunState => ({ world, mando, kimi, lies, turns, linesInARow, mandoHeard, kimiHeard, mandoFailed, kimiFailed, begun: true });

  /** He has said something to her in this step. If she thinks now, he hears her answer whatever he's starting; by the next step it's too late. */
  let justSpoke = false;

  /** Counts a line of speech, or resets the count when someone actually does something. */
  const updateConversation = (talking: boolean, spoken: string | null) => {
    if (!talking) linesInARow = 0;
    else if (spoken !== null) linesInARow++;
  };

  /** Each remembers what they noticed. Starts are remembered by the turn that made them. */
  const notice = (event: WorldEvent): void => {
    onEvent?.(event, world);
    // His own chosen starts are remembered by his turn; a forced one (moving out) is remembered here.
    const ownStart = event.type === "actionStarted" && !isForced(event.action);
    if (!ownStart) mando = { ...mando, memory: remember(mando.memory, event.at, eventForMando(event, world)) };
    if (event.type !== "kimiActionStarted") kimi = { ...kimi, memory: remember(kimi.memory, event.at, eventForKimi(event)) };
    mando = { ...mando, longTerm: rememberEventForMando(mando.longTerm, event, world) };
    kimi = { ...kimi, longTerm: rememberEventForKimi(kimi.longTerm, event) };
    if (event.type === "itemFound" && event.caughtKimi) mando = { ...mando, longTerm: keepBig(mando.longTerm, event.at, uncovered(lies, event.item)) };
  };

  const mandoTakesTurn = async (trigger: string) => {
    const result = await mandoTurn(world, mando, mandoClient, mandoPrompt, trigger, { heard: mandoHeard, talkAllowed: linesInARow < cap }, display);
    world = result.world;
    mando = result.mind;
    turns++;
    mandoFailed = result.record.outcome === "failed";
    if (!mandoFailed) mandoHeard = null;
    if (result.record.outcome === "started") {
      updateConversation(result.talking, result.spoken);
      // Kimi sees him start something: her view of the action, never his thought.
      const activity = world.mando.activity;
      if (activity !== null) {
        const minutes = (activity.endsAt - activity.startedAt) / 60_000;
        kimi = { ...kimi, memory: remember(kimi.memory, world.time, eventForKimi({ type: "actionStarted", at: world.time, action: activity.action, minutes, ...(activity.hobby === undefined ? {} : { hobby: activity.hobby }) })) };
      }
    }
    if (result.spoken !== null) {
      kimiHeard = result.spoken;
      justSpoke = true;
      lies = heardMando(lies, result.spoken);
      kimi = { ...kimi, memory: remember(kimi.memory, world.time, `Mando said "${result.spoken}"`) };
    }
    onTurn?.("mando", result.record, world, result.spoken);
  };

  const kimiTakesTurn = async (trigger: string) => {
    const result = await kimiTurn(world, kimi, kimiClient, kimiPrompt, trigger, { heard: kimiHeard, justSpoke, talkAllowed: linesInARow < cap }, kimiRandom);
    world = result.world;
    kimi = result.mind;
    lies = syncWatch(lies, world);
    turns++;
    kimiFailed = result.record.outcome === "failed";
    if (!kimiFailed) kimiHeard = null;
    lies = kimiTurnEnded(lies, result.spoken);
    if (result.record.outcome === "started") updateConversation(result.talking, result.spoken);
    if (result.spoken !== null) {
      // Said as he got going, it's hours old by his next turn: he remembers it, but it isn't what she has "just said".
      if (mandoCanHear(world)) mandoHeard = result.spoken;
      mando = { ...mando, memory: remember(mando.memory, world.time, `Kimi said "${result.spoken}"`) };
      const action = result.record.action?.action ?? "";
      mando = { ...mando, longTerm: keepBig(mando.longTerm, world.time, fightMomentForMando(action, result.spoken)) };
      kimi = { ...kimi, longTerm: keepBig(kimi.longTerm, world.time, fightMomentForKimi(action, result.spoken)) };
    }
    onTurn?.("kimi", result.record, world, result.spoken);
    if (result.cheer !== undefined) {
      const step = earn(world, result.cheer, "cheer");
      world = step.world;
      step.events.forEach(notice);
    }
  };

  if (!state.begun) {
    await mandoTakesTurn("the day begins");
    await kimiTakesTurn("the day begins");
    return now();
  }

  const before = world;
  const step = tick(world, findRandom, luckRandom);
  world = step.world;
  onTick?.(world);
  step.events.forEach(notice);

  // He writes what he has filmed, and what he has posted is checked.
  const work = await videoWork(world, mando, options.videos, random, options.instagram);
  world = work.world;
  work.events.forEach(notice);
  if (work.note !== null) mando = { ...mando, videoNotes: [...mando.videoNotes, work.note].slice(-DIALS.video.postedKept) };
  mando = { ...mando, videosMade: remembered(mando.videosMade, world) };
  if (work.posted !== null) options.onPosted?.(work.posted);
  work.troubles.forEach((trouble) => options.onVideoTrouble?.(trouble));

  // What he has looked up is read for him, and he makes up his mind about it.
  const looked = await interestWork(world, mando, kimi, options.interests);
  world = looked.world;
  looked.events.forEach(notice);
  looked.troubles.forEach((trouble) => options.onInterestTrouble?.(trouble));

  // What he asked for, for a hobby, turns up once it's made.
  const made = itemWork(world, options.itemMaker);
  world = made.world;
  made.events.forEach(notice);
  lies = syncWatch(lies, world);

  // At the rent deadline each looks back on the week that just ended, before anyone's turn.
  const rentDay = step.events.find((e) => e.type === "rentPaid" || e.type === "evicted");
  if (rentDay !== undefined) {
    const week = world.record.weeksSurvived + world.record.evictions;
    const his = await reflect("mando", mando, mandoClient, options.mandoReflectionPrompt, world, week, eventForMando(rentDay, world) ?? "");
    mando = { ...mando, longTerm: his.longTerm };
    onReflection?.(his.record, world);
    const hers = await reflect("kimi", kimi, kimiClient, options.kimiReflectionPrompt, world, week, eventForKimi(rentDay) ?? "");
    kimi = { ...kimi, longTerm: hers.longTerm };
    onReflection?.(hers.record, world);
  }

  const happened = [...step.events, ...work.events, ...looked.events, ...made.events];
  const mandoReason = thinkingTrigger(before, world, happened, mando.lastThoughtAt, mandoHeard !== null && !mandoFailed);
  if (mandoReason !== null) await mandoTakesTurn(mandoReason);
  const kimiReason = kimiTrigger(before, world, happened, kimi, kimiHeard !== null && !kimiFailed);
  if (kimiReason !== null) await kimiTakesTurn(kimiReason);
  return now();
}

/** Runs from a new start for `minutes` of game time: the opening turns, then one step per tick. */
export async function runBoth(start: WorldState, options: RunOptions): Promise<RunResult> {
  let state = await stepRun(startRun(start), options);
  const ticks = Math.floor(options.minutes / DIALS.time.tickMinutes);
  for (let i = 0; i < ticks; i++) state = await stepRun(state, options);
  return { world: state.world, mando: state.mando, kimi: state.kimi, turns: state.turns };
}
