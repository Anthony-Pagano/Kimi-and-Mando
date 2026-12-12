// Whether a shot list keeps to the limits (docs/design/instagram.md, "The shot
// list"). Its shape is already checked by shotListSchema. How long the video
// lasts isn't known until the lines are spoken, so packages/video checks that.

import type { ShotList } from "@kimi-mando/shared";
import { DIALS } from "../config/dials";

/** The first thing wrong with the list, in words, or null if it's fine. */
export function checkShotList(list: ShotList): string | null {
  const { shots, titleMaxChars, onScreenMaxChars, captionMaxChars, maxHashtags } = DIALS.video;
  if (list.shots.length < shots.min || list.shots.length > shots.max) {
    return `The video has ${list.shots.length} shots; it needs ${shots.min} to ${shots.max}.`;
  }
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
