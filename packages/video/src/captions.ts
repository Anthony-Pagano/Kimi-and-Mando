// What he says, a few words at a time, for people watching without sound.

import type { Caption } from "@kimi-mando/shared";
import { VIDEO_SETTINGS } from "./config/settings";

/** Splits text into what people see as single characters, so an emoji is never cut in two. */
const characters = (text: string): string[] => [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].map((part) => part.segment);

/** A word in pieces that each fit in one caption. Nearly always just the word. */
function pieces(word: string): string[] {
  const parts = [""];
  for (const character of characters(word)) {
    if (parts.at(-1)!.length + character.length > VIDEO_SETTINGS.caption.chars) parts.push("");
    parts[parts.length - 1] += character;
  }
  return parts;
}

/** The line as captions, one after the other from `from` to `to` seconds. Longer ones stay longer. */
export function captionsFor(line: string, from: number, to: number): Caption[] {
  const { words: mostWords, chars } = VIDEO_SETTINGS.caption;
  const texts: string[] = [];
  const said = line.split(/\s+/).filter(Boolean).flatMap(pieces);
  // Shared out evenly, so the last caption isn't one lonely word.
  const each = Math.ceil(said.length / Math.ceil(said.length / mostWords));
  let words = 0;
  for (const word of said) {
    const last = texts.at(-1);
    if (last !== undefined && words < each && last.length + 1 + word.length <= chars) {
      texts[texts.length - 1] = `${last} ${word}`;
      words++;
    } else {
      texts.push(word);
      words = 1;
    }
  }
  const all = texts.reduce((sum, text) => sum + text.length, 0);
  let at = from;
  return texts.map((text, i) => {
    const start = at;
    at = i === texts.length - 1 ? to : at + ((to - from) * text.length) / all;
    return { from: start, to: at, text };
  });
}
