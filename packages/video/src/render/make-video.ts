// Makes a finished video from a shot list: says the lines, plans the timing,
// draws every frame and joins it all up. Everything is made in a folder of its
// own and only moved into place once it's whole, so a half-made video never
// sits where a finished one should.

import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import type { FilmJob, ShotList } from "@kimi-mando/shared";
import { checkShotList } from "@kimi-mando/sim";
import { VIDEO_SETTINGS } from "../config/settings";
import { planVideo, type Scene } from "../plan-video";
import type { Sound } from "../sound/sound";
import type { Voice } from "../voice/voice";

/** Draws a shot, handing over each frame as a JPEG, in order. */
export interface Filmer {
  film(job: FilmJob, onFrame: (jpeg: Buffer) => Promise<void>): Promise<void>;
}

/** Joins a folder of frames (named in order) and a soundtrack into a video file. */
export interface Encoder {
  encode(frames: string, sound: Sound, to: string): Promise<void>;
}

export interface MadeVideo {
  readonly video: string;
  /** The first frame, with the title: what shows before it plays. */
  readonly cover: string;
  readonly seconds: number;
}

/** Frames are named by number, with zeros in front so they sort in order. */
export const FRAME_DIGITS = 6;

export async function makeVideo(
  list: ShotList,
  scene: Scene,
  out: string,
  deps: { readonly voice: Voice; readonly filmer: Filmer; readonly encoder: Encoder; readonly onShot?: (shot: number) => void },
): Promise<MadeVideo> {
  const problem = checkShotList(list);
  if (problem !== null) throw new Error(problem);

  // One line at a time: the voice already uses the whole computer.
  const voices: (Sound | null)[] = [];
  for (const { line, speed } of list.shots) voices.push(await deps.voice.speak(line, VIDEO_SETTINGS.pace[speed]));
  const plan = planVideo(list, voices, scene);

  await mkdir(dirname(out), { recursive: true });
  // Beside where the video goes, so moving it there is instant: it's on the same disk.
  const making = await mkdtemp(join(dirname(out), ".making-"));
  try {
    const frames = join(making, "frames");
    await mkdir(frames);
    const frame = (index: number): string => join(frames, `${String(index).padStart(FRAME_DIGITS, "0")}.jpg`);
    let drawn = 0;
    for (const [index, job] of plan.jobs.entries()) {
      deps.onShot?.(index + 1);
      await deps.filmer.film(job, (jpeg) => writeFile(frame(drawn++), jpeg));
    }
    const video = join(making, "video.mp4");
    await deps.encoder.encode(frames, plan.sound, video);
    const cover = join(dirname(out), `${basename(out, extname(out))}.jpg`);
    await rename(frame(0), cover);
    await rename(video, out);
    return { video: out, cover, seconds: plan.seconds };
  } finally {
    await rm(making, { recursive: true, force: true });
  }
}
