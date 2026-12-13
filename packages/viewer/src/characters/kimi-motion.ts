// Kimi's procedural animation: she has no skeleton and no animation clips.
// Each frame, her motion is worked out from the time, how fast she's flying,
// and whether someone is talking: a hover bob, wing beats, a tail sway,
// squash and stretch, a lean into her flight, and turning her head to whoever
// is speaking. What she's doing adds a gesture on top (kimi-gestures.ts),
// eased in and out. It only moves her own pieces; where she is, and which way she
// faces, stay the director's job. Every size and speed is in the config.

import { Vector3, type Object3D } from "three";
import { degrees, type KimiGestureName, type Visuals } from "../config/visuals";
import { addGesture, restingOffsets } from "./kimi-gestures";
import type { CharacterModel } from "./models";

type Motion = Visuals["characters"]["kimi"]["motion"];

/** What the director tells the animator each frame. */
export interface KimiMotionInput {
  /** Her speed this frame, in metres per second. */
  readonly speed: number;
  /** A point in the world to look at (Mando's head while someone talks), or null. */
  readonly lookAt: Vector3 | null;
  /** Who said the line she's paying attention to. */
  readonly speaker: "mando" | "kimi" | null;
  /** Her gesture, and how many seconds she's been at it. Left out: none. */
  readonly gesture?: { readonly name: KimiGestureName; readonly seconds: number };
  /** The point in the room that the gesture's `reach` takes her feet to (kimi-gag.ts), or null. */
  readonly reachFor?: Vector3 | null;
}

/** One full turn, in radians: a sine wave repeats every TURN. */
const TURN = 2 * Math.PI;

/** How far above (+) or below (−) her point she is at a moment: a slow sine wave. */
export function bobAt(seconds: number, motion: Motion): number {
  return motion.bob.height * Math.sin(TURN * motion.bob.perSecond * seconds);
}

/**
 * Her stretch at a moment, written into `out` as (width, height, length) so
 * no new object is made each frame. She's tallest while rising
 * fastest and shortest while sinking fastest (the bob's speed is a cosine
 * wave), and longer along her flight as she speeds up (`flying`, 0 to 1).
 * Width makes up the difference, so her volume never changes: a toy squeezed,
 * not inflated. `longer` is a gesture's own stretch along her body.
 */
export function stretchAt(seconds: number, flying: number, motion: Motion, out: Vector3, longer = 0): Vector3 {
  const height = 1 + motion.squash * Math.cos(TURN * motion.bob.perSecond * seconds);
  const length = 1 + motion.flightStretch * flying + longer;
  return out.set(1 / (height * length), height, length);
}

/**
 * Moves `current` part of the way to `target`: the longer the time, the
 * closer, never past it. Makes changes glide instead of snap.
 */
export function ease(current: number, target: number, rate: number, seconds: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * seconds));
}

const AT_REST = restingOffsets();
const NO_GESTURE = { name: "none", seconds: 0 } as const;
/** A gesture fading out is over once this little of it is left. */
const GONE = 0.001;

const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

export interface KimiAnimator {
  update(seconds: number, input: KimiMotionInput): void;
}

