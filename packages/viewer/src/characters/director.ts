// Moves Mando and Kimi to match the world. Each update says where Mando is
// and what each of them is doing; the director picks the spot that goes with
// it and walks (or flies) them there, a frame at a time. It never decides
// what they do. Kimi's wandering while he's away is only for show.

import type { WorldState } from "@kimi-mando/shared";
import { Group, Vector3, type Object3D } from "three";
import { degrees, type FloorPoint, type Pose, type Visuals } from "../config/visuals";
import type { WorldUpdate } from "../data/feed";
import type { Apartment } from "../scene/apartment";
import { createKimi, createMando, poseMando, type CharacterModel } from "./models";
import { createNavGrid } from "./nav-grid";
import { spotFor, type Target } from "./spots";
import { facingOf, turnTowards, Walker } from "./walker";

export interface Director {
  /** Both characters: add this to the scene. */
  readonly group: Group;
  readonly mando: CharacterModel;
  readonly kimi: CharacterModel;
  readonly frontDoor: Object3D;
  /** Takes in a world update: sets where each of them is heading. */
  apply(update: WorldUpdate): void;
  /** Moves everything on by `seconds` (call every frame). */
  tick(seconds: number): void;
}

/** Where Kimi is heading: beside Mando, to a spot, or wandering. */
type KimiAim = { readonly kind: "mando" } | { readonly kind: "spot"; readonly at: FloorPoint } | { readonly kind: "wander" };

const UP = new Vector3(0, 1, 0);

