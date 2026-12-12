// Where the camera is at a moment in a shot: the pose says which side of him
// it's on, the angle how far and how high, and the move what it does.

import type { FilmJob, ShotMove } from "@kimi-mando/shared";
import { Vector3 } from "three";
import { degrees, type Visuals } from "../config/visuals";
import type { Head } from "./head";

/** How far off the camera is, as a share of the angle's distance, `share` (0 to 1) of the way through the shot. */
function nearness(move: ShotMove, share: number, { zoomTo, punchTo, punchAt }: Visuals["film"]["moves"]): number {
  if (move === "slowZoom") return 1 + (zoomTo - 1) * share;
  if (move === "pullBack") return zoomTo + (1 - zoomTo) * share;
  if (move === "punchIn") return share < punchAt ? 1 : punchTo;
  return 1;
}

export function filmCamera(job: FilmJob, head: Head, share: number, visuals: Visuals): { readonly position: Vector3; readonly look: Vector3 } {
  const { poses, angles, steepest, moves } = visuals.film;
  const { from, lying } = poses[job.shot.pose];
  const angle = angles[job.shot.angle];
  const facing = degrees(head.facing);
  const ahead = new Vector3(Math.sin(facing), 0, Math.cos(facing));
  const look = head.position.clone().addScaledVector(lying ? ahead : new Vector3(0, -1, 0), angle.down);

  const turn = degrees(head.facing + from.turn);
  const lift = degrees(Math.min(steepest, from.lift + angle.lift));
  const way = new Vector3(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift));
  const position = look.clone().addScaledVector(way, angle.distance * nearness(job.shot.move, share, moves));

  if (job.shot.move === "shake") {
    // Two waves that never line up, so it looks held by hand and not mechanical.
    const { metres, hertz, upDown } = moves.shake;
    const t = 2 * Math.PI * hertz * share * (job.frames / job.fps);
    const wobble = new Vector3(Math.sin(t) * Math.cos(turn), Math.sin(t * upDown), -Math.sin(t) * Math.sin(turn)).multiplyScalar(metres);
    look.add(wobble);
    position.add(wobble);
  }
  return { position, look };
}
