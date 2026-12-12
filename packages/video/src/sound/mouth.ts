// How far his mouth is open in each frame: as far as his voice is loud just then.

import { VIDEO_SETTINGS } from "../config/settings";
import type { Sound } from "./sound";

/** How loud a stretch of samples is: the root of their mean square, the usual measure. */
function loudness(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

/** One number from 0 (shut) to 1 per frame, for a voice that starts `startsAt` seconds in. */
export function mouthFrom(voice: Sound | null, startsAt: number, frames: number, fps: number): number[] {
  if (voice === null) return Array<number>(frames).fill(0);
  const sampleAt = (frame: number): number => Math.max(0, Math.round((frame / fps - startsAt) * voice.rate));
  const loud = Array.from({ length: frames }, (_, frame) => loudness(voice.samples.slice(sampleAt(frame), sampleAt(frame + 1))));
  const most = Math.max(...loud);
  // Against his own loudest moment, so a quiet voice moves his mouth as much as a loud one.
  return loud.map((level) => (most === 0 || level / most < VIDEO_SETTINGS.mouthShutBelow ? 0 : level / most));
}
