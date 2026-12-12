// Works out a video's timing from its shot list and the spoken lines: how many
// frames each shot lasts, how his mouth moves, when the captions change, and
// the whole soundtrack. Nothing is drawn yet.

import type { EpochMs, FilmJob, ShotList } from "@kimi-mando/shared";
import { DIALS } from "@kimi-mando/sim";
import { captionsFor } from "./captions";
import { VIDEO_SETTINGS } from "./config/settings";
import { makeEffect } from "./sound/effects";
import { mouthFrom } from "./sound/mouth";
import { secondsOf, type Sound } from "./sound/sound";

/** The apartment as it was when he filmed. */
export interface Scene {
  readonly time: EpochMs;
  readonly mess: number;
}

export interface VideoPlan {
  readonly jobs: readonly FilmJob[];
  readonly sound: Sound;
  readonly seconds: number;
}

/**
 * Plans the video. `voices` holds each shot's spoken line, or null where he
 * says nothing. Throws, saying how long it is, if it's too long or too short.
 */
export function planVideo(list: ShotList, voices: readonly (Sound | null)[], scene: Scene): VideoPlan {
  const { width, height, fps, soundRate: rate, beforeLine, afterLine, silentShot, titleShows, pace, volume, effectComes } = VIDEO_SETTINGS;
  const track: { readonly sound: Sound; readonly at: number; readonly volume: number }[] = [];
  let framesBefore = 0;

  const jobs = list.shots.map((shot, index): FilmJob => {
    const voice = voices[index] ?? null;
    const effect = shot.sound === "none" ? null : makeEffect(shot.sound, rate);
    const effectLast = shot.sound !== "none" && effectComes[shot.sound] === "afterLine";
    const lineEnds = voice ? beforeLine + secondsOf(voice) : 0;
    const effectAt = effectLast ? lineEnds : 0;
    const needed = Math.max(voice ? lineEnds + afterLine : silentShot, effect ? effectAt + secondsOf(effect) : 0);
    const frames = Math.round(needed * fps);
    const startsAt = framesBefore / fps;
    if (voice) track.push({ sound: voice, at: startsAt + beforeLine, volume: volume.voice });
    if (effect) track.push({ sound: effect, at: startsAt + effectAt, volume: volume.effects });
    framesBefore += frames;
    return {
      shot,
      title: startsAt < titleShows ? { text: list.title, until: titleShows - startsAt } : null,
      ...scene,
      frames,
      fps,
      width,
      height,
      pace: pace[shot.speed],
      mouth: mouthFrom(voice, beforeLine, frames, fps),
      captions: voice ? captionsFor(shot.line, beforeLine, lineEnds) : [],
    };
  });

  const seconds = framesBefore / fps;
  const { min, max } = DIALS.video.seconds;
  if (seconds > max) throw new Error(`The video would be ${Math.ceil(seconds)} seconds long; the most is ${max}.`);
  if (seconds < min) throw new Error(`The video would be ${Math.floor(seconds)} seconds long; the least is ${min}.`);

  const samples = new Float32Array(Math.round(seconds * rate));
  for (const { sound, at, volume: loud } of track) {
    if (sound.rate !== rate) throw new Error(`A sound came at ${sound.rate} samples a second, not ${rate}.`);
    const from = Math.round(at * rate);
    // A sample past the end is simply dropped: a Float32Array ignores it.
    sound.samples.forEach((sample, i) => (samples[from + i] = (samples[from + i] ?? 0) + sample * loud));
  }
  const loudest = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  const level = Math.min(1, volume.most / loudest);
  return { jobs, sound: { samples: samples.map((sample) => sample * level), rate }, seconds };
}
