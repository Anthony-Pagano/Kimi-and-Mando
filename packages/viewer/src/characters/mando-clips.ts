// Which of Mando's clips plays for what he's doing, and the stand-in clips
// the placeholder uses until real ones exist. Both kinds are ordinary
// three.js animation clips, so the same player blends either.

import type { MandoActionName } from "@kimi-mando/shared";
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack } from "three";
import { CLIP_NAMES, degrees, type ClipName, type Pose, type Visuals } from "../config/visuals";

/**
 * The clip for Mando right now. Walking always plays `walk`. Otherwise his
 * action's clip, unless that clip is made for another pose than the spot
 * he's at (talking to Kimi from the couch): then his pose's basic clip.
 */
export function clipFor(action: MandoActionName | null, pose: Pose, walking: boolean, visuals: Visuals): ClipName {
  const clips = visuals.characters.mando.clips;
  if (walking) return "walk";
  const wanted = (action && clips.forAction[action]) ?? clips.basic[pose];
  return clips.poses[wanted] === pose ? wanted : clips.basic[pose];
}

/**
 * How high his body is raised for a pose, with `seat` the height of what he
 * sits, lies or stands on. Clips only turn his joints, so one sitting clip
 * fits every seat: this puts the seat of his shorts on the seat, or his
 * back on the bed.
 */
export function liftFor(pose: Pose, seat: number, visuals: Visuals): number {
  const { sitBottom, lieLift } = visuals.characters.mando;
  if (pose === "sit") return seat - sitBottom;
  if (pose === "lie") return seat + lieLift;
  return seat;
}

/**
 * The placeholder's clips, built from the keyframes in the config: each
 * piece's list of [seconds, x, y, z] turns (degrees) becomes a track of
 * rotations that three.js plays and blends.
 */
export function buildStandInClips(visuals: Visuals): AnimationClip[] {
  const standIns = visuals.characters.mando.clips.standIns;
  const euler = new Euler();
  const turn = new Quaternion();
  return CLIP_NAMES.map((name) => {
    const { seconds, keys } = standIns[name];
    const tracks = Object.entries(keys).map(([piece, frames]) => {
      const times = frames.map(([at]) => at);
      const values = frames.flatMap(([, x, y, z]) => {
        turn.setFromEuler(euler.set(degrees(x), degrees(y), degrees(z)));
        return [turn.x, turn.y, turn.z, turn.w];
      });
      return new QuaternionKeyframeTrack(`${piece}.quaternion`, times, values);
    });
    return new AnimationClip(name, seconds, tracks);
  });
}