export function createKimiAnimator(kimi: CharacterModel, visuals: Visuals): KimiAnimator {
  const motion = visuals.characters.kimi.motion;
  const topSpeed = visuals.characters.kimi.speed;
  const body = kimi.pieces.body!;
  const head = kimi.pieces.head!;
  // Turn first, then nod, then tilt: so the nod stays a nod however far she
  // has turned (three.js's default order would make it a roll).
  head.rotation.order = "YXZ";
  // Each wing with the way it lifts: her left wing (+x) lifts with a +z turn, her right with −z.
  const wings: [Object3D, number][] = [
    [kimi.pieces.wingLeft!, 1],
    [kimi.pieces.wingRight!, -1],
  ];
  const tail = kimi.pieces.tail!;
  const { gestures } = visuals.characters.kimi;
  /** What the gestures add this frame (reused, so no new object is made each time). */
  const add = restingOffsets();
  /** Every gesture still showing: how much (0 to 1), and how many seconds in. The old ones fade as the new one comes in, held at the moment they were broken off: going on, a turn would come to its end, and back to nothing at once. */
  const showing = new Map<KimiGestureName, { weight: number; seconds: number; shortest: boolean }>();
  // The resting angles from the model, which the motion swings around.
  const rest = {
    body: body.position.clone(),
    wings: wings.map(([wing]) => ({ lift: wing.rotation.z, fold: wing.rotation.y })),
    tail: tail.rotation.y,
  };

  let time = 0;
  let wingPhase = 0;
  let flying = 0;
  let listening = 0;
  let curious = 0;
  let leaningIn = 0;
  let headTurn = 0;
  let headNod = 0;
  const toTarget = new Vector3();
  /** The way from her place to what she reaches for, as she's turned. */
  const reachWay = new Vector3();
  const { blendRate } = motion;

  return {
    update(seconds, { speed, lookAt: heard, speaker, gesture = NO_GESTURE, reachFor = null }) {
      time += seconds;
      // A gesture says where she looks itself, unless it lets her listen.
      const lookAt = gestures[gesture.name].listens ? heard : null;
      Object.assign(add, AT_REST);
      if (!showing.has(gesture.name)) showing.set(gesture.name, { weight: showing.size === 0 ? 1 : 0, seconds: 0, shortest: false });
      for (const [name, each] of showing) {
        const current = name === gesture.name;
        if (current) [each.seconds, each.shortest] = [gesture.seconds, false];
        // Nearly all of her was in it, so the short way round looks the same at this moment.
        else if (each.weight > motion.turnsOnFrom) each.shortest = true;
        each.weight = ease(each.weight, current ? 1 : 0, blendRate, seconds);
        if (!current && each.weight < GONE) showing.delete(name);
        else addGesture(add, gestures[name], each.seconds, each.weight, each.shortest);
      }
      flying = ease(flying, Math.min(1, speed / topSpeed), blendRate, seconds);
      listening = ease(listening, lookAt ? 1 : 0, blendRate, seconds);
      curious = ease(curious, lookAt && speaker === "mando" ? 1 : 0, blendRate, seconds);
      leaningIn = ease(leaningIn, lookAt && speaker === "kimi" ? 1 : 0, blendRate, seconds);

      // Bob, squash and stretch, and lean (into her flight, or in towards him when she talks).
      body.position.set(rest.body.x + add.side, rest.body.y + add.bob * bobAt(time, motion) + add.up, rest.body.z + add.forward);
      // Part of the way, or all of it, to what she reaches for. Once that's gone she still has the way back to do, so it's remembered.
      if (reachFor) kimi.root.worldToLocal(reachWay.copy(reachFor));
      body.position.addScaledVector(reachWay, add.reach);
      stretchAt(time, flying, motion, body.scale, add.stretch);
      body.rotation.x = degrees(motion.lean) * flying + degrees(motion.listen.leanIn) * leaningIn + degrees(add.pitch);
      body.rotation.y = degrees(add.spin);
      body.rotation.z = degrees(add.roll);

      // Wings: a running phase, so changing beat speed never makes them jump.
      const beatsPerSecond =
        add.wingSpeed * (motion.wings.hoverBeatsPerSecond + (motion.wings.flyingBeatsPerSecond - motion.wings.hoverBeatsPerSecond) * flying);
      wingPhase = (wingPhase + beatsPerSecond * seconds) % 1;
      const flap = degrees(add.wingLift) + add.wingSwing * degrees(motion.wings.angle) * Math.sin(TURN * wingPhase);
      for (let index = 0; index < wings.length; index++) {
        const [wing, lift] = wings[index]!;
        wing.rotation.z = rest.wings[index]!.lift + lift * flap + degrees(add.wingsApart);
        wing.rotation.y = rest.wings[index]!.fold + lift * degrees(add.wingFold);
      }

      tail.rotation.y = rest.tail + degrees(add.tail) + add.sway * degrees(motion.tail.angle) * Math.sin(TURN * motion.tail.perSecond * time);

      // While someone has her attention, she stops looking about by herself.
      add.headTurn *= 1 - listening;
      add.nod *= 1 - listening;

      // Head: towards the point, measured from where her neck is, in the frame
      // her head hangs in (so her facing, lean, bob and stretch are all
      // counted), within what a neck allows. Eased, so a new line never
      // makes it snap.
      if (lookAt) {
        head.parent!.worldToLocal(toTarget.copy(lookAt)).sub(head.position);
        const turn = clamp(Math.atan2(toTarget.x, toTarget.z), degrees(motion.listen.headTurnMax));
        const nod = clamp(-Math.atan2(toTarget.y, Math.hypot(toTarget.x, toTarget.z)), degrees(motion.listen.headNodMax));
        headTurn = ease(headTurn, turn, blendRate, seconds);
        headNod = ease(headNod, nod, blendRate, seconds);
      }
      head.rotation.set(
        headNod * listening + degrees(add.nod),
        headTurn * listening + degrees(add.headTurn),
        degrees(motion.listen.curiousTilt) * curious + degrees(add.headTilt),
      );
    },
  };
}
