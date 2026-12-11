// Moves Mando and Kimi to match the world. Each update says where Mando is
// and what each of them is doing; the director picks the spot that goes with
// it and walks (or flies) them there, a frame at a time. It never decides
// what they do. Kimi's wandering while he's away is only for show.

import type { WorldState } from "@kimi-mando/shared";
import { Group, Vector3, type Object3D } from "three";
import { degrees, type ClipName, type FloorPoint, type KimiThingName, type PhoneRest, type Pose, type SpotName, type Visuals } from "../config/visuals";
import { createDisplayClock } from "../data/display-clock";
import type { LogEntry, WorldUpdate } from "../data/feed";
import type { Apartment } from "../scene/apartment";
import { createParticles } from "../scene/particles";
import { createReactions } from "../scene/reactions";
import { createKimiFlight } from "./kimi-flight";
import { thingsLeft } from "./kimi-now";
import { createKimiProps } from "./kimi-props";
import { placeholderMando, type MandoModel } from "./load-mando";
import { createMandoAnimator } from "./mando-animator";
import { createMandoFace } from "./mando-face";
import { DEFAULT_MOODS, nextMoods, type Moods } from "./moods";
import { clipFor, liftFor } from "./mando-clips";
import { createKimi, type CharacterModel } from "./models";
import { createNavGrid } from "./nav-grid";
import { mandoNow, type MandoNow, type Target } from "./look-now";
import { roomNow } from "./room-now";
import { createHeldProps, createRoomProps } from "./props";
import { facingOf, Walker } from "./walker";

export interface Director {
  /** Both characters: add this to the scene. */
  readonly group: Group;
  readonly mando: CharacterModel;
  readonly kimi: CharacterModel;
  readonly frontDoor: Object3D;
  /** The clip Mando is playing (or blending into). */
  readonly mandoClip: ClipName | null;
  /** How each of them feels, from their latest turn with a mood. */
  readonly moods: Moods;
  /**
   * Catches up on past entries (the server's backlog on connecting): they
   * replace the history, so the moods start again from the defaults and take
   * their latest. Nothing else reacts.
   */
  catchUp(entries: readonly LogEntry[]): void;
  /** Takes in a world update: sets where each of them is heading. */
  apply(update: WorldUpdate): void;
  /** Moves everything on by `seconds` (call every frame). */
  tick(seconds: number): void;
}

export interface DirectorOptions {
  /** Mando's model and clips (the GLB, once there is one). Default: the placeholder. */
  readonly mando?: MandoModel;
  /** Kimi's model (the GLB, once there is one). Default: the placeholder. */
  readonly kimi?: CharacterModel;
  /** Random numbers for Kimi's wandering and her mood particles. Tests pass a fixed sequence. */
  readonly random?: () => number;
}

// A scratch vector reused every frame, so finding his head creates no garbage.
const mandoHead = new Vector3();
const mandoFeet = new Vector3();

