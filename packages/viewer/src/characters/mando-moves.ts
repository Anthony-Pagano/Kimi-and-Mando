// Gets Mando from wherever he is to one of his spots, and into its pose: he
// walks to it and, where it's a seat, turns his back and hops on; then he
// lies back, or turns round on it, if that's how he'll be there. Getting up
// is the same the other way round.
// Told to go somewhere else half way through a hop, he finishes it first.
// Where he goes is decided elsewhere (look-now.ts); this only moves him.

import type { FloorPoint, Pose, Spot, SpotName, Visuals } from "../config/visuals";
import type { Target } from "./look-now";
import { liftFor } from "./mando-clips";
import type { NavGrid } from "./nav-grid";
import { facingOf, turnBetween, Walker } from "./walker";

/**
 * What he's doing to get there:
 * - "there": nothing, he's at his spot and in its pose (or out of the apartment);
 * - "walking", or "turning" on the spot before or after it;
 * - "waiting" at his stop on the way;
 * - "gettingOn" a seat (or lying back or turning round on it), or "gettingOff" it.
 */
export type Doing = "there" | "walking" | "turning" | "waiting" | "gettingOn" | "gettingOff";

export interface MandoMoves {
  /** Where he's going, or is; null before he's been put anywhere. */
  readonly target: Target | null;
  readonly doing: Doing;
  /** In the apartment, or on his way in or out. */
  readonly visible: boolean;
  /** Where his feet are (his hips, sitting), and how high he's raised: onto a seat, say. */
  readonly position: FloorPoint;
  readonly height: number;
  readonly facing: number;
  /** The pose he's in, or getting into. */
  readonly pose: Pose;
  /** He's on the last move before he's there: hopping straight into his place, or lying back or turning into it. */
  readonly settlingIn: boolean;
  /** Metres per second he walks, right now. */
  readonly speed: number;
  /** He has a stop to make before his target. */
  readonly stopAhead: boolean;
  /** About how many seconds he still needs to get to his target, at the speed he goes. */
  readonly secondsLeft: number;
  /** The way he still has to walk, as points close together, to his stop or else his target. Empty when he isn't walking. */
  readonly wayAhead: readonly FloorPoint[];
  /** He has made his stop, and is on his way from it with what he got there. */
  readonly madeStop: boolean;
  /** Puts him straight at a target, in its pose. */
  placeAt(target: Target): void;
  /** Sends him to a target, by way of a stop at `via` (null: straight there). With `ifTime`, only if he can still be there in `seconds` that way. */
  goTo(target: Target, via: SpotName | null, seconds?: number, ifTime?: boolean): void;
  /** Moves him on by `seconds`. */
  update(seconds: number): void;
}

/** A move of his whole body off the floor: a hop, or shifting about on a seat. */
interface Move {
  readonly doing: "gettingOn" | "gettingOff";
  readonly from: FloorPoint;
  readonly to: FloorPoint;
  readonly facing: readonly [from: number, to: number];
  readonly height: readonly [from: number, to: number];
  readonly seconds: number;
  /** The share of it he crouches for first, before he leaves the floor, and how far down. */
  readonly crouch: { readonly share: number; readonly depth: number };
  /** How far it rises over a straight line from start to end. */
  readonly arc: number;
  /** The share of it after which he puts his legs down to stand; left out: he doesn't. */
  readonly standsAfter?: number;
  /** The seat he's on at the end of it; null for the floor. */
  readonly endsOn: Seated | null;
  elapsed: number;
}

/** A spot he hops onto, from in front of it. */
type SeatSpot = Spot & { readonly from: FloorPoint };

/** The seat he's on, and whether he's in his place there: lying down, say, and not still sitting on its edge. */
interface Seated {
  readonly name: SpotName;
  readonly inPlace: boolean;
}

const NO_CROUCH = { share: 0, depth: 0 };
/** 0 to 1, starting and ending gently. */
const eased = (share: number): number => share * share * (3 - 2 * share);
/** The value `share` (0 to 1) of the way from the first to the second. */
const mix = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share;
/** The point this far from `from` on the way to `to` (or `to` itself, if that's nearer). */
function pointTowards(from: FloorPoint, to: FloorPoint, distance: number): FloorPoint {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const share = length > distance ? distance / length : 1;
  return [mix([from[0], to[0]], share), mix([from[1], to[1]], share)];
}

