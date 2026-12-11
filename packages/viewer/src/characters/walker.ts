// Moves a character along a route of straight legs at a steady speed,
// turning smoothly to face the way it goes, then to its final facing.

import type { FloorPoint } from "../config/visuals";

/** The facing (degrees, 0 = +z, 90 = +x) of a step `dx` along x and `dz` along z. */
export const facingAlong = (dx: number, dz: number): number => (Math.atan2(dx, dz) * 180) / Math.PI;

/** The facing (degrees, 0 = +z, 90 = +x) of a step from a to b. */
export const facingOf = (a: FloorPoint, b: FloorPoint): number => facingAlong(b[0] - a[0], b[1] - a[1]);

/** The smallest turn from one facing to another, between −180 and 180 degrees. */
const turnBetween = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

/** Turns from `facing` towards `wanted` by at most `most` degrees, the short way round. */
export function turnTowards(facing: number, wanted: number, most: number): number {
  const turn = turnBetween(facing, wanted);
  return turnBetween(0, facing + Math.max(-most, Math.min(most, turn)));
}

export class Walker {
  position: FloorPoint;
  /** Degrees around the upright axis: 0 faces +z, 90 faces +x. */
  facing: number;
  private route: FloorPoint[] = [];
  private finalFacing: number;

  constructor(
    start: FloorPoint,
    facing: number,
    /** Metres per second. */
    private readonly speed: number,
    /** Degrees per second. */
    private readonly turnSpeed: number,
  ) {
    this.position = start;
    this.facing = facing;
    this.finalFacing = facing;
  }

  /** True once it's at the end of its route (it may still be turning). */
  get arrived(): boolean {
    return this.route.length === 0;
  }

  /** True once it has arrived and finished turning to its final facing. */
  get done(): boolean {
    // A millionth of a degree: "the same" allowing for rounding, not a setting.
    return this.arrived && Math.abs(turnBetween(this.facing, this.finalFacing)) < 1e-6;
  }

  /** Walk this route (starting from where it is), then turn to `finalFacing`. */
  setRoute(route: readonly FloorPoint[], finalFacing: number): void {
    this.route = route.slice(1);
    this.finalFacing = finalFacing;
  }

  /** Put it straight down at a point, facing a way, with nowhere to go. */
  placeAt(point: FloorPoint, facing: number): void {
    this.position = point;
    this.facing = facing;
    this.finalFacing = facing;
    this.route = [];
  }

  /** Moves on by `seconds` of time. */
  update(seconds: number): void {
    let distance = this.speed * seconds;
    let wanted = this.finalFacing;
    while (this.route.length > 0 && distance > 0) {
      const next = this.route[0]!;
      const left = Math.hypot(next[0] - this.position[0], next[1] - this.position[1]);
      if (left > 0) wanted = facingOf(this.position, next);
      if (left <= distance) {
        this.position = next;
        distance -= left;
        this.route.shift();
      } else {
        const share = distance / left;
        this.position = [
          this.position[0] + (next[0] - this.position[0]) * share,
          this.position[1] + (next[1] - this.position[1]) * share,
        ];
        distance = 0;
      }
    }
    if (this.route.length === 0) wanted = this.finalFacing;

    this.facing = turnTowards(this.facing, wanted, this.turnSpeed * seconds);
  }
}
