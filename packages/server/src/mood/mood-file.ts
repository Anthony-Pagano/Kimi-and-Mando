// Every night that Kimi was asked how she feels about Mando, in a file of its
// own beside the game. The game goes on without it, so nothing wrong with it
// ever stops the server. But the nights can't be asked again: a file that can't
// be read is put aside and never written over.

import { copyFileSync, existsSync, readFileSync, renameSync } from "node:fs";
import type { Mood } from "@kimi-mando/agents";
import { inWords } from "../in-words";
import { writeWhole } from "../write-whole";

const MOOD_VERSION = 1;

export interface MoodNight {
  /** The day she was asked about, in Sydney: "2026-12-24". */
  readonly date: string;
  /** Every time she was asked that night and gave a usable answer. Her score is the average. */
  readonly kimi: readonly Mood[];
  /** The same for a copy of her with only her recent memories. */
  readonly recentOnly: readonly Mood[];
}

export interface MoodFile {
  /** Oldest first. */
  nights(): readonly MoodNight[];
  /** Keeps a night, in place of one for the same day. */
  add(night: MoodNight): void;
  /** For a new game: the old one's nights are kept beside it. */
  startOver(): void;
  /**
   * For carrying on a game: drops this day and all after it. There are none,
   * unless someone went back to an older save. What she said about days that
   * now go another way is kept beside it.
   */
  dropFrom(date: string): void;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const areMoods = (value: unknown): boolean => Array.isArray(value) && value.every((mood) => isObject(mood) && typeof mood.score === "number" && Array.isArray(mood.answers));
/** A light check; what's inside the answers is trusted, as this server wrote it. */
const isNight = (value: unknown): value is MoodNight =>
  isObject(value) && typeof value.date === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value.date) && areMoods(value.kimi) && areMoods(value.recentOnly);

/** Throws if the file can't be used. */
function read(path: string): readonly MoodNight[] {
  if (!existsSync(path)) return [];
  const data: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isObject(data) || data.version !== MOOD_VERSION || !Array.isArray(data.nights) || !data.nights.every(isNight)) throw new Error("it isn't a list of nights this server can read");
  return data.nights;
}

export function moodFile(path: string, say: (line: string) => void): MoodFile {
  let nights: readonly MoodNight[] = [];
  try {
    nights = read(path);
  } catch (error) {
    const aside = `${path}.damaged`;
    say(`Can't use how Kimi felt at ${path} (${inWords(error)}). It's put aside as ${aside}, and a new file is started.`);
    try {
      renameSync(path, aside);
    } catch (problem) {
      say(`It couldn't be put aside: ${inWords(problem)}`);
    }
  }

  const save = (): void => {
    try {
      writeWhole(path, JSON.stringify({ version: MOOD_VERSION, nights }), { sure: true });
    } catch (error) {
      say(`Can't write down how Kimi felt, at ${path} (${inWords(error)}). It's tried again with the next night.`);
    }
  };

  return {
    nights: () => nights,
    add(night) {
      nights = [...nights.filter(({ date }) => date !== night.date), night].sort((one, other) => one.date.localeCompare(other.date));
      save();
    },
    startOver() {
      nights = [];
      try {
        if (existsSync(path)) renameSync(path, `${path}.bak`);
      } catch (error) {
        say(`Couldn't put aside how Kimi felt in the last game: ${inWords(error)}`);
      }
    },
    dropFrom(date) {
      const before = nights.filter((night) => night.date < date);
      if (before.length === nights.length) return;
      // Not .bak: that may be the last game's, and this could be a return to it.
      const aside = `${path}.undone`;
      try {
        copyFileSync(path, aside);
      } catch (error) {
        return say(`Couldn't put aside how Kimi felt from ${date} on, so it stays: ${inWords(error)}`);
      }
      say(`This save is from ${date}, so how Kimi felt that day and later hasn't happened yet. It's kept as ${aside}.`);
      nights = before;
      save();
    },
  };
}
