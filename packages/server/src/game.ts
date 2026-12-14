// One game: the run between steps, its dice, the speed, and the feed the
// viewers get. `step` moves the world one tick (the very first step is the
// opening turns) and returns the update to send. `saved` is everything needed to
// open the same game again later and carry on exactly where it stopped.
//
// Nothing here is reachable by a viewer except `hello` and `setSpeed`: the
// agents' prompts are built in `stepRun` from their own minds only.

import {
  clockFor,
  createFeed,
  diceFromSeed,
  diceFromStates,
  diceOptions,
  diceStates,
  forViewers,
  startRun,
  stepRun,
  type Agent,
  type ChatClient,
  type InterestTools,
  type InterestTrouble,
  type PromptSet,
  type RunState,
  type StepOptions,
  type TurnRecord,
  type VideoTools,
  type VideoTrouble,
} from "@kimi-mando/agents";
import type { PastMoment, ServerMessage, Speed, WorldState } from "@kimi-mando/shared";
import { SAVE_VERSION, type SavedGame } from "./store";

export type Update = Extract<ServerMessage, { type: "update" }>;
export type Hello = Extract<ServerMessage, { type: "hello" }>;

/** The two agents: their AI clients, their prompts, and what makes his videos. */
export interface Agents extends PromptSet {
  readonly mandoClient: ChatClient;
  readonly kimiClient: ChatClient;
  readonly videos: VideoTools;
  /** What looking things up needs; without it he isn't offered it. */
  readonly interests?: InterestTools;
}

export interface Game {
  /** One step: the opening turns at first, then one tick and the turns it leads to. */
  step(): Promise<Update>;
  /** Why something for his videos, or something he looked up, got no answer in the last step (from the AI or the search), or null. It's tried again soon, so the loop waits a while first. */
  workTrouble(): string | null;
  /** Why an AI call failed in the last step, for the server's own log, or null if none did. Viewers are only told that it failed. */
  whyAiFailed(): string | null;
  /** What a viewer gets on connecting. */
  hello(): Hello;
  speed(): Speed;
  /** Changes the speed. Returns the update to send every viewer (the new clock, nothing new in the log), or null if the speed didn't change. A live game's never does. */
  setSpeed(speed: Speed): Update | null;
  world(): WorldState;
  /** Everything needed to carry on later, as plain data. */
  saved(): SavedGame;
  /** The world at every step of the last game day. It's saved apart from the game (past-store.ts): the game goes on without it. */
  past(): readonly PastMoment[];
}

/** A new game from a world and a seed for its dice. */
export function newGame(world: WorldState, seed: number, speed: Speed): SavedGame {
  return { version: SAVE_VERSION, speed, run: startRun(world), dice: diceStates(diceFromSeed(seed)), history: [] };
}

/** What whoever runs the game wants to hear about: his videos, and trouble looking things up. And what makes things outside the game: a live one's way to Instagram, and the maker of things for his hobbies. */
export type VideoNews = Pick<StepOptions, "onPosted" | "onVideoTrouble" | "onInterestTrouble" | "instagram" | "itemMaker">;

/** Opens a saved game, with the last game day for its viewers if that was kept. */
export function openGame(saved: SavedGame, agents: Agents, past: readonly PastMoment[] = [], videoNews: VideoNews = {}): Game {
  let run: RunState = saved.run;
  const dice = diceFromStates(saved.dice);
  const feed = createFeed(saved.speed, saved.history, past);
  let speed = saved.speed;
  let workTrouble: string | null = null;
  let whyAiFailed: string | null = null;
  const options = {
    ...agents,
    ...diceOptions(dice),
    onTick: feed.tick,
    onEvent: feed.event,
    onTurn: (who: Agent, record: TurnRecord, world: WorldState, spoken: string | null) => {
      if (record.outcome === "failed") whyAiFailed ??= record.reason;
      feed.turn(who, record, spoken, world);
    },
    onReflection: feed.reflection,
    ...videoNews,
    onVideoTrouble: (trouble: VideoTrouble) => {
      if (trouble.unreachable) workTrouble = trouble.reason;
      videoNews.onVideoTrouble?.(trouble);
    },
    onInterestTrouble: (trouble: InterestTrouble) => {
      if (trouble.unreachable) workTrouble = trouble.reason;
      videoNews.onInterestTrouble?.(trouble);
    },
  };

  return {
    async step() {
      workTrouble = null;
      whyAiFailed = null;
      run = await stepRun(run, options);
      const update = feed.flush();
      // A step always makes a tick or turns, so there's an update; this is only a safe default.
      return update ?? { type: "update", state: forViewers(run.world), clock: feed.hello(run.world).clock, log: [] };
    },
    workTrouble: () => workTrouble,
    whyAiFailed: () => whyAiFailed,
    hello: () => feed.hello(run.world),
    speed: () => speed,
    setSpeed(next) {
      if (next === speed || run.world.content.live !== null) return null;
      speed = next;
      feed.setSpeed(next);
      return { type: "update", state: forViewers(run.world), clock: clockFor(run.world, next), log: [] };
    },
    world: () => run.world,
    saved: () => ({ version: SAVE_VERSION, speed, run, dice: diceStates(dice), history: feed.history() }),
    past: feed.past,
  };
}
