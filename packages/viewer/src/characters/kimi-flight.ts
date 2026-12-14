// Flies Kimi to where her action is and has her do it there: beside Mando,
// at one of her spots, on her rounds cleaning, or wandering the rooms while he's away. It works
// through the parts of her action as the shown time passes (kimi-now.ts),
// but never skips ahead: the next part waits until she's got to this one's
// place. It decides nothing about the world.

import type { EpochMs, WorldState } from "@kimi-mando/shared";
import { Box3, Vector3 } from "three";
import { degrees, type EffectName, type KimiActionGag, type KimiAfter, type KimiGestureName, type KimiHoldName, type KimiLook, type KimiMoodName, type KimiSpotName, type KimiStage, type KimiThingName, type Pose, type ReactionName, type Visuals } from "../config/visuals";
import type { Apartment } from "../scene/apartment";
import { herGagsFor, offToGagAt, showsHis, withGag, withStep } from "./home-gags";
import { reachOf, roomFor, type KimiGagPlace } from "./kimi-gag";
import { createFreeTime } from "./kimi-free-time";
import { createKimiAnimator } from "./kimi-motion";
import { calmly, flickerAt, hopAt, inRound, kimiLook, leftToDo, stageFor, type AsItEnded } from "./kimi-now";
import { placeBoxes } from "../scene/item-places";
import { createKimiSteering } from "./kimi-steer";
import type { KimiGagNow } from "./kimi-props";
import type { CharacterModel } from "./models";
import { facingAlong, turnTowards } from "./walker";

/** What she needs to know of everything else, each frame. */
export interface KimiView {
  readonly world: WorldState;
  /** The shown game time. */
  readonly time: EpochMs | null;
  readonly mando: {
    /** He's at home: not away, nor on his way out. */
    readonly home: boolean;
    /** He's in the room to be seen, if only on his way out. */
    readonly inSight: boolean;
    /** The middle of his head, in the room. */
    readonly head: Vector3;
    /** Where his feet are: the other end of him. */
    readonly feet: Vector3;
    readonly pose: Pose;
    /** Which way he faces, in degrees. */
    readonly facing: number;
    /** He's walking, or turning on the spot before or after it. */
    readonly onFoot: boolean;
    /** He's lying on the couch, or going there to. */
    readonly onCouch: boolean;
    /** Out of the home, the real seconds until he's back (never, for all she knows: Infinity). */
    readonly backIn: number;
    /** He's talking to her: all through that action, whoever speaks. */
    readonly talking: boolean;
  };
  /** Whether his phone and the controller are lying where she could take them: not with him, nor hidden. */
  readonly lying: Readonly<Record<"phone" | "controller", boolean>>;
  /** He has just found what she hid: whether he worked that out, and how many seconds ago. Null otherwise. */
  readonly found: { readonly caughtKimi: boolean; readonly seconds: number } | null;
  /** The gag it's her turn for, home alone or inside her action; null or left out: none. */
  readonly gag?: string | null;
  /** What a gag of his has her do meanwhile, if she's beside him, and how many seconds into it he is; null or left out: nothing. */
  readonly answers?: { readonly gesture: KimiGestureName; readonly seconds: number } | null;
  /** Who said a line she's still paying attention to, or null. */
  readonly speaker: "mando" | "kimi" | null;
  /** There are words up to read, hers or his, aloud or only thought. Left out: no. */
  readonly wordsUp?: boolean;
  readonly mood: KimiMoodName;
  /** Whoever is watching asked for less motion. Left out: no. */
  readonly calm?: boolean;
}

export interface KimiFlight {
  /** The particles what she's doing lets out right now. */
  readonly effects: readonly EffectName[];
  /** What the room does for what she's at right now. */
  readonly room: readonly ReactionName[];
  /** What she's doing with her free time while he's home, or null: beside him, or at something else. */
  readonly pastime: string | null;
  /** For the studio page: only this one, whenever she's free; or null, and she stays beside him. */
  playPastime(name: string | null): void;
  /** What she's holding, and what of her work lies about, right now. */
  readonly holds: KimiHoldName | null;
  readonly things: readonly KimiThingName[];
  /** She has the ring light on. */
  readonly ringLight: boolean;
  /** She's got to where this part of her action is (wandering, off to a gag, or with time to herself, anywhere will do). */
  readonly there: boolean;
  /** She's home alone with nothing to do, and not at the door for him: she may have a gag. */
  readonly alone: boolean;
  /** The gag she's in her place for, or null. */
  readonly atGag: string | null;
  /** Her action, for a gag inside it (with none, she's waiting beside him); null while there's no room for one (off on her own, at the door, found out). */
  readonly work: KimiWork | null;
  /** The gag inside her action that's on, and how many seconds into it she is, or null. */
  readonly inGag: KimiGagNow | null;
  /** What of his she has taken from its place: it's with her, or hidden already, so it lies nowhere else. */
  readonly taken: "phone" | "controller" | null;
  /** Forgets what she was at: the next time she's moved on, she's put straight in her place, as on a page that has just been opened. */
  startOver(): void;
  /** Moves her on by `seconds` (call every frame, once the world is known). */
  update(seconds: number, view: KimiView): void;
}