/** How long the way through these points is, in metres. */
const lengthOf = (points: readonly FloorPoint[]): number =>
  points.reduce((sum, point, index) => (index === 0 ? 0 : sum + Math.hypot(point[0] - points[index - 1]![0], point[1] - points[index - 1]![1])), 0);
/** The floor he gets to a spot over. */
const wayInTo = (spot: Spot): FloorPoint => spot.from ?? spot.at;

/** `doorstep` is the front door's place on the floor plan: he faces it as he comes home. */
export function createMandoMoves(grid: NavGrid, doorstep: FloorPoint, visuals: Visuals): MandoMoves {
  const { spots, walking, hop } = visuals.characters;
  const { blendSeconds } = visuals.characters.mando.clips;
  const { outside } = walking;
  const walker = new Walker(outside, 0, walking);
  let target: Target | null = null;
  /** His stop on the way, and the seconds he still waits there once he has come to it. Null with none ahead. */
  let stop: { readonly name: SpotName; left: number } | null = null;
  let madeStop = false;
  /** The seconds he still has to get there at an easy walk; with less, he hurries. */
  let timeLeft = Infinity;
  /** The seconds the trip still needs, once somebody has asked: worked out once, and counted down from there. */
  let needs: number | null = null;
  let there = false;
  let visible = false;
  let pose: Pose = "stand";
  /** The seat he's on (with a move under way: the one he started on). Null on the floor. */
  let on: Seated | null = null;
  let move: Move | null = null;
  // How high he's raised: standing, it goes from one to the other over the
  // same time as his clips blend, so stepping onto the shower's tray never jumps.
  let height = 0;
  let raising: { readonly height: readonly [number, number]; seconds: number } | null = null;

  /** Whether he hops onto it: what he sits or lies on, and not what he steps up to. */
  const isSeat = (spot: Spot): spot is SeatSpot => spot.pose !== "stand" && spot.from !== undefined;
  const seatOf = (name: SpotName): SeatSpot => {
    const spot = spots[name];
    if (!isSeat(spot)) throw new Error(`${name} is no seat`);
    return spot;
  };
  /** Where he sits on it: for one he lies on, a little nearer its edge. */
  const sitsAt = (spot: SeatSpot): FloorPoint => (spot.pose === "lie" ? pointTowards(spot.at, spot.from, hop.sitOut) : spot.at);
  /** Where his feet are before he hops on. */
  const hopsFrom = (spot: SeatSpot): FloorPoint => pointTowards(sitsAt(spot), spot.from, hop.distance);
  /** Whether he can't hop straight into his place: he lies there, or sits facing too far from the way he comes (on a stool at a table). */
  const shifts = (spot: SeatSpot): boolean => spot.pose === "lie" || Math.abs(turnBetween(facingOf(spot.at, spot.from), spot.facing)) > hop.mostTurned;
  /** Which way he faces, hopping on and off: his back to the seat. */
  const hopFacing = (spot: SeatSpot): number => (shifts(spot) ? facingOf(spot.at, spot.from) : spot.facing);
  const heightIn = (inPose: Pose, spot: Spot): number => liftFor(inPose, spot.seat ?? 0, visuals);

  /** How fast he walks this many metres: easily, or as fast as it takes to be there in time. */
  function paceFor(metres: number): number {
    const seconds = timeLeft - (stop?.left ?? 0);
    return seconds > 0 ? Math.min(walking.hurrySpeed, Math.max(walking.speed, metres / seconds)) : walking.hurrySpeed;
  }

  /** How fast he walks these points and the rest of his trip after them. */
  function speedFor(points: readonly FloorPoint[]): number {
    let metres = lengthOf(points);
    if (stop && target !== null) {
      const onward = target === "away" ? outside : wayInTo(spots[target]);
      metres += lengthOf(grid.route(wayInTo(spots[stop.name]), onward));
    }
    return paceFor(metres);
  }

  /** Whether he can stop at a spot on his way and still be at his target in time, hurrying. */
  function timeFor(name: SpotName, next: Target): boolean {
    const way = wayInTo(spots[name]);
    const metres = lengthOf(grid.route(walker.position, way)) + lengthOf(grid.route(way, next === "away" ? outside : wayInTo(spots[next])));
    return (on ? hop.seconds : 0) + metres / walking.hurrySpeed + visuals.characters.fridge.lingerSeconds <= timeLeft;
  }

  /** The way he still has to walk to his target, by way of his stop if it's still to come. */
  function wayLeft(): FloorPoint[] {
    if (target === null) return [];
    const end = target === "away" ? outside : wayInTo(spots[target]);
    const { position } = walker;
    if (!stop) return grid.route(position, end);
    const way = wayInTo(spots[stop.name]);
    return [...grid.route(position, way), ...grid.route(way, end)];
  }

  function raiseTo(wanted: number): void {
    raising = { height: [height, wanted], seconds: 0 };
  }

  /** Gets onto the seat of his target: the hop on, sitting. */
  function hopOn(name: SpotName): void {
    const spot = seatOf(name);
    pose = "sit";
    raising = null;
    move = {
      doing: "gettingOn",
      from: walker.position,
      to: sitsAt(spot),
      facing: [walker.facing, hopFacing(spot)],
      height: [height, heightIn("sit", spot)],
      seconds: hop.seconds,
      crouch: { share: hop.crouchShare, depth: hop.crouch },
      arc: hop.arc,
      endsOn: { name, inPlace: !shifts(spot) },
      elapsed: 0,
    };
  }

  function hopOff(name: SpotName): void {
    const spot = seatOf(name);
    move = {
      doing: "gettingOff",
      from: walker.position,
      to: hopsFrom(spot),
      facing: [walker.facing, walker.facing],
      height: [height, 0],
      seconds: hop.seconds,
      crouch: NO_CROUCH,
      arc: hop.arc,
      standsAfter: hop.standsAfter,
      endsOn: null,
      elapsed: 0,
    };
  }

  /** On the seat, from how he hopped on to how he'll be there (lying back, turning round to the table), or the other way. */
  function shift(name: SpotName, intoPlace: boolean): void {
    const spot = seatOf(name);
    pose = intoPlace ? spot.pose : "sit";
    const facing = intoPlace ? spot.facing : hopFacing(spot);
    move = {
      doing: intoPlace ? "gettingOn" : "gettingOff",
      from: walker.position,
      to: intoPlace ? spot.at : sitsAt(spot),
      facing: [walker.facing, facing],
      height: [height, heightIn(pose, spot)],
      seconds: spot.pose === "lie" ? hop.lieSeconds : Math.abs(turnBetween(walker.facing, facing)) / walking.turnSpeed,
      crouch: NO_CROUCH,
      arc: spot.pose !== "lie" ? 0 : intoPlace ? hop.lieArc.back : hop.lieArc.up,
      endsOn: { name, inPlace: intoPlace },
      elapsed: 0,
    };
  }

  /** On a seat with nothing under way: what comes next. */
  function nextFromSeat({ name, inPlace }: Seated): void {
    const staying = name === target && stop === null;
    if (staying && inPlace) there = true;
    else if (staying) shift(name, true);
    else if (inPlace && shifts(seatOf(name))) shift(name, false);
    else hopOff(name);
  }

  /** On the floor: plans the walk to his stop, or else to his target. */
  function setOff(): void {
    if (target === null) return;
    pose = "stand";
    raiseTo(0);
    const points: FloorPoint[] = [walker.position];
    // Already walking: he carries on from where he could stop.
    if (walker.speed > 0) points.push(walker.stoppingPoint);
    const start = points.at(-1)!;
    // In among the furniture (on the way to a seat, or up to the stove): back out the way he came in.
    const wayOut = grid.isFree(start) ? null : wayOutFrom(start);
    if (wayOut) points.push(wayOut);

    const leg = stop?.name ?? target;
    const spot = leg === "away" ? null : spots[leg];
    const seat = spot && isSeat(spot) ? spot : null;
    points.push(...grid.route(points.at(-1)!, spot ? wayInTo(spot) : outside).slice(1));
    if (seat) points.push(hopsFrom(seat));
    else if (spot?.from) points.push(spot.at);
    const lastLeg = points.length > 1 ? facingOf(points.at(-2)!, points.at(-1)!) : walker.facing;
    walker.setRoute(points, seat ? hopFacing(seat) : spot ? spot.facing : lastLeg, grid.isFree, speedFor(points));
  }

  /** The way in (`from`) of the spot whose short leg from `from` to `at` passes nearest a point. */
  function wayOutFrom(point: FloorPoint): FloorPoint | null {
    let best: FloorPoint | null = null;
    let bestDistance = Infinity;
    for (const { from, at } of Object.values(spots)) {
      if (!from) continue;
      const distance = distanceToLeg(point, from, at);
      if (distance < bestDistance) [best, bestDistance] = [from, distance];
    }
    return best;
  }

  /** At the end of his walk, and turned the right way. */
  function arrive(seconds: number): void {
    if (stop) {
      stop.left -= seconds;
      if (stop.left > 0) return;
      stop = null;
      madeStop = true;
      setOff();
    } else if (target === "away") {
      there = true;
      visible = false;
    } else if (isSeat(spots[target!])) {
      hopOn(target as SpotName);
    } else {
      there = true;
      raiseTo(heightIn("stand", spots[target!]));
    }
  }

  function carryOn(current: Move, seconds: number): void {
    current.elapsed += seconds;
    const { from, to, facing, crouch, arc } = current;
    const share = Math.min(1, current.elapsed / current.seconds);
    const rest = Math.max(0, (share - crouch.share) / (1 - crouch.share));
    const across = eased(rest);
    const dip = share < crouch.share ? crouch.depth * Math.sin((Math.PI * share) / crouch.share) : 0;
    height = mix(current.height, across) + arc * 4 * across * (1 - across) - dip;
    walker.placeAt([mix([from[0], to[0]], across), mix([from[1], to[1]], across)], facing[0] + turnBetween(facing[0], facing[1]) * across);
    if (current.standsAfter !== undefined && share >= current.standsAfter) pose = "stand";
    if (share < 1) return;
    walker.placeAt(to, facing[1]);
    on = current.endsOn;
    move = null;
    if (on) nextFromSeat(on);
    else setOff();
  }

  return {
    get target() {
      return target;
    },
    get doing() {
      if (move) return move.doing;
      if (there) return "there";
      if (walker.done) return "waiting";
      return walker.speed > 0 ? "walking" : "turning";
    },
    get visible() {
      return visible;
    },
    get position() {
      return walker.position;
    },
    get height() {
      return height;
    },
    get facing() {
      return walker.facing;
    },
    get pose() {
      return pose;
    },
    get settlingIn() {
      return move?.doing === "gettingOn" && move.endsOn?.inPlace === true;
    },
    get speed() {
      return walker.speed;
    },
    get stopAhead() {
      return stop !== null;
    },
    get secondsLeft() {
      if (there) return 0;
      if (needs === null) {
        const metres = lengthOf(wayLeft());
        needs = (on ? hop.seconds : 0) + metres / paceFor(metres) + (stop?.left ?? 0);
      }
      return Math.max(0, needs);
    },
    get wayAhead() {
      return move || there ? [] : walker.ahead;
    },
    get madeStop() {
      return madeStop;
    },
    placeAt(next) {
      target = next;
      stop = null;
      madeStop = false;
      move = null;
      raising = null;
      there = true;
      visible = next !== "away";
      const spot = next === "away" ? null : spots[next];
      pose = spot?.pose ?? "stand";
      height = spot ? heightIn(pose, spot) : 0;
      on = spot && isSeat(spot) ? { name: next as SpotName, inPlace: true } : null;
      walker.placeAt(spot?.at ?? outside, spot?.facing ?? 0);
    },
    goTo(next, via, seconds = Infinity, ifTime = false) {
      target = next;
      timeLeft = seconds;
      stop = via && (!ifTime || timeFor(via, next)) ? { name: via, left: visuals.characters.fridge.lingerSeconds } : null;
      madeStop = false;
      needs = null;
      there = false;
      // Off the floor he finishes what he's doing first, and goes from there.
      if (move) return;
      if (on) {
        nextFromSeat(on);
        return;
      }
      if (!visible) {
        // Coming home: he appears outside the front door.
        walker.placeAt(outside, facingOf(outside, doorstep));
        visible = true;
      }
      setOff();
    },
    update(seconds) {
      // Nowhere to be until he's been put somewhere.
      if (target === null) return;
      timeLeft -= seconds;
      if (needs !== null) needs -= seconds;
      if (move) {
        carryOn(move, seconds);
        return;
      }
      walker.update(seconds);
      if (raising) {
        raising.seconds += seconds;
        const share = blendSeconds > 0 ? Math.min(1, raising.seconds / blendSeconds) : 1;
        height = mix(raising.height, share);
        if (share === 1) raising = null;
      }
      if (!there && walker.done) arrive(seconds);
    },
  };
}

/** The distance from a point to the straight leg from a to b. */
export function distanceToLeg(point: FloorPoint, a: FloorPoint, b: FloorPoint): number {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const lengthSquared = dx * dx + dz * dz;
  // How far along the leg the nearest point is (0 = a, 1 = b).
  const t =
    lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / lengthSquared));
  return Math.hypot(point[0] - (a[0] + dx * t), point[1] - (a[1] + dz * t));
}
