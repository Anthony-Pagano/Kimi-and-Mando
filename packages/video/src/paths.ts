// Where this package keeps its files: all under `data/`, which git ignores.

import { fileURLToPath } from "node:url";

const inRepo = (path: string): string => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

export const PATHS = {
  videos: inRepo("data/videos"),
  voiceSamples: inRepo("data/voices"),
  /** The voice model, downloaded once (about 90 MB). */
  voiceModel: inRepo("data/voice-model"),
  viewer: inRepo("packages/viewer"),
} as const;
