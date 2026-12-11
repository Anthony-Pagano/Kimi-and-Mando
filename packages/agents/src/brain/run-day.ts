// Running Mando through game time: tick the world, and when something worth
// reacting to happens, give him a turn. The same loop serves fast-forward now
// and real time later; only the waiting between ticks will differ.

import type { WorldEvent, WorldState } from "@kimi-mando/shared";
import { DIALS, tick } from "@kimi-mando/sim";
import type { ChatClient } from "../ai/client";
import { AGENT_SETTINGS, type NeedsDisplay } from "../config/settings";
import { rememberAction } from "../memory/short-term";
import { eventForMando } from "./describe-event";
import type { PromptFile } from "../prompt/prompt-file";
import { mandoTurn, NEW_MIND, QUIET, type MandoMind, type TurnRecord } from "./mando-turn";
import { thinkingTrigger } from "./triggers";

export interface RunOptions {
  /** How many game minutes to run. */
  readonly minutes: number;
  readonly client: ChatClient;
  /** The author's prompt template (prompts/mando.md), already parsed. */
  readonly prompt: PromptFile;
  readonly display?: NeedsDisplay;
  readonly random?: () => number;
  readonly onTurn?: (record: TurnRecord, world: WorldState) => void;
  readonly onEvent?: (event: WorldEvent, world: WorldState) => void;
}

export async function runMando(
  start: WorldState,
  options: RunOptions,
): Promise<{ readonly world: WorldState; readonly mind: MandoMind; readonly turns: number }> {
  const { client, prompt, onTurn, onEvent } = options;
  const display = options.display ?? AGENT_SETTINGS.needsDisplay;
  const random = options.random ?? Math.random;
  let world = start;
  let mind = NEW_MIND;
  let turns = 0;

  const takeTurn = async (trigger: string) => {
    const result = await mandoTurn(world, mind, client, prompt, trigger, QUIET, display);
    world = result.world;
    mind = result.mind;
    turns++;
    onTurn?.(result.record, world);
  };

  await takeTurn("the day begins");

  const ticks = Math.floor(options.minutes / DIALS.time.tickMinutes);
  for (let i = 0; i < ticks; i++) {
    const before = world;
    const step = tick(world, random);
    world = step.world;
    for (const event of step.events) {
      onEvent?.(event, world);
      // Starts are remembered by the turn itself; results are remembered here.
      if (event.type !== "actionStarted") {
        const text = eventForMando(event, world);
        if (text !== null) mind = { ...mind, memory: rememberAction(mind.memory, { at: event.at, text }) };
      }
    }
    const trigger = thinkingTrigger(before, world, step.events, mind.lastThoughtAt);
    if (trigger !== null) await takeTurn(trigger);
  }

  return { world, mind, turns };
}
