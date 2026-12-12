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

/** The words in pieces of at most `most` characters: whole sentences where they fit, then whole words. */
function pieces(words: string, most: number): string[] {
  const done: string[] = [];
  let piece = "";
  const add = (part: string): void => {
    const longer = piece === "" ? part : `${piece} ${part}`;
    if (longer.length <= most) {
      piece = longer;
      return;
    }
    if (piece !== "") done.push(piece);
    piece = part;
  };
  for (const sentence of words.split(/(?<=[.!?]) /)) {
    if (sentence.length <= most) {
      add(sentence);
      continue;
    }
    for (const word of sentence.split(" ")) {
      for (let at = 0; at < word.length; at += most) add(word.slice(at, at + most));
    }
  }
  if (piece !== "") done.push(piece);
  return done;
}

/** Says words a piece at a time and joins them up, for a voice that can't say more than `most` characters at once. */
export async function sayInPieces(words: string, most: number, say: (piece: string) => Promise<Sound>): Promise<Sound> {
  const sounds: Sound[] = [];
  for (const piece of pieces(words, most)) sounds.push(await say(piece));
  const samples = new Float32Array(sounds.reduce((total, sound) => total + sound.samples.length, 0));
  let at = 0;
  for (const sound of sounds) {
    samples.set(sound.samples, at);
    at += sound.samples.length;
  }
  return { samples, rate: sounds[0]!.rate };
}
