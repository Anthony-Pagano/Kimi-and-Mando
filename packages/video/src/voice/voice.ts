// What a voice has to do, whichever one it is, so switching to another is one
// setting (docs/design/instagram.md, "The finished video").

import type { Sound } from "../sound/sound";

export interface Voice {
  /** The line, spoken. `speed` is 1 for his usual pace. Null if there's nothing in it to say. */
  speak(line: string, speed: number): Promise<Sound | null>;
}

/** Typed marks, and the plain ones a voice knows. */
const PLAIN: readonly (readonly [RegExp, string])[] = [
  [/…/g, "..."],
  [/[“”]/g, '"'],
  [/[‘’]/g, "'"],
  [/[–—]/g, ", "],
];

/** The line as it should be said: plain marks, no emoji or other symbols, hashtags as words. "" if no words are left. */
export function speakable(line: string): string {
  const plain = PLAIN.reduce((text, [mark, instead]) => text.replace(mark, instead), line);
  const words = plain
    .replace(/[^\p{Letter}\p{Mark}\p{Number}\s.,!?'"$%&:;()-]/gu, "")
    // Emoji leave bits behind that can't be seen: variation and joining marks.
    .replace(/[️‍]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return /[\p{Letter}\p{Number}]/u.test(words) ? words : "";
}
