// Moves a character along a route the way someone walks: turning to face the
// way before setting off, speeding up and slowing down, rounding the corners,
// and turning to the final facing at the end.

import type { FloorPoint, Visuals } from "../config/visuals";

/** The facing (degrees, 0 = +z, 90 = +x) of a step `dx` along x and `dz` along z. */
export const facingAlong = (dx: number, dz: number): number => (Math.atan2(dx, dz) * 180) / Math.PI;

/** The facing (degrees, 0 = +z, 90 = +x) of a step from a to b. */
export const facingOf = (a: FloorPoint, b: FloorPoint): number => facingAlong(b[0] - a[0], b[1] - a[1]);

/** The smallest turn from one facing to another, between −180 and 180 degrees. */
export const turnBetween = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

/** Turns from `facing` towards `wanted` by at most `most` degrees, the short way round. */
export function turnTowards(facing: number, wanted: number, most: number): number {
  const turn = turnBetween(facing, wanted);
  return turnBetween(0, facing + Math.max(-most, Math.min(most, turn)));
}

/** How the walking config (`characters.walking` in visuals.ts) says he moves. */
type Walking = Pick<Visuals["characters"]["walking"], "speed" | "acceleration" | "turnSpeed" | "turnFirst" | "cornerCut" | "cornerMerge">;

/** The path is cut into pieces no longer than this, in metres: short enough for smooth curves. */
const PIECE = 0.02;
/** Whether a way is free is checked at points this far apart, in metres, so it can't cut across the tip of something between two. */
const CHECK_EVERY = 0.002;
/** A corner's curve is never shorter than this to each side, in metres: smaller than that, it's a sharp corner. */
const SMALLEST_CUT = 0.05;
/** He's moved on in steps no longer than this, in seconds, so a slow computer gives the same walk as a fast one. */
const LONGEST_STEP = 1 / 60;
/** He faces the way this much of his path goes, in metres, half of it behind him and half ahead: so he leans into a corner, not round it all at once. */
const STRETCH = 0.08;

const distanceBetween = (a: FloorPoint, b: FloorPoint): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** The point `share` (0 to 1) of the way from a to b. */
const between = (a: FloorPoint, b: FloorPoint, share: number): FloorPoint => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];

/** One point of the path he follows. */
interface PathPoint {
  readonly at: FloorPoint;
  /** How far along the path it is, in metres. */
  readonly along: number;
  /** The fastest he may go here, so he can turn and stop in time for what's ahead. */
  limit: number;
}

/** Whether he can walk straight from a to b, with every point on the way free. */
function clearBetween(a: FloorPoint, b: FloorPoint, isFree: (point: FloorPoint) => boolean): boolean {
  const pieces = Math.max(1, Math.ceil(distanceBetween(a, b) / CHECK_EVERY));
  return Array.from({ length: pieces + 1 }, (_, piece) => between(a, b, piece / pieces)).every(isFree);
}

/** Takes out corners that are nearly on top of the one before or after, where he can walk straight past. Both ends stay exactly as they are. */
function withoutTwitches(route: readonly FloorPoint[], merge: number, isFree: (point: FloorPoint) => boolean): FloorPoint[] {
  const kept: FloorPoint[] = [route[0]!];
  for (let index = 1; index < route.length - 1; index++) {
    const [before, point, after] = [kept.at(-1)!, route[index]!, route[index + 1]!];
    const near = Math.min(distanceBetween(before, point), distanceBetween(point, after)) < merge;
    if (!near || !clearBetween(before, after, isFree)) kept.push(point);
  }
  const end = route.at(-1)!;
  if (distanceBetween(kept.at(-1)!, end) > 0) kept.push(end);
  return kept;
}

/**
 * The route with its corners rounded: each one a curve that starts up to
 * `cut` before it, and at most half way along the leg to each side. Where the
 * curve would take him somewhere that isn't free, it's halved until it
 * doesn't, down to a sharp corner.
 */