export function createDirector(apartment: Apartment, visuals: Visuals, random: () => number = Math.random): Director {
  const config = visuals.characters;
  const floor = visuals.apartment.floorThickness;
  const grid = createNavGrid(apartment, visuals);
  const mando = createMando(visuals);
  const kimi = createKimi(visuals);
  const group = new Group();
  group.name = "characters";
  group.add(mando.root, kimi.root);
  const frontDoor = apartment.furniture.frontDoor!;
  const doorHinge: FloorPoint = [frontDoor.position.x, frontDoor.position.z];

  // --- Mando ---------------------------------------------------------------
  const walker = new Walker(config.walking.outside, 0, config.walking.speed, config.walking.turnSpeed);
  let target: Target | null = null;
  /** True once he's reached `target` and settled into its pose. */
  let settled = false;
  /** His pose right now (standing while he walks). */
  let mandoPose: Pose = "stand";

  function settle(): void {
    settled = true;
    if (target === "away") {
      mando.root.visible = false;
      return;
    }
    const spot = config.spots[target!];
    mandoPose = spot.pose;
    poseMando(mando, spot.pose, spot.seat ?? 0, visuals);
  }

  /** Puts him at a target straight away (the first update). */
  function placeAt(next: Target): void {
    target = next;
    if (next === "away") walker.placeAt(config.walking.outside, 0);
    else walker.placeAt(config.spots[next].at, config.spots[next].facing);
    mando.root.visible = true;
    settle();
  }

  /** Plans his walk to a new target, starting from wherever he is. */
  function walkTo(next: Target): void {
    let points: FloorPoint[] = [walker.position];
    if (!mando.root.visible) {
      // Coming home: he appears outside the front door.
      walker.placeAt(config.walking.outside, facingOf(config.walking.outside, doorHinge));
      points = [config.walking.outside];
      mando.root.visible = true;
    } else if (settled && target !== "away" && target !== null) {
      // Get up and step out of the furniture first.
      const from = config.spots[target].from;
      if (from) points.push(from);
    }
    mandoPose = "stand";
    poseMando(mando, "stand", 0, visuals);

    const spot = next === "away" ? null : config.spots[next];
    const entry = spot ? (spot.from ?? spot.at) : config.walking.outside;
    points.push(...grid.route(points.at(-1)!, entry).slice(1));
    if (spot?.from) points.push(spot.at);
    const lastLeg = points.length > 1 ? facingOf(points.at(-2)!, points.at(-1)!) : walker.facing;
    walker.setRoute(points, spot ? spot.facing : lastLeg);
    target = next;
    settled = false;
  }

  function moveMando(seconds: number): void {
    walker.update(seconds);
    mando.root.position.set(walker.position[0], floor, walker.position[1]);
    mando.root.rotation.y = degrees(walker.facing);
    if (!settled && walker.arrived) settle();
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

  // --- Kimi ----------------------------------------------------------------
  let aim: KimiAim = { kind: "mando" };
  let kimiFacing = 0;
  let kimiPlaced = false;
  let wanderPoint: Vector3 | null = null;
  let wanderWait = 0;

  function aimFor(state: WorldState): KimiAim {
    const action = state.kimi.activity?.action;
    const where = action === undefined ? "mando" : config.kimiActionSpots[action];
    if (where === "wander") return { kind: "wander" };
    if (where === "mando") return state.mando.location === "away" ? { kind: "wander" } : { kind: "mando" };
    const spot = config.kimiSpots[where];
    return spot ? { kind: "spot", at: spot.at } : { kind: "mando" };
  }

  /** A random point to fly to: in a random room, away from its edges, at flying height. */
  function pickWanderPoint(): Vector3 {
    const rooms = Object.values(visuals.apartment.rooms);
    const room = rooms[Math.min(rooms.length - 1, Math.floor(random() * rooms.length))]!;
    const margin = config.kimi.wanderMargin;
    const between = (range: readonly [number, number]): number =>
      range[0] + margin + random() * (range[1] - range[0] - 2 * margin);
    return new Vector3(between(room.x), floor + config.kimi.flyHeight, between(room.z));
  }

  /** Where she wants to be this frame. */
  function kimiGoal(): Vector3 {
    if (aim.kind === "mando") {
      mando.root.updateMatrixWorld(true);
      const offset = new Vector3(...config.kimi.shoulderOffset[mandoPose]).applyAxisAngle(UP, degrees(walker.facing));
      return mando.pieces.shoulder!.getWorldPosition(new Vector3()).add(offset);
    }
    if (aim.kind === "spot") return new Vector3(aim.at[0], floor + config.kimi.flyHeight, aim.at[1]);
    wanderPoint ??= pickWanderPoint();
    return wanderPoint;
  }

  function moveKimi(seconds: number): void {
    const { speed, catchUp, turnSpeed, arriveDistance, wanderPause } = config.kimi;
    const goal = kimiGoal();
    const position = kimi.root.position;
    const gap = goal.clone().sub(position);
    const distance = gap.length();
    // Fast when far, easing in as she arrives, never above her top speed.
    const step = Math.min(distance, Math.min(speed, distance * catchUp) * seconds);
    if (distance > 0) position.addScaledVector(gap, step / distance);

    const flatGap = Math.hypot(gap.x, gap.z);
    const wanted =
      flatGap > arriveDistance ? facingOf([0, 0], [gap.x, gap.z]) : aim.kind === "mando" ? walker.facing : kimiFacing;
    kimiFacing = turnTowards(kimiFacing, wanted, turnSpeed * seconds);
    kimi.root.rotation.y = degrees(kimiFacing);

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
    apply({ state }) {
      mando.pieces.phone!.visible = state.items.phone === "withMando";
      const next = spotFor(state.mando, target, visuals);
      if (target === null) placeAt(next);
      else if (next !== target) walkTo(next);
      moveMando(0);

      const nextAim = aimFor(state);
      if (nextAim.kind !== "wander") wanderPoint = null;
      aim = nextAim;
      if (!kimiPlaced) {
        kimi.root.position.copy(kimiGoal());
        kimiPlaced = true;
      }
    },
    tick(seconds) {
      moveMando(seconds);
      swingDoor(seconds);
      if (kimiPlaced) moveKimi(seconds);
    },
  };
}
