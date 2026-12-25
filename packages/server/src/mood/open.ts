// Puts the parts together that ask Kimi every night how she feels about Mando
// (docs/design/memory.md, "The experiment"). Only the author sees what she says,
// at /author/kimi. Nothing in here can reach the game: it's told how the run is,
// and gives nothing back.

import { join } from "node:path";
import { askMood, loadMoodTools, type ChatClient, type MoodTools } from "@kimi-mando/agents";
import { DIALS, sydneyDate } from "@kimi-mando/sim";
import { inWords } from "../in-words";
import type { SERVER_SETTINGS } from "../settings";
import { moodFile, type MoodFile } from "./mood-file";
import { openNightly, type Nightly } from "./nightly";

export interface MoodSide extends Nightly, Pick<MoodFile, "nights" | "startOver"> {
  /** For a saved game, at the moment it goes on from. */
  carryOn(worldTime: number): void;
}

export interface MoodOptions {
  /** Null with scripted agents: they have no feelings to ask about. */
  readonly client: ChatClient | null;
  /** The folder the game is kept in. */
  readonly data: string;
  readonly settings: (typeof SERVER_SETTINGS)["mood"];
  hasMoney(): boolean;
  say(line: string): void;
  /** Another than the real one, for tests. */
  readonly tools?: () => MoodTools;
}

export function openMood({ client, data, settings, hasMoney, say, tools = loadMoodTools }: MoodOptions): MoodSide {
  const file = moodFile(join(data, settings.file), say);
  const kept = { nights: file.nights, startOver: file.startOver, carryOn: (worldTime: number) => file.dropFrom(sydneyDate(worldTime)) };
  const never = { ...kept, watch: () => {}, stop: async () => {} };
  if (client === null) return never;
  let ready: MoodTools;
  try {
    ready = tools();
  } catch (error) {
    // Only the measuring stops: a slip in the questions mustn't keep the whole world from starting.
    say(`Kimi isn't asked how she feels. ${inWords(error)}`);
    return never;
  }
  // Math.random and not the game's dice: those would then fall differently, and asking would change what happens.
  return { ...kept, ...openNightly({ ask: (mind) => askMood(client, ready, mind, Math.random), keep: file.add, settings: { ...settings, timesANight: DIALS.mood.timesANight }, hasMoney, say }) };
}