function rounded(corners: readonly FloorPoint[], cut: number, isFree: (point: FloorPoint) => boolean): FloorPoint[] {
  const line: FloorPoint[] = [corners[0]!];
  for (let index = 1; index < corners.length - 1; index++) {
    const [before, corner, after] = [corners[index - 1]!, corners[index]!, corners[index + 1]!];
    const [legIn, legOut] = [distanceBetween(before, corner), distanceBetween(corner, after)];
    let curve: FloorPoint[] = [corner];
    for (let size = Math.min(cut, legIn / 2, legOut / 2); size >= SMALLEST_CUT; size /= 2) {
      const start = between(corner, before, size / legIn);
      const finish = between(corner, after, size / legOut);
      // Slides from the leg in to the leg out: a smooth curve that leaves and joins both straight on.
      const pieces = Math.ceil((2 * size) / PIECE);
      const tried = Array.from({ length: pieces + 1 }, (_, piece) =>
        between(between(start, corner, piece / pieces), between(corner, finish, piece / pieces), piece / pieces),
      );
      if (!tried.every((point, piece) => piece === 0 || clearBetween(tried[piece - 1]!, point, isFree))) continue;
      curve = tried;
      break;
    }
    line.push(...curve);
  }
  line.push(corners.at(-1)!);
  return line;
}

export class Walker {
  position: FloorPoint;
  /** Degrees around the upright axis: 0 faces +z, 90 faces +x. */
  facing: number;
  private path: PathPoint[] = [];
  /** How far along the path he is, in metres. */
  private along = 0;
  /** The path's last point at or before where he is. */
  private passed = 0;
  private finalFacing: number;
  private metresPerSecond = 0;
  /** The fastest he goes on this route. */
  private topSpeed: number;

  constructor(
    start: FloorPoint,
    facing: number,
    private readonly walking: Walking,
  ) {
    this.position = start;
    this.facing = facing;
    this.finalFacing = facing;
    this.topSpeed = walking.speed;
  }

  /** True once it's at the end of its route (it may still be turning). */
  get arrived(): boolean {
    return this.path.length === 0;
  }

  /** True once it has arrived and finished turning to its final facing. */
  get done(): boolean {
    // A millionth of a degree: "the same" allowing for rounding, not a setting.
    return this.arrived && Math.abs(turnBetween(this.facing, this.finalFacing)) < 1e-6;
  }

  /** How fast he's walking right now, in metres per second (0 while he turns on the spot). */
  get speed(): number {
    return this.metresPerSecond;
  }

  /** The way he still has to go on this route, as points close together, from where he is to its end. Empty once he's there. */
  get ahead(): readonly FloorPoint[] {
    return this.arrived ? [] : [this.position, ...this.path.slice(this.passed + 1).map(({ at }) => at)];
  }

  /**
   * Where he'd be if he began to stop now: a little further along his path.
   * A new route that goes by here carries on from his walk, instead of
   * stopping him dead.
   */
  get stoppingPoint(): FloorPoint {
    if (this.metresPerSecond === 0) return this.position;
    const along = this.along + this.metresPerSecond ** 2 / (2 * this.walking.acceleration);
    const next = this.path.findIndex((point) => point.along >= along);
    if (next <= 0) return this.path.at(-1)!.at;
    const [from, to] = [this.path[next - 1]!, this.path[next]!];
    return between(from.at, to.at, (along - from.along) / (to.along - from.along));
  }

  /**
   * Walk this route (starting from where it is), then turn to `finalFacing`.
   * Corners are rounded where `isFree` says there's room. `topSpeed` is the
   * fastest he goes on it (left out: his usual speed).
   */
  setRoute(route: readonly FloorPoint[], finalFacing: number, isFree: (point: FloorPoint) => boolean, topSpeed = this.walking.speed): void {
    const { cornerCut, cornerMerge } = this.walking;
    this.finalFacing = finalFacing;
    this.topSpeed = topSpeed;
    this.along = 0;
    this.passed = 0;
    const line = rounded(withoutTwitches([this.position, ...route.slice(1)], cornerMerge, isFree), cornerCut, isFree);
    this.path = this.paced(line);
    if (this.path.length === 0) this.metresPerSecond = 0;
  }

  /** Put it straight down at a point, facing a way, with nowhere to go. */
  placeAt(point: FloorPoint, facing: number): void {
    this.position = point;
    this.facing = facing;
    this.finalFacing = facing;
    this.path = [];
    this.metresPerSecond = 0;
  }

  /** Moves on by `seconds` of time. */
  update(seconds: number): void {
    const steps = Math.ceil(seconds / LONGEST_STEP - 1e-9);
    for (let step = 0; step < steps; step++) this.step(seconds / steps);
  }