/** The part of her action she's at, as far as a gag inside it goes. */
export interface KimiWork {
  /** Which action (what, and since when) and which part of it: any other, and a gag in it is over. */
  readonly doing: string;
  /** How far through the action this part ends, from 0 to 1. */
  readonly until: number;
  /** The gags that fit right now; while one is on, only that one. Worked out only when it's asked for: going through all their moves to see if there's room takes a moment. */
  readonly gags: readonly string[];
  /** She's in her place for it. */
  readonly inPlace: boolean;
  /** She's between two movements there, so a gag may start. */
  readonly mayStart: boolean;
}

/** How long ago the part she's at began, when a page is opened in the middle of it: long enough for anything she does once to be over. */
const LONG_AGO = 60;

export function createKimiFlight(kimi: CharacterModel, apartment: Apartment, visuals: Visuals, random: () => number): KimiFlight {
  const config = visuals.characters.kimi;
  const floor = visuals.apartment.floorThickness;
  const animator = createKimiAnimator(kimi, visuals);
  const steering = createKimiSteering(apartment, visuals);
  const position = kimi.root.position;
  /** Where she is before she's been put anywhere: her rounds start from there when a page is opened in the middle of them. */
  const atFirst = position.clone();
  let placed = false;
  let facing = 0;

  // --- Getting stuck ---------------------------------------------------------
  /** Where she last made headway, how many seconds ago, and whether she has given up on finding a way round. */
  const lastHeadway = new Vector3();
  let without = 0;
  let overAll = false;

  /** How long she has been in her place, turned the right way, to take out what she only takes out there; and whether she has. */
  let settled = 0;
  let tookOut = false;

  /** Notices when she's on her way but getting nowhere. From then until she's there, she goes over everything. */
  function seeIfStuck(frame: number): void {
    const { after, within } = config.steering.stuck;
    if (goal.distanceTo(position) < config.arriveDistance) [without, overAll] = [0, false];
    else if (position.distanceTo(lastHeadway) > within) {
      lastHeadway.copy(position);
      without = 0;
    } else {
      without += frame;
      overAll ||= without > after;
    }
  }

  // --- Her action ------------------------------------------------------------
  /** The action she was last seen at, and since when, to notice a new one. */
  let action = "";
  /** Which part of it she's at, and whether she's got to its place. */
  let part = 0;
  let there = false;
  /** Seconds at that place, and seconds at this part of it: two parts can share a place. */
  let seconds = 0;
  let partSeconds = 0;

  // --- When it's over ---------------------------------------------------------
  /** The look of the action she's at, and how things stand with it, for when it ends; null with none. */
  let atHand: { readonly look: KimiLook; readonly now: Omit<AsItEnded, "home"> } | null = null;
  /** What she's finishing off before anything else: part by part, under a name of its own. */
  let finishing: { readonly key: string; readonly stages: readonly (KimiAfter & KimiStage)[] } | null = null;

  // --- At the front door ------------------------------------------------------
  /** What she's there for, with nothing of her own to do: seeing him off, waiting for him, or her hello as he comes in. */
  let door: "goodbye" | "wait" | "hello" | null = null;
  /** Seconds since he went out of the door, and since he came in by it. */
  let goneFor = Infinity;
  let backFor = Infinity;

  /** Works out whether she should be at the door, and what for. */
  function seeToDoor(frame: number, { mando, world }: KimiView): void {
    const { staysAfter, waitsFor, hello } = config.door;
    if (mando.home) goneFor = 0;
    else if (!mando.inSight) goneFor += frame;
    if (!mando.home) backFor = 0;
    else if (mando.inSight) backFor += frame;
    if (world.kimi.activity) door = null;
    else if (!mando.home) door = mando.inSight || goneFor < staysAfter ? "goodbye" : mando.backIn <= waitsFor ? "wait" : null;
    // The world has him home, but the cloud he was in has to go first: she waits on, if she's there already.
    else if (!mando.inSight) door = door === "wait" && there ? "wait" : null;
    // Only if she was there already as he came: still on her way, she goes straight beside him.
    else door = ((door === "wait" && there) || door === "hello") && backFor <= hello.seconds ? "hello" : null;
  }

  /** What she does at the door: facing him, or (he's out) where he'll come in. */
  function doorStage(what: "goodbye" | "wait" | "hello", mood: KimiMoodName): KimiStage {
    if (what === "wait") return { from: 0, at: "atFrontDoor", gesture: "awake" };
    const { gesture, turned } = what === "hello" ? config.door.hello.byMood[mood] : { gesture: "none" as const, turned: 0 };
    return { from: 0, at: "atFrontDoor", gesture, turned };
  }

  // --- Home alone ---------------------------------------------------------------
  let alone = false;
  let atGag: string | null = null;
  let offToGag = false;

  /** Works out whether she's alone with nothing to do (waiting is nothing), and so which gag she's at, if any. Comes after `seeToDoor`. */
  function gagNow({ mando, world, gag = null }: KimiView): string | null {
    const { activity } = world.kimi;
    alone = door === null && finishing === null && !mando.home && !mando.inSight && (activity === null || activity.action === "wait");
    return alone && gag !== null && visuals.gags.kimi[gag] ? gag : null;
  }

  // --- Her free time, with him home ---------------------------------------------
  const freeTime = createFreeTime(config.freeTime, random);
  const { pastimes } = config.freeTime;
  let pastime: string | null = null;

  /** She has nothing to do. The world keeps no action for waiting: to her gags, having none is waiting. */
  const idle = ({ world: { kimi: { activity } } }: KimiView): boolean => activity === null || activity.action === "wait";

  /** Whether he's clear of the place for a pastime, and it goes with what he's at. */
  function pastimeFits(name: string, { mando, world }: KimiView): boolean {
    const { when, stage, clear = rounds.clearOfMando } = pastimes[name]!;
    const action = world.mando.activity?.action;
    if (when && (when === "asleep") !== (action === "sleep" || action === "nap")) return false;
    if (stage.at === "wander" || stage.at === "mando" || stage.at === "rounds") return true;
    const [x, z] = visuals.characters.kimiSpots[stage.at].at;
    return [mando.head, mando.feet].every((end) => Math.hypot(end.x - x, end.z - z) > clear);
  }

  /** Works out what she's at with her free time, if she has any. Comes after `seeToDoor`. Any words of either of them, or anything to do, has her back beside him: her own bubble goes where she goes, and it couldn't be read. She doesn't leave him as he searches, either: he may be about to catch her. */
  function pastimeNow(frame: number, view: KimiView): string | null {
    const { mando, world, speaker, found, gag = null, answers = null, wordsUp = false, calm = false } = view;
    const free = idle(view) && finishing === null && door === null && mando.home && mando.inSight && speaker === null && !wordsUp && found === null && world.mando.activity?.action !== "searchForItem" && !mando.talking && !calm;
    return freeTime.update(frame, { free, there: there || wandering, busy: gag !== null || (pastime === null && answers !== null), fits: (name) => pastimeFits(name, view) });
  }

  /** Whether there was room for a big move at the point she wandered to; null: not looked at yet. */
  let roomHere: boolean | null = null;

  // --- Her gags inside an action -----------------------------------------------
  let work: KimiWork | null = null;
  let onNow: KimiGagNow | null = null;
  /** The part of her action the one that's on began in, and how many seconds into it she is. */
  let gagIn: string | null = null;
  let gagSeconds = 0;

  /** The gag that's on inside her action, or null: none, or she's on to something else since it began. `doing` is what she's at now. */
  function workGag(doing: string | null, name: string | null | undefined): KimiActionGag | null {
    const gag = name ? visuals.gags.kimiHome[name] : undefined;
    if (!gag) [gagIn, gagSeconds] = [null, 0];
    else gagIn ??= doing;
    return gag && doing !== null && gagIn === doing ? gag : null;
  }

  /**
   * Whether what a gag has her show of his (his phone, the controller) is hers
   * to show: she's hiding it, and it's still lying where she takes it from, or
   * with her on the way. Once it's hidden, found or with him, such a gag would
   * claim to know where it is.
   */
  function hasItsThing(gag: KimiActionGag, stage: KimiStage, view: KimiView): boolean {
    const hides = kimiLook(view.world.kimi.activity?.action, visuals).stages.find(({ takes }) => takes)?.takes;
    return (["phone", "controller"] as const).every((item) => {
      if (!showsHis(item, gag)) return true;
      const letGo = stage.takes === item && stage.letsGoAfter !== undefined && partSeconds >= stage.letsGoAfter;
      return item === hides && view.world.items[item] !== "hidden" && view.lying[item] && !letGo;
    });
  }

  /** The names of her gags that fit right now. Every condition for one to be had belongs here (or, if it only goes by the config, in `herGagsFor`). */
  function gagsThatFit(stage: KimiStage, view: KimiView): string[] {
    const { mando, world } = view;
    // With him out, there's nobody to do it beside.
    if (placeOf(stage, view) !== stage.at) return [];
    const besideHim = Math.hypot(mando.head.x - position.x, mando.head.z - position.z) <= rounds.clearOfMando;
    // Working somewhere, she'd be in his way and he in hers.
    if (stage.at !== "mando" && mando.inSight && besideHim) return [];
    return herGagsFor({ action: world.kimi.activity?.action ?? "wait", part, his: world.mando.activity?.action }, visuals).filter((name) => {
      const gag = visuals.gags.kimiHome[name]!;
      if (!hasItsThing(gag, stage, view)) return false;
      // Beside him she can be anywhere in the home: is there room? The places she works at never change, and at some she's right up against things: a test sees to those. Only he mustn't be there.
      if (stage.at === "mando") return hasRoomFor(name, stage, view);
      if (!gag.at || !mando.inSight) return true;
      const [x, z] = visuals.characters.kimiSpots[gag.at].at;
      return [mando.head, mando.feet].every((end) => Math.hypot(end.x - x, end.z - z) > rounds.clearOfMando);
    });
  }

  /** For each gag, whether there was room for it, and until when that holds: going through all its moves is too much to do again every frame. */
  const rooms = new Map<string, { readonly fits: boolean; readonly until: number }>();
  let time = 0;
  function hasRoomFor(name: string, stage: KimiStage, view: KimiView): boolean {
    const known = rooms.get(name);
    if (known && time < known.until) return known.fits;
    const gag = visuals.gags.kimiHome[name]!;
    const fits = roomFor(gag, gagPlace(withGag(stage, gag), view), steering, visuals);
    rooms.set(name, { fits, until: time + config.gagRoom.holds });
    return fits;
  }

  /** The own place of the gag she's at or on her way to, or null. */
  let gagAt: KimiSpotName | null = null;
  /** She's on her way back from there. */
  let comingBack = false;

  /** Notices her setting off to a gag's own place, and back from it: she isn't in her place until she gets there. */
  function seeToGagPlace(at: KimiSpotName | null): void {
    if (at === gagAt) return;
    comingBack = at === null;
    gagAt = at;
    there = false;
  }

  /** Where she has a gag: from where she is, turned the way it has her. */
  const gagPlace = (stage: KimiStage, view: KimiView): KimiGagPlace => ({ at: position, facing: wantedFacing(stage, stage.at, view) });
  const reaching = new Vector3();

  /** Whether she's between two movements: standing at one of the points she hops between, and done putting down what she brought. */
  function betweenMoves({ hops, letsGoAfter = 0 }: KimiStage): boolean {
    const { stays, moves } = config.hop;
    return partSeconds >= letsGoAfter && (!hops || seconds % (stays + moves) < stays);
  }

  // --- Wandering -------------------------------------------------------------
  let wanderPoint: Vector3 | null = null;
  let wanderWait = 0;
  apartment.group.updateMatrixWorld(true);
  /** Furniture too tall to fly over: wander points inside these are skipped (she'd be inside the fridge). */
  const tallFurniture = [...Object.values(apartment.furniture).map((piece) => new Box3().setFromObject(piece)), ...placeBoxes(visuals)]
    .filter((box) => box.max.y > floor + config.flyHeight);

  /**
   * A random point to fly to: in a random room, away from its edges, at
   * flying height, and not inside furniture taller than that.
   */
  function pickWanderPoint(): Vector3 {
    const rooms = Object.values(visuals.apartment.rooms);
    const margin = config.wanderMargin;
    const between = (range: readonly [number, number]): number =>
      range[0] + margin + random() * (range[1] - range[0] - 2 * margin);
    let point = new Vector3();
    for (let attempt = 0; attempt < config.wanderTries; attempt++) {
      const room = rooms[Math.min(rooms.length - 1, Math.floor(random() * rooms.length))]!;
      point = new Vector3(between(room.x), floor + config.flyHeight, between(room.z));
      if (!tallFurniture.some((box) => box.containsPoint(point))) break;
    }
    return point;
  }

  /** How long she'll linger at the next point, in seconds. */
  function lingerFor({ lingers: [from, to] = config.wanderPause }: Pick<KimiStage, "lingers">): number {
    return from + random() * (to - from);
  }

  // --- Her rounds, cleaning ----------------------------------------------------
  const { rounds } = config;
  /** Which of the places she's at, or heading for. */
  let place = 0;

  /** Whether Mando is at one of the places. */
  function nextTo(index: number, { mando }: KimiView): boolean {
    const [x, z] = rounds.places[index]!;
    return mando.home && Math.hypot(x - mando.head.x, z - mando.head.z) <= rounds.clearOfMando;
  }

  /** The next place on her rounds after this one, leaving out any Mando is standing at. */
  function nextPlace(view: KimiView): number {
    for (let step = 1; step <= rounds.places.length; step++) {
      const index = (place + step) % rounds.places.length;
      if (!nextTo(index, view)) return index;
    }
    return place;
  }

  /** The place nearest to where she is: her rounds start there. */
  function nearestPlace(): number {
    const distances = rounds.places.map(([x, z]) => Math.hypot(x - position.x, z - position.z));
    return distances.indexOf(Math.min(...distances));
  }

  // Scratch vectors reused every frame, so moving her creates no garbage.
  const goal = new Vector3();
  const aim = new Vector3();
  const gap = new Vector3();
  const velocity = new Vector3();
  const offset = new Vector3();

  /** Where she is for this part of her action: with him away, what she'd do beside him turns into wandering. */
  const placeOf = (stage: KimiStage, view: KimiView): KimiStage["at"] => (stage.at === "mando" && !view.mando.home ? "wander" : stage.at);

  /** Where she wants to be this frame (written into the scratch vector `goal`). */
  function findGoal(stage: KimiStage, view: KimiView): void {
    const at = placeOf(stage, view);
    if (at === "mando") {
      const { up, talking } = config.beside;
      const { distance, direction } = stage.comesRound || view.mando.talking ? talking : config.beside;
      goal.copy(view.mando.head).addScaledVector(offset.set(...direction).normalize(), distance);
      goal.y += up[view.mando.pose];
      const over = stage.staysAbove;
      if (over && Math.hypot(goal.x - over.at[0], goal.z - over.at[1]) < over.within) goal.y = Math.max(goal.y, floor + over.up);
      // Not in a wall or a door he's walking past.
      steering.clear(goal);
    } else if (at === "wander") {
      if (wanderPoint === null) [wanderPoint, roomHere] = [pickWanderPoint(), null];
      goal.copy(wanderPoint);
      // Right up against the fridge's door she'd be kept off it for good: just beside it, then.
      steering.dodge(goal);
    } else if (at === "rounds") {
      const [x, z] = rounds.places[place]!;
      goal.set(x, floor + rounds.up, z);
      // He may have walked onto it since she set off.
      steering.dodge(goal);
    } else {
      const spot = visuals.characters.kimiSpots[at];
      goal.set(spot.at[0], floor + (spot.up ?? config.flyHeight), spot.at[1]);
      if (stage.hops) goal.add(hopAt(stage.hops, there ? seconds : 0, visuals, offset));
      // He may be standing right there (at the fridge): beside him, then.
      steering.dodge(goal);
    }
  }

  /**
   * Flies her towards `goal`, round and over what's in the way: fast when
   * far, easing in as she arrives, and up over the walls on a long way.
   * If that gets her nowhere, she goes over everything.
   * Returns her speed.
   */
  function fly(frame: number, pace: number, catchUp: number): number {
    const { crossing } = config;
    const distance = goal.distanceTo(position);
    seeIfStuck(frame);
    aim.copy(goal);
    if (overAll) steering.over(position, goal, aim);
    else {
      if (Math.hypot(goal.x - position.x, goal.z - position.z) > crossing.distance) aim.y = Math.max(goal.y, floor + config.flyHeight);
      steering.headFor(position, aim, aim);
    }
    gap.subVectors(aim, position);
    const length = gap.length();
    const speed = Math.min(config.speed * pace, distance * catchUp, frame > 0 ? length / frame : Infinity);
    if (length > 0) gap.multiplyScalar(speed / length);
    // She swings round to a new way, rather than turning on the spot.
    velocity.lerp(gap, 1 - Math.exp(-config.steering.turns * catchUp * frame));
    // A door swinging at her, or him walking into her: out of the way first, and quickly.
    if (frame > 0 && steering.dodge(aim.copy(position))) velocity.subVectors(aim, position).divideScalar(frame).clampLength(0, config.steering.dodgeSpeed);
    position.addScaledVector(velocity, frame);
    return velocity.length();
  }

  /** How far to each side she drifts as she fidgets, in metres. */
  const drift = Math.max(...config.gestures.fidget.moves!.filter(({ part }) => part === "side").map(({ by }) => by));

  /** Whether she has room to fidget where she's going to be: to her left and to her right. */
  function roomToFidget(): boolean {
    const angle = degrees(facing);
    return [drift, -drift].every((by) => steering.free(aim.set(goal.x + Math.cos(angle) * by, goal.y, goal.z - Math.sin(angle) * by)));
  }

  /** Which way she wants to face, in degrees. */
  function wantedFacing(stage: KimiStage, at: KimiStage["at"], view: KimiView): number {
    const { mando, speaker } = view;
    const toHim = facingAlong(mando.head.x - position.x, mando.head.z - position.z);
    if (there && at === stage.at && stage.turned !== undefined) return toHim + stage.turned;
    const [dx, dz] = [goal.x - position.x, goal.z - position.z];
    // Working at a spot she keeps facing her work, even as she hops about it.
    const working = there && stage.hops !== undefined;
    if (!working && Math.hypot(dx, dz) > config.arriveDistance) return facingAlong(dx, dz);
    // At a gag's own place she turns the way it has her before it begins.
    if ((there || gagAt !== null) && at !== "mando" && at !== "wander" && at !== "rounds") {
      const spot = visuals.characters.kimiSpots[at];
      if (spot.towards) return facingAlong(spot.towards[0] - position.x, spot.towards[1] - position.z);
      if (spot.facing !== undefined) return spot.facing;
    }
    // With nothing better to look at: him while she's paying attention, else the way he faces beside him, else as she is.
    if (speaker !== null && mando.home) return toHim;
    return at === "mando" ? mando.facing : facing;
  }

  let effects: readonly EffectName[] = [];
  let room: readonly ReactionName[] = [];
  let holds: KimiHoldName | null = null;
  let things: readonly KimiThingName[] = [];
  let taken: KimiFlight["taken"] = null;
  let wandering = false;
  let ringLight = false;

  return {
    get effects() {
      return effects;
    },
    get room() {
      return room;
    },
    get pastime() {
      return pastime;
    },
    playPastime: freeTime.only,
    get holds() {
      return holds;
    },
    get things() {
      return things;
    },
    get ringLight() {
      return ringLight;
    },
    get there() {
      return finishing === null && (there || wandering || offToGag || pastime !== null);
    },
    get alone() {
      return alone;
    },
    get atGag() {
      return atGag;
    },
    get work() {
      return work;
    },
    get inGag() {
      return onNow;
    },
    get taken() {
      return taken;
    },
    startOver() {
      placed = false;
      position.copy(atFirst);
      facing = 0;
      velocity.set(0, 0, 0);
      lastHeadway.set(0, 0, 0);
      without = 0;
      overAll = false;
      tookOut = false;
      action = "";
      door = null;
      goneFor = backFor = Infinity;
      wanderPoint = null;
      wanderWait = 0;
      pastime = null;
      freeTime.startOver();
      alone = offToGag = comingBack = false;
      atGag = gagIn = gagAt = null;
      gagSeconds = 0;
      work = onNow = null;
      atHand = finishing = null;
      rooms.clear();
      steering.startAfresh();
    },
    update(frame, view) {
      time += frame;
      const { activity } = view.world.kimi;
      const look = kimiLook(activity?.action, visuals);
      const doingNow = activity ? `${activity.action} ${activity.startedAt}` : null;
      if (atHand && doingNow !== action) {
        // It's over. What's left of it comes before anything else.
        const left = leftToDo(atHand.look, { ...atHand.now, home: view.mando.home });
        if (left.length > 0) finishing = { key: `after ${action}`, stages: left.map((stage) => ({ ...stage, from: 0 })) };
        atHand = null;
      }
      if (finishing && action === finishing.key && there && partSeconds >= finishing.stages[part]!.lasts && part === finishing.stages.length - 1) finishing = null;
      seeToDoor(frame, view);
      const gag = gagNow(view);
      pastime = pastimeNow(frame, view);
      const own = pastime === null ? null : pastimes[pastime]!;
      const stages = finishing ? finishing.stages : own ? [{ from: 0, ...own.stage }] : gag !== null ? [{ from: 0, ...visuals.gags.kimi[gag]!.stage }] : door ? [doorStage(door, view.mood)] : ((view.mando.onCouch ? look.onCouch : undefined) ?? look.stages);
      const next = stages[part + 1];
      const wanted = finishing ? part + Number(action === finishing.key && partSeconds >= finishing.stages[part]!.lasts) : stageFor(stages, activity, view.time, visuals);
      const key = finishing ? finishing.key : own ? `pastime ${pastime}` : gag !== null ? `gag ${gag}` : (doingNow ?? door ?? "none");
      if (key !== action) {
        action = key;
        part = 0;
        there = false;
        [gagAt, comingBack] = [null, false];
        rooms.clear();
        // From one pastime to the next, she sets off again.
        wanderPoint = null;
        if (own) wanderWait = lingerFor(own.stage);
        steering.startAfresh();
        place = nearestPlace();
        if (nextTo(place, view)) place = nextPlace(view);
      }
      if (!placed) {
        // The page has just been opened: she's at the part the time says, and has been for a while.
        part = wanted;
        there = true;
        seconds = partSeconds = settled = LONG_AGO;
        findGoal(stages[part]!, view);
        position.copy(goal);
        placed = true;
      } else if (there && wanted > part && partSeconds >= (stages[part]!.atLeast ?? 0) && (!next?.takes || view.lying[next.takes])) {
        // Off at a gag's own place, she has to come back for it first.
        there = gagAt === null && next!.at === stages[part]!.at;
        [gagAt, comingBack] = [null, false];
        part += 1;
        partSeconds = 0;
      }

      steering.look(view.mando.inSight ? view.mando : null);
      const here = view.calm ? calmly(stages[part]!) : stages[part]!;
      let stage = here;
      let gestureSeconds: number | null = null;
      // Her own work comes first; but beside him, she has been found out.
      const foundOut = view.found && stage.at === "mando" && view.mando.home;
      const waiting = idle(view) && own === null && view.mando.home && view.mando.inSight;
      const doing = (waiting || !idle(view)) && finishing === null && door === null && !alone && !foundOut ? `${key} ${part}` : null;
      const inGag = workGag(doing, view.gag);
      seeToGagPlace(inGag?.at ?? null);
      // A gag with a place of its own only begins once she's there.
      let begun = inGag !== null && (there || !inGag.at);
      if (inGag?.at) stage = offToGagAt(stage, inGag.at);
      const inAction = stage;
      if (inGag && begun) {
        stage = withStep(withGag(inAction, inGag), inGag, gagSeconds);
        gestureSeconds = gagSeconds;
      }
      if (view.found && foundOut) {
        const { caughtKimi, seconds: ago } = view.found;
        stage = config.foundOut[caughtKimi ? "caught" : "unseen"].findLast((each) => each.from <= ago)!;
        gestureSeconds = ago - stage.from;
      }
      if (view.answers && !inGag && !foundOut && stage.at === "mando") {
        stage = { ...stage, gesture: view.answers.gesture };
        gestureSeconds = view.answers.seconds;
      }
      if (own?.needsRoom !== undefined && there && !(roomHere ??= roomFor({ gesture: stage.gesture, seconds: own.needsRoom }, gagPlace(stage, view), steering, visuals))) stage = { ...stage, gesture: "fidget" };
      const at = placeOf(stage, view);
      wandering = at === "wander";
      // Back from wandering: no leftover point or pause for next time.
      if (at !== "wander") [wanderPoint, wanderWait] = [null, 0];
      findGoal(stage, view);
      const away = goal.distanceTo(position);
      // To a gag's own place she has to get all the way, and turn: its things are placed by where she is.
      const arrived = gagAt === null ? away < config.gestureWithin : away < config.atGagPlace.within && Math.cos(degrees(wantedFacing(stage, at, view) - facing)) >= Math.cos(degrees(config.atGagPlace.turnedWithin));
      if (!there && arrived) {
        there = true;
        // To a gag's own place and back, her action waits: she goes on where she was.
        if (!gagAt && !comingBack) [seconds, partSeconds] = [0, 0];
        comingBack = false;
      } else if (there && away > config.gestureLostAt) there = false;
      if (there && inGag) {
        // Her action waits meanwhile: she hops no further, and goes on where she was.
        gagSeconds += frame;
        gestureSeconds = gagSeconds;
        begun = true;
        // What changes with its steps goes by the same moment as the things in it, or one could go a frame before the other comes.
        stage = withStep(withGag(inAction, inGag), inGag, gagSeconds);
      } else if (there) {
        seconds += frame;
        partSeconds += frame;
        // The same moment as her gesture goes by.
        stage = inRound(stage, seconds);
      }

      atGag = there ? gag : null;
      offToGag = gag !== null;

      const speed = fly(frame, stage.pace ?? 1, there && stage.hops ? config.hop.catchUp : config.catchUp);
      const turn = wantedFacing(stage, at, view);
      facing = turnTowards(facing, turn, config.turnSpeed * frame);
      kimi.root.rotation.y = degrees(facing);
      // With him away, there's nobody to do it to.
      const acting = there && at === stage.at;
      const wants = at !== stage.at ? "none" : acting ? stage.gesture : (stage.flying ?? "none");
      const attending = view.speaker !== null && view.mando.home;
      // While a line is being said they look at each other: no fidgeting then, nor where there's no room for it.
      const gesture = wants === "fidget" && (attending || !roomToFidget()) ? "awake" : wants;
      // On her rounds it's only the scrubbing that lets anything out, not the look at it after.
      effects = acting && !(at === "rounds" && seconds > rounds.scrubs) ? (stage.effects ?? []) : [];
      room = acting ? (stage.room ?? []) : [];
      const { after, turnedWithin, putsAwayAt } = config.takesOut;
      const inPlace = acting && away < config.gestureWithin && Math.cos(degrees(turn - facing)) > Math.cos(degrees(turnedWithin));
      settled = inPlace ? settled + frame : 0;
      // Away as soon as he sets off; but his head may sway as he searches.
      tookOut = !view.mando.onFoot && (settled > after || (tookOut && acting && away < putsAwayAt));
      const letGo = (there || gagAt !== null || comingBack) && stage.letsGoAfter !== undefined && partSeconds >= stage.letsGoAfter;
      taken = stage.takes ?? null;
      if (activity && finishing === null) atHand = { look, now: { at: there ? stage.at : null, goingTo: stage.at, has: taken } };
      // What she took is back with him if he has started using it.
      const his = taken !== null && !view.lying[taken];
      // What she let go of is there, not with her. What a gag gives her is.
      const gagHolds = begun && (inGag?.holds !== undefined || stage.holds !== here.holds);
      holds = at !== stage.at || his || (letGo && !gagHolds) || (stage.onlyThere && !tookOut) ? null : (stage.holds ?? null);
      ringLight = stage.ringLight === "on" || (stage.ringLight === "flickers" && there && flickerAt(partSeconds, visuals));
      things = [...(stage.shows ?? []), ...(letGo && stage.leaves ? [stage.leaves] : [])];
      // On her way to the gag's own place, nothing of it shows yet.
      onNow = begun ? { name: view.gag!, seconds: gagSeconds } : null;
      work = doing === null ? null : {
        doing,
        until: stages[part + 1]?.from ?? 1,
        get gags() {
          // One that's on goes on, unless he has just picked up what she's showing.
          return !inGag ? gagsThatFit(stage, view) : hasItsThing(inGag, stages[part]!, view) ? [view.gag!] : [];
        },
        inPlace: acting,
        mayStart: settled > 0 && betweenMoves(stage),
      };
      animator.update(frame, {
        speed,
        lookAt: attending ? view.mando.head : null,
        speaker: attending ? view.speaker : null,
        gesture: { name: gesture, seconds: gestureSeconds ?? seconds },
        reachFor: inGag && reachOf(inGag, gagPlace(stage, view), steering, reaching),
      });

      if (at === "rounds" && there && !inGag && seconds > rounds.stays) {
        place = nextPlace(view);
        there = false;
      }
      if (at === "wander" && goal.distanceTo(position) < config.arriveDistance) {
        wanderWait -= frame;
        if (wanderWait <= 0) {
          [wanderPoint, roomHere] = [pickWanderPoint(), null];
          wanderWait = lingerFor(stage);
          // Even if it's close by, what she does there begins anew.
          if (own) there = false;
        }
      }
    },
  };
}
