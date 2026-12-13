// Makes one whole video on this computer, with everything that takes: the
// voice, the browser that draws, and ffmpeg. Used by `npm run video` and by the
// video worker.

import type { ShotList } from "@kimi-mando/shared";
import { VIDEO_SETTINGS } from "./config/settings";
import { browserFilmer } from "./render/browser";
import { ffmpegEncoder } from "./render/encode";
import { makeVideo, type MadeVideo } from "./render/make-video";
import { kokoroVoice } from "./voice/kokoro";

export interface HereOptions {
  readonly list: ShotList;
  /** "15:30" in Sydney, and how messy the apartment was. */
  readonly time: string;
  readonly mess: number;
  readonly out: string;
  readonly voice?: string | undefined;
}

export async function makeHere({ list, time, mess, out, voice: name = VIDEO_SETTINGS.voice.name }: HereOptions): Promise<MadeVideo> {
  // The date only matters for the light, and any day will do; Sydney is 11 hours ahead of UTC on this one.
  const at = Date.parse(`2026-12-16T${time}:00+11:00`);
  const voice = await kokoroVoice(name);
  const filmer = await browserFilmer();
  try {
    const onShot = (shot: number): void => console.log(`Filming shot ${shot} of ${list.shots.length}`);
    return await makeVideo(list, { time: at, mess }, out, { voice, filmer, encoder: ffmpegEncoder, onShot });
  } finally {
    await filmer.close();
  }
}