  /** The line as points close together, each with the fastest he may go there. */
  private paced(corners: readonly FloorPoint[]): PathPoint[] {
    const { turnSpeed, acceleration, turnFirst } = this.walking;
    // Where one corner's curve ends as the next one starts, the same point comes twice (give or take rounding): once is enough.
    const line = corners.filter((point, index) => index === 0 || distanceBetween(corners[index - 1]!, point) > 1e-6);
    if (line.length < 2) return [];
    const path: PathPoint[] = [{ at: line[0]!, along: 0, limit: Infinity }];
    for (let index = 1; index < line.length; index++) {
      const [from, to] = [line[index - 1]!, line[index]!];
      const length = distanceBetween(from, to);
      const start = path.at(-1)!.along;
      const pieces = Math.max(1, Math.ceil(length / PIECE));
      for (let piece = 1; piece <= pieces; piece++) {
        const share = piece / pieces;
        path.push({ at: piece === pieces ? to : between(from, to, share), along: start + length * share, limit: Infinity });
      }
    }
    /** How sharply the path turns at each point, in degrees. */
    const turns = path.map(({ at }, index) =>
      index === 0 || index === path.length - 1
        ? 0
        : Math.abs(turnBetween(facingOf(path[index - 1]!.at, at), facingOf(at, path[index + 1]!.at))),
    );
    // At a corner too sharp to take walking, he stops to turn. Round the rest, only as fast as he can turn.
    path.forEach((here, index) => {
      if (turns[index]! > turnFirst) here.limit = 0;
      const turning = path.reduce((sum, { along }, other) => (Math.abs(along - here.along) <= STRETCH / 2 ? sum + turns[other]! : sum), 0);
      if (turning > 0) here.limit = Math.min(here.limit, (turnSpeed * STRETCH) / turning);
    });
    // At rest at the end; and before each slow place, slow enough to get down to it in time.
    path.at(-1)!.limit = 0;
    for (let index = path.length - 2; index >= 0; index--) {
      const [here, next] = [path[index]!, path[index + 1]!];
      here.limit = Math.min(here.limit, Math.sqrt(next.limit ** 2 + 2 * acceleration * (next.along - here.along)));
    }
    return path;
  }

  private step(seconds: number): void {
    const { turnSpeed, acceleration, turnFirst } = this.walking;
    if (this.path.length > 0) {
      const [from, to] = [this.path[this.passed]!, this.path[this.passed + 1]!];
      // How far he's turned from the way the path goes right here.
      const off = Math.abs(turnBetween(this.facing, facingOf(from.at, to.at)));
      // Done hurrying, he slows down to his usual speed, not all at once.
      const topSpeed = Math.max(this.topSpeed, this.metresPerSecond - acceleration * seconds);
      // The fastest he may go here: easing down to the next point's limit at the same steady rate.
      const allowed = Math.min(
        topSpeed * Math.cos((off * Math.PI) / 180),
        Math.sqrt(to.limit ** 2 + 2 * acceleration * Math.max(0, to.along - this.along)),
      );
      this.metresPerSecond = off > turnFirst ? 0 : Math.max(0, Math.min(this.metresPerSecond + acceleration * seconds, allowed));
      let distance = this.metresPerSecond * seconds;
      // On along the path, but never past a point he has to stop at.
      while (distance > 0 && this.passed < this.path.length - 1) {
        const next = this.path[this.passed + 1]!;
        const left = next.along - this.along;
        if (distance < left) {
          this.along += distance;
          break;
        }
        this.along = next.along;
        distance = next.limit === 0 ? 0 : distance - left;
        this.passed++;
      }
      if (this.passed >= this.path.length - 1) {
        this.position = this.path.at(-1)!.at;
        this.path = [];
        this.metresPerSecond = 0;
      } else {
        this.position = this.pointNear(this.along);
      }
    }
    this.facing = turnTowards(this.facing, this.wantedFacing(), turnSpeed * seconds);
  }

  /** The point a distance along the path, for one near where he is. It never goes past a place where he stops, before him or ahead. */
  private pointNear(along: number): FloorPoint {
    let index = this.passed;
    while (index > 0 && this.path[index]!.along > along && this.path[index]!.limit > 0) index--;
    while (index < this.path.length - 2 && this.path[index + 1]!.along < along && this.path[index + 1]!.limit > 0) index++;
    const [from, to] = [this.path[index]!, this.path[index + 1]!];
    return between(from.at, to.at, Math.max(0, Math.min(1, (along - from.along) / (to.along - from.along))));
  }

  /** The way he wants to face: along the stretch of path he's on; at the end, his final facing. */
  private wantedFacing(): number {
    if (this.path.length === 0) return this.finalFacing;
    return facingOf(this.pointNear(this.along - STRETCH / 2), this.pointNear(this.along + STRETCH / 2));
  }
}
