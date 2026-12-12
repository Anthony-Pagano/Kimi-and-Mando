// Whether a shot list keeps to the limits (docs/design/instagram.md, "The shot
// list"). Its shape is already checked by shotListSchema. How long the video
// really lasts isn't known until the lines are spoken, so here it's guessed from
// the words: a video that can't be made should never be posted.

import type { Shot, ShotList } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";

/** About how long one shot lasts, in seconds. */
export function guessShotSeconds({ line }: Shot): number {
  const { wordsPerSecond, pauseSeconds, silentShotSeconds } = DIALS.video.guess;
  const words = line.split(/\s+/).filter(Boolean).length;
  return words === 0 ? silentShotSeconds : words / wordsPerSecond + pauseSeconds;
}

/** About how long the whole video lasts, in seconds. */
export const guessSeconds = ({ shots }: ShotList): number => shots.reduce((total, shot) => total + guessShotSeconds(shot), 0);

/** The first thing wrong with the list, in words, or null if it's fine. */
export function checkShotList(list: ShotList): string | null {
  const { shots, seconds, titleMaxChars, onScreenMaxChars, captionMaxChars, maxHashtags } = DIALS.video;
  if (list.shots.length < shots.min || list.shots.length > shots.max) {
    return `The video has ${list.shots.length} shots; it needs ${shots.min} to ${shots.max}.`;
  }
  const length = guessSeconds(list);
  if (length > seconds.max) return `The video would be about ${Math.round(length)} seconds long; the most is ${seconds.max}.`;
  if (length < seconds.min) return `The video would be about ${Math.round(length)} seconds long; the least is ${seconds.min}.`;
  if (list.title.length > titleMaxChars) return `The title is ${list.title.length} characters; the most is ${titleMaxChars}.`;
  for (const [index, { onScreen }] of list.shots.entries()) {
    if (onScreen.length > onScreenMaxChars) {
      return `The words on screen in shot ${index + 1} are ${onScreen.length} characters; the most is ${onScreenMaxChars}.`;
    }
  }
  if (list.caption.length > captionMaxChars) return `The caption is ${list.caption.length} characters; the most is ${captionMaxChars}.`;
  const hashtags = list.caption.match(/#\w/g)?.length ?? 0;
  if (hashtags > maxHashtags) return `The caption has ${hashtags} hashtags; the most is ${maxHashtags}.`;
  return null;
}
