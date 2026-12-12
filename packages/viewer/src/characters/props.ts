// The things Mando holds while he does something (a spatula, the controller,
// a box), and the phone and controller lying in the room when nobody holds
// them. All are rounded parts from the config, built once and shown or
// hidden: what shows is decided elsewhere (look-now.ts), from the world.

import { Euler, Group, MathUtils, Mesh, Quaternion, Vector3, type MeshStandardMaterial, type Object3D } from "three";
import { degrees, PROP_NAMES, type ClipName, type PhoneRest, type PropHold, type Sending, type Vec3, type Visuals } from "../config/visuals";
import { buildGroup } from "../scene/shapes";
import type { CharacterModel } from "./models";

/** The three places on him that props hang from, named the same in both models. */
export const GRIPS = ["gripRight", "gripLeft", "gripFront"] as const;

/** The grip for each way of holding something. */
const GRIP_FOR: Readonly<Record<PropHold["hand"], (typeof GRIPS)[number]>> = {
  right: "gripRight",
  left: "gripLeft",
  front: "gripFront",
};

/** How far through something that lasts from `from` to `to` it is at `seconds`: 0 before, 1 after, and gently in between. */
const through = ([from, to]: readonly [number, number], seconds: number): number => MathUtils.smoothstep(seconds, from, to);

/** The smallest a thing is drawn, as a share of its size: nothing can be drawn at no size at all. */
const SMALLEST = 1e-3;

/**
 * Puts what's on the screen of the phone he posts with as it is at a moment
 * of his clip (null: sent, and the bar full): the card in the middle, on its
 * way up over the top edge, or growing back; and how full the bar is. Only
 * the part of the card still on the screen is there, so it's drawn flatter at
 * the edge.
 */
function showSending(phone: Object3D, { away, fills, fillsTo = 1, back, screen, card: half }: Sending, seconds: number | null): void {
  const [card, fill] = [phone.getObjectByName("card")!, phone.getObjectByName("fill")!];
  const coming = seconds === null ? 0 : through(back, seconds);
  const middle = coming > 0 ? 0 : (seconds === null ? 1 : through(away, seconds)) * (screen + half);
  const [bottom, top] = [middle - half, Math.min(middle + half, screen)];
  card.visible = top - bottom > SMALLEST;
  card.position.y = (bottom + top) / 2;
  card.scale.set(coming > 0 ? coming : 1, coming > 0 ? coming : Math.max(SMALLEST, (top - bottom) / (2 * half)), 1);
  fill.scale.x = Math.max(SMALLEST, fillsTo * (seconds === null ? 1 : through(fills, seconds)));
}

/** No distance from the grip, and no turn: how a thing is held if its hold says nothing else. */
const AT_GRIP: Vec3 = [0, 0, 0];

export interface HeldProps {
  /** Shows exactly these props, each in its hand; the rest go. They grow and shrink as they come and go, all but the first ones he's ever given, and those swapped `atOnce`. */
  show(holds: readonly PropHold[], atOnce?: boolean): void;
  /** Empties his hands at once. What he's given next is there at once too, like the first ones. */
  startOver(): void;
  /**
   * Puts what he holds the way its hold says. Upright and facing the way he
   * faces, however his hand is turned, so a plate never tips; then turned
   * and moved from the grip as the hold asks. One that leans goes with his
   * body instead, and one with a height keeps to it. Call it every frame, with the seconds since the last one,
   * after his clip has moved him. `at` is where he is in which clip: what's
   * on his screen goes by it (left out: it stays as it is at the start).
   */
  update(seconds: number, at?: { readonly playing: ClipName | null; readonly seconds: number }): void;
}

/**
 * Every prop in every grip, built once and hidden. Each is named "prop:" +
 * its name, so it can be found (and told apart from his own pieces).
 */