export function createDirector(apartment: Apartment, visuals: Visuals, options: DirectorOptions = {}): Director {
  const config = visuals.characters;
  const floor = visuals.apartment.floorThickness;
  const random = options.random ?? Math.random;
  const grid = createNavGrid(apartment, visuals);
  const mando = options.mando ?? placeholderMando(visuals);
  const mandoAnimator = createMandoAnimator(mando.root, mando.clips, visuals);
  const kimi = options.kimi ?? createKimi(visuals);
  const group = new Group();
  group.name = "characters";
  group.add(mando.root, kimi.root);
  const frontDoor = apartment.furniture.frontDoor!;
  const doorHinge: FloorPoint = [frontDoor.position.x, frontDoor.position.z];

  // --- Mando ---------------------------------------------------------------
  const walker = new Walker(config.walking.outside, 0, config.walking.speed, config.walking.turnSpeed);
  let target: Target | null = null;
  /** True once he's reached `target`, turned to its facing and settled into its pose. */
  let settled = false;
  /**
   * A stop on the way to `target` (the fridge, before he eats): where, and
   * the seconds he still stands there once he arrives. Null once it's done.
   */
  let errand: { readonly spot: SpotName; left: number } | null = null;
  /** The action he was last seen at, and since when, to notice a new one. */
  let lastAction = "none";
  /** His pose right now (standing while he walks). */
  let mandoPose: Pose = "stand";
  /** How he should look now: where, what he plays, what he holds. */
  let now: MandoNow | null = null;
  /** The latest world, and the game time to show (it runs on between updates). */
  let world: WorldState | null = null;
  const clock = createDisplayClock();
  const held = createHeldProps(mando, visuals);
  const roomProps = createRoomProps(visuals);
  group.add(roomProps.group);
  /** Where his phone lies, and whether the controller is on the table, as far as he's concerned. */
  let phoneRest: PhoneRest | null = null;
  let controllerOnTable = false;
  // The furniture that answers what they do (the TV, the stove…): all off until something uses it.
  const reactions = createReactions(apartment, visuals);
  // How high his body is lifted (onto a seat, a bed): moving from `liftFrom`
  // to `liftTo` over the same time as the clips blend, so getting up or
  // lying down never jumps.
  let liftFrom = 0;
  let liftTo = 0;
  let liftSeconds = 0;

  /** Starts raising (or lowering) his body for a pose at a seat height. */
  function liftTowards(pose: Pose, seat: number): void {
    liftFrom = mando.pieces.body!.position.y;
    liftTo = liftFor(pose, seat, visuals);
    liftSeconds = 0;
  }

  /** Whether he's standing at his stop on the way. */
  const standing = (): boolean => errand !== null && walker.done;

  /** Plays the clip that goes with his action, his pose and whether he's walking. */
  function playClip(): void {
    mandoAnimator.play(clipFor(now?.clip ?? null, mandoPose, !settled && !standing(), now?.walkClip ?? "walk", visuals));
  }

  function settle(): void {
    settled = true;
    if (target === "away") {
      mando.root.visible = false;
      return;
    }
    const spot = config.spots[target!];
    mandoPose = spot.pose;
    liftTowards(spot.pose, spot.seat ?? 0);
    playClip();
  }

  /** Puts him at a target straight away (the first update). */
  function placeAt(next: Target): void {
    target = next;
    errand = null;
    if (next === "away") walker.placeAt(config.walking.outside, 0);
    else walker.placeAt(config.spots[next].at, config.spots[next].facing);
    mando.root.visible = true;
    settle();
    // Already in place: no rising onto the seat.
    liftFrom = liftTo;
  }

  /** Plans his walk to a new target, starting from wherever he is, by way of `via` if there's one. */
  function walkTo(next: Target, via: SpotName | null): void {
    let points: FloorPoint[] = [walker.position];
    if (!mando.root.visible) {
      // Coming home: he appears outside the front door.
      walker.placeAt(config.walking.outside, facingOf(config.walking.outside, doorHinge));
      points = [config.walking.outside];
      mando.root.visible = true;
    } else if (!grid.isFree(walker.position)) {
      // He's in furniture (seated, or on the step into or out of a seat):
      // get up and step out the way that seat is entered first.
      const seat = seatAround(walker.position);
      if (seat) points.push(seat);
    }
    mandoPose = "stand";
    liftTowards("stand", 0);

    const leg = via ?? next;
    const spot = leg === "away" ? null : config.spots[leg];
    const entry = spot ? (spot.from ?? spot.at) : config.walking.outside;
    points.push(...grid.route(points.at(-1)!, entry).slice(1));
    if (spot?.from) points.push(spot.at);
    const lastLeg = points.length > 1 ? facingOf(points.at(-2)!, points.at(-1)!) : walker.facing;
    walker.setRoute(points, spot ? spot.facing : lastLeg);
    target = next;
    errand = via ? { spot: via, left: config.fridge.lingerSeconds } : null;
    settled = false;
    playClip();
  }

  /**
   * The way in (`from`) of the seat he's in: the seat whose short step from
   * `from` to `at` passes nearest his position.
   */
  function seatAround(position: FloorPoint): FloorPoint | null {
    let best: FloorPoint | null = null;
    let bestDistance = Infinity;
    for (const spot of Object.values(config.spots)) {
      if (!spot.from) continue;
      const distance = distanceToLeg(position, spot.from, spot.at);
      if (distance < bestDistance) [best, bestDistance] = [spot.from, distance];
    }
    return best;
  }

  /**
   * Works out how he should look at the shown time, and acts on it: walks
   * to a new spot (the next stop of a round), plays the clip, and shows what
   * he holds and where the phone and controller are (changing once he's there).
   */
  function refresh(): void {
    if (world === null) return;
    now = mandoNow(world.mando, world.items, clock.now(elapsed * 1000), target, visuals);
    const { activity } = world.mando;
    const action = activity ? `${activity.action} ${activity.startedAt}` : "none";
    // Only an action he starts in front of us takes him by its stop on the way: a page opened in the middle finds him there.
    const started = action !== lastAction;
    const via = started ? now.via : null;
    lastAction = action;
    if (target === null) placeAt(now.target);
    // A new action also drops a stop still ahead for the one before it, even if it ends at the same spot.
    else if (now.target !== target || via || (started && errand)) walkTo(now.target, via);
    else playClip();
    held.show(settled ? now.holds : now.walkHolds);
    // Things change place once he's there: on his way to lie down the phone
    // is still in his claws, and on his way to play the controller still on
    // the table.
    phoneRest = settled ? now.phoneRest : null;
    controllerOnTable = now.controller === "table" || (!settled && now.controller === "hands");
  }

  /** Shows the phone and controller lying in the room, unless Kimi has taken them. Comes after she has moved, so neither ever shows twice. */
  function showLying(): void {
    roomProps.show({
      phoneRest: flight.taken === "phone" ? null : phoneRest,
      controllerOnTable: controllerOnTable && flight.taken !== "controller",
    });
  }

  /** Puts on what the room does for what they're doing now: the furniture's reactions and the particles. */
  function showRoom(): void {
    if (world === null || now === null) return;
    const at = kimi.root.position;
    const room = roomNow(
      world,
      now,
      { settled, mando: mando.root.visible ? walker.position : null, kimi: [at.x, at.z], kimiEffects: flight.effects, kimiRingLight: flight.ringLight },
      moods.kimi,
      visuals,
    );
    reactions.show(room.reactions);
    particles.show(room.effects);
  }

  function moveMando(seconds: number): void {
    // Nothing to do until the first update says where he is (a live world
    // takes a moment to say hello, and frames keep coming meanwhile).
    if (target === null) return;
    walker.update(seconds);
    mando.root.position.set(walker.position[0], floor, walker.position[1]);
    mando.root.rotation.y = degrees(walker.facing);
    // Settle only once he has turned to face the right way, so he never sits or lies down backwards.
    if (!settled && walker.done) {
      if (errand === null) settle();
      else {
        errand.left -= seconds;
        if (errand.left <= 0) walkTo(target, null);
      }
    }
    const { blendSeconds } = config.mando.clips;
    liftSeconds += seconds;
    const progress = blendSeconds > 0 ? Math.min(1, liftSeconds / blendSeconds) : 1;
    mando.pieces.body!.position.y = liftFrom + (liftTo - liftFrom) * progress;
    mandoAnimator.update(seconds);
    held.update();
  }

  function swingDoor(seconds: number): void {
    const { openAngle, openDistance, swingSpeed } = config.frontDoor;
    const near =
      mando.root.visible &&
      Math.hypot(walker.position[0] - doorHinge[0], walker.position[1] - doorHinge[1]) < openDistance;
    const wanted = degrees(near ? openAngle : 0);
    const most = degrees(swingSpeed) * seconds;
    const now = frontDoor.rotation.y;
    frontDoor.rotation.y = now + Math.max(-most, Math.min(most, wanted - now));
  }

  // --- Moods ---------------------------------------------------------------
  // His face and her smoke or flame. Only new turns come in (see follow-world.ts).
  const face = createMandoFace(mando);
  const particles = createParticles(
    ({ of, name }) => (of === "furniture" ? (apartment.pieces[name] ?? apartment.furniture[name]) : of === "mando" ? mando.pieces[name] : kimi.pieces[name])!,
    visuals,
    random,
  );
  group.add(particles.group);
  let moods = DEFAULT_MOODS;

  function feel(next: Moods): void {
    moods = next;
    showFace();
  }

  /** The face for his mood, unless he's lying there asleep. */
  function showFace(): void {
    face.show(settled && now?.asleep ? "asleep" : moods.mando);
  }

  // --- Kimi ----------------------------------------------------------------
  // Where she flies and what she does there: kimi-flight.ts.
  const flight = createKimiFlight(kimi, apartment, visuals, random);
  const kimiProps = createKimiProps(kimi, visuals);
  group.add(kimiProps.group);
  /** What her help has left in the room, from the latest state. */
  let left: readonly KimiThingName[] = [];
  /** Seconds since the director started, for timing how long she pays attention. */
  let elapsed = 0;
  /** Who said the last line aloud, and until when she pays attention to it. */
  let speaker: "mando" | "kimi" | null = null;
  let attentionUntil = -Infinity;

  function moveKimi(seconds: number): void {
    if (world === null) return;
    // His pieces' places in the room are only current after this; the renderer does the same each frame.
    mando.root.updateMatrixWorld(true);
    mando.pieces.head!.localToWorld(mandoHead.set(0, config.mando.headMiddle, 0));
    mando.pieces.body!.getWorldPosition(mandoFeet);
    flight.update(seconds, {
      world,
      time: clock.now(elapsed * 1000),
      mando: { home: world.mando.location !== "away", inSight: mando.root.visible, head: mandoHead, feet: mandoFeet, pose: mandoPose, facing: walker.facing, onCouch: now?.target === "couchLie" },
      lying: { phone: phoneRest !== null, controller: controllerOnTable },
      speaker: elapsed < attentionUntil && mando.root.visible ? speaker : null,
    });
    kimiProps.show({ holds: flight.holds, things: new Set([...left, ...flight.things]) });
    kimiProps.update();
  }

  return {
    group,
    mando,
    kimi,
    frontDoor,
    get mandoClip() {
      return mandoAnimator.playing;
    },
    get moods() {
      return moods;
    },
    catchUp(entries) {
      feel(nextMoods(DEFAULT_MOODS, entries));
    },
    apply(update) {
      const { state, log } = update;
      // A line said aloud (not written or unheard) catches her attention.
      for (const entry of log) {
        if (entry.kind === "mind" && entry.mind.words === "aloud") {
          speaker = entry.mind.who;
          attentionUntil = elapsed + config.kimi.motion.listen.seconds;
        }
      }
      feel(nextMoods(moods, log));
      world = state;
      clock.receive(update, elapsed * 1000);
      // A new spot, or the same place with a new action (he starts talking to Kimi from the couch).
      refresh();
      moveMando(0);
      showFace();
      left = thingsLeft(state, visuals);
      moveKimi(0);
      showLying();
    },
    tick(seconds) {
      elapsed += seconds;
      refresh();
      moveMando(seconds);
      showFace();
      swingDoor(seconds);
      moveKimi(seconds);
      showLying();
      showRoom();
      reactions.update(seconds);
      particles.update(seconds);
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
