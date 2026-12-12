// Plays Mando's clips and blends from one to the next. three.js's
// AnimationMixer does the playing; this file only decides how much each
// clip counts (its weight) as one fades in and the others fade out.

import { AnimationMixer, type AnimationAction, type AnimationClip, type Object3D } from "three";
import type { ClipName, Visuals } from "../config/visuals";

export interface MandoAnimator {
  /** Starts blending into this clip (or idle, if the model hasn't got it). Asking again for the one already playing changes nothing. */
  play(name: ClipName): void;
  /** Says how fast he's walking, in metres per second, so his walking clips keep up with the floor. */
  pace(speed: number): void;
  /** Stops everything: the next clip goes straight in, with no blend from the last one. */
  startOver(): void;
  /** Moves the clips and the blend on by `seconds` (call every frame). */
  update(seconds: number): void;
  /** The clip he's blending into (or holding). */
  readonly playing: ClipName | null;
  /** How many seconds into it he is (from 0 again each time it starts over). */
  readonly seconds: number;
  /** Another clip still counts for something: he isn't all the way in this one's pose yet. */
  readonly blending: boolean;
  /** How much each clip counts right now; they add up to 1. For tests. */
  weights(): ReadonlyMap<string, number>;
}

/**
 * The animator for a model whose pieces the clips' tracks name. Every clip
 * fading out loses weight at the same pace as the new one gains it, and the
 * weights are then shared out so they add up to 1: the pose is always a
 * true mix of clips, never part-way back to his resting pose.
 */
export function createMandoAnimator(root: Object3D, clips: readonly AnimationClip[], visuals: Visuals): MandoAnimator {
  const { blendSeconds, stepBlendSeconds, paced, stepping, slowestPace } = visuals.characters.mando.clips;
  const { speed: topSpeed, clipSpeed } = visuals.characters.walking;
  const isOneOf = (names: readonly ClipName[], name: string | null): boolean => names.some((each) => each === name);
  /** How fast the walking clips play: 1 is as they were made. */
  let walkRate = topSpeed / clipSpeed;
  const mixer = new AnimationMixer(root);
  const byName = new Map(clips.map((clip) => [clip.name, clip]));
  /** Each clip in play, with its weight before sharing out. */
  const active = new Map<string, { action: AnimationAction; weight: number }>();
  let playing: ClipName | null = null;
  let current: string | null = null;

  function share(): void {
    let total = 0;
    for (const entry of active.values()) total += entry.weight;
    for (const entry of active.values()) entry.action.setEffectiveWeight(total > 0 ? entry.weight / total : 0);
  }

  return {
    play(name) {
      if (name === playing) return;
      playing = name;
      const clip = byName.get(name) ?? byName.get("idle");
      if (!clip || clip.name === current) return;
      current = clip.name;
      if (!active.has(clip.name)) {
        const action = mixer.clipAction(clip);
        action.reset().play();
        action.setEffectiveTimeScale(isOneOf(paced, clip.name) ? walkRate : 1);
        // Nothing playing yet (his first clip): straight in, no blend from nothing.
        active.set(clip.name, { action, weight: active.size === 0 ? 1 : 0 });
      }
      share();
    },
    startOver() {
      for (const { action } of active.values()) action.stop();
      active.clear();
      playing = null;
      current = null;
    },
    pace(speed) {
      walkRate = Math.max(slowestPace, speed / clipSpeed);
      for (const [name, { action }] of active) if (isOneOf(paced, name)) action.setEffectiveTimeScale(walkRate);
    },
    update(seconds) {
      const blend = isOneOf(stepping, current) ? stepBlendSeconds : blendSeconds;
      const step = blend > 0 ? seconds / blend : 1;
      for (const [name, entry] of active) {
        entry.weight = name === current ? Math.min(1, entry.weight + step) : Math.max(0, entry.weight - step);
        // Faded out: stop it, so it no longer costs anything. Never the
        // clip he's blending into: it starts at 0, and a frame with no time
        // in it must not throw it away.
        if (entry.weight === 0 && name !== current) {
          entry.action.stop();
          active.delete(name);
        }
      }
      share();
      mixer.update(seconds);
    },
    get playing() {
      return playing;
    },
    get seconds() {
      return (current === null ? undefined : active.get(current))?.action.time ?? 0;
    },
    get blending() {
      return active.size > 1;
    },
    weights() {
      const out = new Map<string, number>();
      for (const [name, entry] of active) out.set(name, entry.action.getEffectiveWeight());
      return out;
    },
  };
}
