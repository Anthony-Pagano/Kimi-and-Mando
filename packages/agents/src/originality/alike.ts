// How alike two of Mando's videos are (docs/design/instagram.md, "Originality").
//
// A word table (word-table.ts) turns a text into a list of numbers, and texts
// that mean much the same get much the same numbers. Think of each list as an
// arrow: two arrows pointing the same way are the same idea, whatever words it
// was told in. How alike they are is the cosine of the angle between them, from
// 1 (the same way) down to 0 (nothing to do with each other).

import type { Draft, EpochMs, PostedVideo, WorldState } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";

/** Turns a text into its numbers. */
export type Meaning = (text: string) => readonly number[];

/** One of his videos in short: all it takes to compare a new one with it. */
export interface VideoInShort {
  /** Which video: what tells it from the others. */
  readonly filmedAt: EpochMs;
  readonly title: string;
  /** What it's about, in a sentence or two of his own. Missing for an old one. */
  readonly idea?: string;
  /** Its title and everything he says in it. */
  readonly words: string;
}

/** What comparing his videos takes. */
export interface Originality {
  /** The word table, or null while it isn't there (still downloading, or it can't be had). Then nothing is compared. */
  readonly meaning: () => Meaning | null;
  /** Told which one every compared video is most like, and how much, so whoever runs this can see if the dial is right. */
  readonly onCompared?: (line: string) => void;
}

export interface Alike {
  readonly video: VideoInShort;
  /** 0 to 1. */
  readonly score: number;
}

export function inShort({ filmedAt, idea, list: { title, shots } }: Pick<Draft | PostedVideo, "filmedAt" | "idea" | "list">): VideoInShort {
  const words = [title, ...shots.map(({ line }) => line).filter((line) => line !== "")].join("\n");
  return { filmedAt, title, ...(idea === undefined ? {} : { idea }), words };
}

const length = (arrow: readonly number[]): number => Math.hypot(...arrow);

/** The same arrow, one long, so a long text counts no more than a short one. One with no length stays as it is. */
function oneLong(arrow: readonly number[]): readonly number[] {
  const long = length(arrow);
  return long === 0 ? arrow : arrow.map((n) => n / long);
}

/** A video's arrow: half what it's about, half its words. */
function arrowOf(meaning: Meaning, { idea, words }: VideoInShort): readonly number[] {
  const ofWords = oneLong(meaning(words));
  if (idea === undefined) return ofWords;
  const ofIdea = oneLong(meaning(idea));
  return oneLong(ofWords.map((n, i) => n + ofIdea[i]!));
}

/** The one of `others` that `video` is most like, or null if there's no other. */
export function mostAlike(meaning: Meaning, video: VideoInShort, others: readonly VideoInShort[]): Alike | null {
  const arrow = arrowOf(meaning, video);
  let best: Alike | null = null;
  for (const other of others) {
    if (other.filmedAt === video.filmedAt) continue;
    // For arrows that are one long, this sum is the cosine.
    const score = arrowOf(meaning, other).reduce((sum, n, i) => sum + n * arrow[i]!, 0);
    if (best === null || score > best.score) best = { video: other, score };
  }
  return best;
}

/** Every video he has or had up: `made` (see `remembered`), and what the world holds. What he binned isn't there. */
export function everyVideo({ content }: WorldState, made: readonly VideoInShort[]): readonly VideoInShort[] {
  const { posted, drafts, posting, live } = content;
  const now = [...posted, ...drafts, ...(posting === null ? [] : [posting]), ...(live?.goingUp ?? [])].map(inShort);
  const all = new Map([...made, ...now].map((video) => [video.filmedAt, video]));
  return [...all.values()];
}

/** `made` with the videos that have gone up since. The world only keeps his latest, so this is where the older ones are remembered. */
export function remembered(made: readonly VideoInShort[], { content: { posted } }: WorldState): readonly VideoInShort[] {
  const known = new Set(made.map(({ filmedAt }) => filmedAt));
  const fresh = posted.filter(({ filmedAt }) => !known.has(filmedAt));
  return fresh.length === 0 ? made : [...made, ...fresh.map(inShort)];
}

/** The video of his that a new or changed one is too much like, or null. It's compared with every other one in `all`. Undefined if it can't be compared. */
export function tooMuchLike(originality: Originality | undefined, video: VideoInShort, all: readonly VideoInShort[]): VideoInShort | null | undefined {
  const meaning = originality?.meaning() ?? null;
  if (meaning === null) return undefined;
  const alike = mostAlike(meaning, video, all);
  if (alike === null) return null;
  const tooMuch = alike.score >= DIALS.video.originality.tooAlike;
  originality?.onCompared?.(`"${video.title}" is most like his "${alike.video.title}": ${alike.score.toFixed(2)}${tooMuch ? ", which is too much" : ""}.`);
  return tooMuch ? alike.video : null;
}
