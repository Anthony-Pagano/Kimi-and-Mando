// The things Mando holds while he does something (a spatula, the controller,
// a box), and the phone and controller lying in the room when nobody holds
// them. All are rounded parts from the config, built once and shown or
// hidden: what shows is decided elsewhere (look-now.ts), from the world.

import { Group, Quaternion, type Object3D } from "three";
import { degrees, PROP_NAMES, type PhoneRest, type PropHold, type Visuals } from "../config/visuals";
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

export interface HeldProps {
  /** Shows exactly these props, each in its hand; hides the rest. */
  show(holds: readonly PropHold[]): void;
  /**
   * Keeps what he holds upright and facing the way he faces, however his
   * hand is turned, so a plate never tips and one shape fits every clip.
   * Call it every frame, after his clip has moved him.
   */
  update(): void;
}

/**
 * Every prop in every grip, built once and hidden. Each is named "prop:" +
 * its name, so it can be found (and told apart from his own pieces).
 */
export function createHeldProps(mando: CharacterModel, visuals: Visuals): HeldProps {
  const built = new Map<string, Object3D>();
  for (const grip of GRIPS) {
    const anchor = mando.pieces[grip];
    if (!anchor) throw new Error(`Mando has no ${grip} to hold things with`);
    for (const name of PROP_NAMES) {
      const prop = new Group();
      prop.name = `prop:${name}`;
      prop.add(buildGroup(visuals.props[name], {}, visuals));
      prop.visible = false;
      anchor.add(prop);
      built.set(`${name}@${grip}`, prop);
    }
  }
  // Scratch turns reused every frame.
  const handTurn = new Quaternion();
  const bodyTurn = new Quaternion();
  return {
    update() {
      for (const prop of built.values()) {
        if (!prop.visible) continue;
        mando.root.getWorldQuaternion(bodyTurn);
        prop.parent!.getWorldQuaternion(handTurn);
        // Undo the hand's turn, then face the way his body does.
        prop.quaternion.copy(handTurn.invert()).multiply(bodyTurn);
      }
    },
    show(holds) {
      const wanted = new Set(holds.map((hold) => `${hold.prop}@${GRIP_FOR[hold.hand]}`));
      for (const [key, prop] of built) prop.visible = wanted.has(key);
    },
  };
}

export interface RoomProps {
  /** Add this to the scene. */
  readonly group: Group;
  /** Shows the phone on its rest (or nowhere, for null), and the controller on the coffee table or not. */
  show(now: { readonly phoneRest: PhoneRest | null; readonly controllerOnTable: boolean }): void;
}

/** The phone (on the nightstand or the couch's arm) and the controller (on the coffee table), when nobody holds them. */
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
  return {
    group,
    show({ phoneRest, controllerOnTable }) {
      controller.visible = controllerOnTable;
      onNightstand.visible = phoneRest === "nightstand";
      onCouchArm.visible = phoneRest === "couchArm";
    },
  };
}