export function createHeldProps(mando: CharacterModel, visuals: Visuals): HeldProps {
  const { propSeconds } = visuals.characters.mando;
  const built = new Map<string, Object3D>();
  /** The materials of each thing's glowing parts. */
  const glowing = new Map<Object3D, MeshStandardMaterial[]>();
  /** How each thing showing is held, with its turn worked out once, and how big it is now: from 0 to 1, its full size. */
  const showing = new Map<Object3D, { hold: PropHold; turn: Quaternion; size: number; leaving: boolean }>();
  for (const grip of GRIPS) {
    const anchor = mando.pieces[grip];
    if (!anchor) throw new Error(`Mando has no ${grip} to hold things with`);
    for (const name of PROP_NAMES) {
      const prop = new Group();
      prop.name = `prop:${name}`;
      prop.add(buildGroup(visuals.props[name], {}, visuals));
      const glows: MeshStandardMaterial[] = [];
      prop.traverse((part) => {
        if (part instanceof Mesh && part.material.emissive.getHex() !== 0) glows.push(part.material);
      });
      glowing.set(prop, glows);
      prop.visible = false;
      anchor.add(prop);
      built.set(`${name}@${grip}`, prop);
    }
  }
  let shown: readonly PropHold[] | null = null;
  const floor = visuals.apartment.floorThickness;
  // Scratch values reused every frame.
  const place = new Vector3();
  const handTurn = new Quaternion();
  const bodyTurn = new Quaternion();
  return {
    startOver() {
      for (const prop of showing.keys()) prop.visible = false;
      showing.clear();
      shown = null;
    },
    update(seconds, at) {
      const step = propSeconds > 0 ? seconds / propSeconds : 1;
      for (const [prop, each] of showing) {
        each.size = Math.max(0, Math.min(1, each.size + (each.leaving ? -step : step)));
        if (each.leaving && each.size === 0) {
          prop.visible = false;
          showing.delete(prop);
          continue;
        }
        prop.scale.setScalar(Math.max(SMALLEST, each.size));
        const { hold, turn } = each;
        if (hold.sends) showSending(prop, hold.sends, !at ? 0 : at.playing === hold.sends.clip ? at.seconds : null);
        if (hold.leans) prop.quaternion.identity();
        else {
          mando.root.getWorldQuaternion(bodyTurn);
          prop.parent!.getWorldQuaternion(handTurn);
          // Undo the hand's turn, then face the way his body does.
          prop.quaternion.copy(handTurn.invert()).multiply(bodyTurn);
        }
        prop.position.set(...(hold.at ?? AT_GRIP)).applyQuaternion(prop.quaternion);
        if (hold.height !== undefined) {
          prop.parent!.localToWorld(place.copy(prop.position)).y = floor + hold.height;
          prop.position.copy(prop.parent!.worldToLocal(place));
        }
        prop.quaternion.multiply(turn);
      }
    },
    show(holds, atOnce = false) {
      // Asked every frame, mostly for the same things.
      if (shown?.length === holds.length && holds.every((hold, index) => hold === shown![index])) return;
      const whole = shown === null || atOnce;
      shown = holds;
      for (const each of showing.values()) each.leaving = true;
      for (const hold of holds) {
        const prop = built.get(`${hold.prop}@${GRIP_FOR[hold.hand]}`)!;
        prop.visible = true;
        for (const material of glowing.get(prop)!) material.emissive.set(hold.glow ?? "#000000");
        if (hold.shows) for (const chart of ["rising", "falling"] as const) prop.getObjectByName(chart)!.visible = chart === hold.shows;
        const [x, y, z] = hold.turn ?? AT_GRIP;
        const turn = new Quaternion().setFromEuler(new Euler(degrees(x), degrees(y), degrees(z)));
        // Still there, only held another way: it keeps its size.
        showing.set(prop, { hold, turn, size: showing.get(prop)?.size ?? (whole ? 1 : 0), leaving: false });
      }
      if (!atOnce) return;
      for (const [prop, each] of showing) {
        each.size = each.leaving ? 0 : 1;
        prop.visible = !each.leaving;
        if (each.leaving) showing.delete(prop);
      }
    },
  };
}

export interface RoomProps {
  /** Add this to the scene. */
  readonly group: Group;
  /** Shows the phone on its rest (or nowhere, for null), the controller on the coffee table or not, and his clothes on the bathroom floor or not. */
  show(now: { readonly phoneRest: PhoneRest | null; readonly controllerOnTable: boolean; readonly clothesOff?: boolean }): void;
}

/** The phone (on the nightstand or the couch's arm) and the controller (on the coffee table), when nobody holds them, and his clothes while he showers. */
export function createRoomProps(visuals: Visuals): RoomProps {
  const group = new Group();
  group.name = "roomProps";
  const floor = visuals.apartment.floorThickness;
  const place = (name: string, shape: Object3D, spot: keyof Visuals["propSpots"]): Object3D => {
    const { at, turn } = visuals.propSpots[spot];
    shape.name = name;
    shape.position.set(at[0], at[1] + floor, at[2]);
    shape.rotation.set(degrees(turn[0]), degrees(turn[1]), degrees(turn[2]));
    shape.visible = false;
    group.add(shape);
    return shape;
  };
  // His phone, lying flat.
  const phoneShape = (): Object3D => buildGroup(visuals.characters.mando.phoneLying, {}, visuals);
  const controller = place("controllerOnTable", buildGroup(visuals.props.controller, {}, visuals), "coffeeTable");
  const onNightstand = place("phoneOnNightstand", phoneShape(), "nightstand");
  const onCouchArm = place("phoneOnCouchArm", phoneShape(), "couchArm");
  const clothes = place("clothesOnFloor", buildGroup(visuals.characters.mando.clothesOff, {}, visuals), "bathroomFloor");
  return {
    group,
    show({ phoneRest, controllerOnTable, clothesOff = false }) {
      clothes.visible = clothesOff;
      controller.visible = controllerOnTable;
      onNightstand.visible = phoneRest === "nightstand";
      onCouchArm.visible = phoneRest === "couchArm";
    },
  };
}
