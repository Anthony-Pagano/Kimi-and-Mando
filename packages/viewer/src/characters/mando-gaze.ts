// Turns Mando's head to Kimi while they talk, on top of whatever clip he
// plays. The clips turn his head too, so the turn is taken off again before
// they move on, and put back on after: left on, it would pile up, because
// three.js only writes a piece's angle when its clip's value has changed.

import { Quaternion, Vector3 } from "three";
import { degrees, type GazeMove, type Visuals } from "../config/visuals";
import { moveAt } from "./kimi-gestures";
import { ease } from "./kimi-motion";
import type { CharacterModel } from "./models";

export interface MandoGaze {
  /** Puts his head back as his clip had it: call it before the clips move on. */
  takeOff(): void;
  /** Turns his head on from where the clips have it now, towards a point in the room, or with null back to his clip. */
  putOn(seconds: number, at: Vector3 | null): void;
  /** A small movement of his head of its own (a nod, a look away), from now. */
  answer(moves: readonly GazeMove[]): void;
  /** Forgets where he was looking: his head is as his clip has it. */
  startOver(): void;
}

const UP = new Vector3(0, 1, 0);
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
/** An angle (radians) as the short way round: from −π to π. */
const shortWay = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createMandoGaze(mando: CharacterModel, visuals: Visuals): MandoGaze {
  const { turnMax, audience, within, tiltMax, rate } = visuals.characters.mando.gaze;
  const { headMiddle } = visuals.characters.mando;
  const head = mando.pieces.head!;
  /** His head's angle as the clips left it, while a turn is on top. */
  const clips = new Quaternion();
  let on = false;
  /** How far his head is turned (to his left) and tilted (up) on top of the clip, in radians. */
  let turn = 0;
  let tilt = 0;
  let answering: readonly GazeMove[] = [];
  let answeringFor = 0;
  /** How far his answer turns and tilts his head, in radians, and what's still there of the one before, easing away. */
  let [moreTurn, moreTilt] = [0, 0];
  let [leftTurn, leftTilt] = [0, 0];

  // Scratch values reused every frame, so looking creates no garbage.
  const face = new Vector3();
  const middle = new Vector3();
  const side = new Vector3();
  const frame = new Quaternion();
  const turned = new Quaternion();
  const tilted = new Quaternion();

  /** How far a point is to the side of and above where the clip has him look, within what a neck allows and what the audience can still see of his face. */
  function wanted(at: Vector3): { readonly turn: number; readonly tilt: number } {
    head.localToWorld(middle.set(0, headMiddle, 0));
    const [dx, dy, dz] = [at.x - middle.x, at.y - middle.y, at.z - middle.z];
    const body = mando.root.rotation.y;
    const byNeck = (way: number): number => body + clamp(shortWay(way - body), -degrees(turnMax), degrees(turnMax));
    // Round from the way his body faces, then no further from the audience than `within`. Walking away from them he can't be that near them: as near as his neck allows.
    const way = byNeck(degrees(audience) + clamp(shortWay(byNeck(Math.atan2(dx, dz)) - degrees(audience)), -degrees(within), degrees(within)));
    const up = Math.atan2(dy, Math.hypot(dx, dz)) - Math.asin(clamp(face.y, -1, 1));
    return { turn: shortWay(way - Math.atan2(face.x, face.z)), tilt: clamp(up, -degrees(tiltMax), degrees(tiltMax)) };
  }

  function takeOff(): void {
    if (on) head.quaternion.copy(clips);
    on = false;
  }

  return {
    takeOff,
    putOn(seconds, at) {
      answeringFor += seconds;
      mando.root.updateMatrixWorld(true);
      face.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(frame));
      const want = at ? wanted(at) : { turn: 0, tilt: 0 };
      turn = ease(turn, want.turn, rate, seconds);
      tilt = ease(tilt, want.tilt, rate, seconds);
      leftTurn = ease(leftTurn, 0, rate, seconds);
      leftTilt = ease(leftTilt, 0, rate, seconds);
      [moreTurn, moreTilt] = [leftTurn, leftTilt];
      for (const move of answering) {
        if (move.part === "turn") moreTurn += degrees(moveAt(move, answeringFor));
        else moreTilt -= degrees(moveAt(move, answeringFor));
      }
      if (Math.abs(turn) + Math.abs(tilt) + Math.abs(moreTurn) + Math.abs(moreTilt) < 1e-4) return;
      clips.copy(head.quaternion);
      on = true;
      // Round the room's upright first, then up or down about the line across his face.
      turned.setFromAxisAngle(UP, turn + moreTurn);
      side.crossVectors(face.setY(0).normalize().applyQuaternion(turned), UP);
      tilted.setFromAxisAngle(side, tilt + moreTilt);
      // Both are turns in the room: put into the frame his head hangs in.
      head.parent!.getWorldQuaternion(frame);
      head.quaternion.premultiply(frame).premultiply(turned).premultiply(tilted).premultiply(frame.invert());
    },
    answer(moves) {
      // Cut short, the answer before goes on from here, or his head would jump.
      [leftTurn, leftTilt] = [moreTurn, moreTilt];
      answering = moves;
      answeringFor = 0;
    },
    startOver() {
      takeOff();
      turn = tilt = moreTurn = moreTilt = leftTurn = leftTilt = 0;
      answering = [];
    },
  };
}
