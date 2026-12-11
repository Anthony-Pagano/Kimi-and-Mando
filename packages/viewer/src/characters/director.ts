// Moves Mando and Kimi to match the world. Each update says where Mando is
// and what each of them is doing; the director picks the spot that goes with
// it and walks (or flies) them there, a frame at a time. It never decides
// what they do. Kimi's wandering while he's away is only for show.

import type { WorldState } from "@kimi-mando/shared";
import { Box3, Group, Vector3, type Object3D } from "three";
import { degrees, type ClipName, type FloorPoint, type Pose, type SpotName, type Visuals } from "../config/visuals";
import { createDisplayClock } from "../data/display-clock";
import type { LogEntry, WorldUpdate } from "../data/feed";
import type { Apartment } from "../scene/apartment";
import { createParticles } from "../scene/particles";
import { createReactions } from "../scene/reactions";
import { createKimiAnimator } from "./kimi-motion";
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
import { facingAlong, facingOf, turnTowards, Walker } from "./walker";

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

/** Where Kimi is heading: beside Mando, to a spot, or wandering. */
type KimiAim = { readonly kind: "mando" } | { readonly kind: "spot"; readonly at: FloorPoint } | { readonly kind: "wander" };

// Scratch vectors reused every frame, so moving Kimi creates no garbage.
const goal = new Vector3();
const gap = new Vector3();
const offset = new Vector3();
const mandoHead = new Vector3();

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
    roomProps.show({
      phoneRest: settled ? now.phoneRest : null,
      controllerOnTable: now.controller === "table" || (!settled && now.controller === "hands"),
    });
  }

  /** Puts on what the room does for what they're doing now: the furniture's reactions and the particles. */
  function showRoom(): void {
    if (world === null || now === null) return;
    const at = kimi.root.position;
    const room = roomNow(
      world,
      now,
      { settled, mando: mando.root.visible ? walker.position : null, kimi: [at.x, at.z] },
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
  let aim: KimiAim = { kind: "mando" };
  const kimiAnimator = createKimiAnimator(kimi, visuals);
  /** Seconds since the director started, for timing how long she pays attention. */
  let elapsed = 0;
  /** Who said the last line aloud, and until when she pays attention to it. */
  let speaker: "mando" | "kimi" | null = null;
  let attentionUntil = -Infinity;
  let kimiFacing = 0;
  let kimiPlaced = false;
  let wanderPoint: Vector3 | null = null;
  let wanderWait = 0;
  /** Furniture too tall to fly over: wander points inside these are skipped (she'd be inside the fridge). */
  apartment.group.updateMatrixWorld(true);
  const tallFurniture = Object.values(apartment.furniture)
    .map((piece) => new Box3().setFromObject(piece))
    .filter((box) => box.max.y > floor + config.kimi.flyHeight);

  function aimFor(state: WorldState): KimiAim {
    const action = state.kimi.activity?.action;
    // An action with no entry in the table (a new one) keeps her with Mando.
    const where = (action === undefined ? undefined : config.kimi.looks[action]?.where) ?? "mando";
    if (where === "wander") return { kind: "wander" };
    if (where === "mando") return state.mando.location === "away" ? { kind: "wander" } : { kind: "mando" };
    return { kind: "spot", at: config.kimiSpots[where].at };
  }

  /**
   * A random point to fly to: in a random room, away from its edges, at
   * flying height, and not inside furniture taller than that.
   */
  function pickWanderPoint(): Vector3 {
    const rooms = Object.values(visuals.apartment.rooms);
    const margin = config.kimi.wanderMargin;
    const between = (range: readonly [number, number]): number =>
      range[0] + margin + random() * (range[1] - range[0] - 2 * margin);
    let point = new Vector3();
    for (let attempt = 0; attempt < config.kimi.wanderTries; attempt++) {
      const room = rooms[Math.min(rooms.length - 1, Math.floor(random() * rooms.length))]!;
      point = new Vector3(between(room.x), floor + config.kimi.flyHeight, between(room.z));
      if (!tallFurniture.some((box) => box.containsPoint(point))) break;
    }
    return point;
  }

  /** Where she wants to be this frame (written into the scratch vector `goal`). */
  function kimiGoal(): Vector3 {
    if (aim.kind === "mando") {
      // His pieces' world positions are only current after this; the renderer does the same each frame.
      mando.root.updateMatrixWorld(true);
      mando.pieces.head!.localToWorld(goal.set(0, config.mando.headMiddle, 0));
      const { distance, direction, up } = config.kimi.beside;
      goal.addScaledVector(offset.set(...direction).normalize(), distance);
      goal.y += up[mandoPose];
      return goal;
    }
    if (aim.kind === "spot") return goal.set(aim.at[0], floor + config.kimi.flyHeight, aim.at[1]);
    wanderPoint ??= pickWanderPoint();
    return goal.copy(wanderPoint);
  }

  function moveKimi(seconds: number): void {
    const { speed, catchUp, turnSpeed, arriveDistance, wanderPause } = config.kimi;
    kimiGoal();
    const position = kimi.root.position;
    gap.subVectors(goal, position);
    const distance = gap.length();
    // Fast when far, easing in as she arrives, never above her top speed.
    const step = Math.min(distance, Math.min(speed, distance * catchUp) * seconds);
    if (distance > 0) position.addScaledVector(gap, step / distance);

    // Paying attention to a line said aloud: she looks at Mando's head (if he's home).
    const attending = elapsed < attentionUntil && mando.root.visible;
    if (attending) {
      mando.root.updateMatrixWorld(true);
      mando.pieces.head!.getWorldPosition(mandoHead);
    }

    // Which way she wants to face: where she's flying; else towards Mando
    // while she's paying attention; else the way he faces beside him; else as she is.
    let wanted = kimiFacing;
    if (Math.hypot(gap.x, gap.z) > arriveDistance) wanted = facingAlong(gap.x, gap.z);
    else if (attending) wanted = facingAlong(mandoHead.x - position.x, mandoHead.z - position.z);
    else if (aim.kind === "mando") wanted = walker.facing;
    kimiFacing = turnTowards(kimiFacing, wanted, turnSpeed * seconds);
    kimi.root.rotation.y = degrees(kimiFacing);
    kimiAnimator.update(seconds, {
      speed: seconds > 0 ? step / seconds : 0,
      lookAt: attending ? mandoHead : null,
      speaker: attending ? speaker : null,
    });

    if (aim.kind === "wander" && distance - step < arriveDistance) {
      wanderWait -= seconds;
      if (wanderWait <= 0) {
        wanderPoint = pickWanderPoint();
        wanderWait = wanderPause[0] + random() * (wanderPause[1] - wanderPause[0]);
      }
    }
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

      const nextAim = aimFor(state);
      if (nextAim.kind !== "wander") wanderPoint = null;
      // Starting to wander: no leftover pause from last time.
      if (nextAim.kind === "wander" && aim.kind !== "wander") wanderWait = 0;
      aim = nextAim;
      if (!kimiPlaced) {
        kimi.root.position.copy(kimiGoal());
        kimiPlaced = true;
      }
    },
    tick(seconds) {
      elapsed += seconds;
      refresh();
      moveMando(seconds);
      showFace();
      swingDoor(seconds);
      if (kimiPlaced) moveKimi(seconds);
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
