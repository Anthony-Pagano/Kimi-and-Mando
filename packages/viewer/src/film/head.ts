// Where his face is and which way he faces, for the camera to find.

import type { ShotPose } from "@kimi-mando/shared";
import { MathUtils, Vector3 } from "three";
import type { CharacterModel } from "../characters/models";
import type { Visuals } from "../config/visuals";

export interface Head {
  /** The middle of his head. */
  readonly position: Vector3;
  /** The way he faces, in degrees: 0 = +z, 90 = +x. Lying, it's the way from his head to his feet. */
  readonly facing: number;
}

/** Reads it off the model, so what he's on must be up to date (updateMatrixWorld). */
export function headOf(mando: CharacterModel, pose: ShotPose, visuals: Visuals): Head {
  const position = mando.pieces.head!.localToWorld(new Vector3(0, visuals.characters.mando.headMiddle, 0));
  const facing = visuals.characters.spots[visuals.film.poses[pose].spot].facing;
  return { position, facing: MathUtils.euclideanModulo(facing, 360) };
}
