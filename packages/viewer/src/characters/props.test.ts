// The things Mando holds, and the phone and controller lying in the room.

import { AnimationMixer, Mesh, Quaternion, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { PROP_NAMES, VISUALS } from "../config/visuals";
import { placeholderMando } from "./load-mando";
import { createHeldProps, createRoomProps, GRIPS } from "./props";

/** The held props showing, as "prop@grip". */
function showing(model: Object3D): string[] {
  const seen: string[] = [];
  model.traverse((each) => {
    if (each.name.startsWith("prop:") && each.visible) seen.push(`${each.name.slice(5)}@${each.parent!.name}`);
  });
  return seen.sort();
}

describe("props", () => {
  it("gives every prop a shape", () => {
    for (const name of PROP_NAMES) expect(VISUALS.props[name].parts.length, name).toBeGreaterThan(0);
  });

  it("gives the placeholder the same grips as the real model", () => {
    const mando = placeholderMando(VISUALS);
    for (const grip of GRIPS) expect(mando.pieces[grip], grip).toBeDefined();
  });

  it("shows exactly the props asked for, in the hand asked for", () => {
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    expect(showing(mando.root)).toEqual([]);
    held.show([
      { prop: "sprayBottle", hand: "left" },
      { prop: "cloth", hand: "right" },
    ]);
    expect(showing(mando.root)).toEqual(["cloth@gripRight", "sprayBottle@gripLeft"]);
    held.show([{ prop: "box", hand: "front" }]);
    expect(showing(mando.root)).toEqual(["box@gripFront"]);
    held.show([]);
    expect(showing(mando.root)).toEqual([]);
  });

  it("builds props from rounded parts", () => {
    const mando = placeholderMando(VISUALS);
    createHeldProps(mando, VISUALS).show([{ prop: "controller", hand: "front" }]);
    const controller = mando.root.getObjectByName("prop:controller")!;
    let meshes = 0;
    controller.traverse((each) => {
      if (each instanceof Mesh) meshes += 1;
    });
    expect(meshes).toBe(VISUALS.props.controller.parts.length);
  });
});

describe("what he holds, as his hands move", () => {
  it("stays upright and facing the way he faces, however his hand is turned", () => {
    const mando = placeholderMando(VISUALS);
    mando.root.rotation.y = 1.1;
    const held = createHeldProps(mando, VISUALS);
    const mixer = new AnimationMixer(mando.root);
    mixer.clipAction(mando.clips.find((clip) => clip.name === "eat")!).play();
    held.show([
      { prop: "foodPlate", hand: "right" },
      { prop: "noodleCup", hand: "left" },
    ]);
    const body = mando.root.quaternion;
    for (let step = 0; step < 8; step++) {
      mixer.update(0.25);
      held.update();
      mando.root.updateMatrixWorld(true);
      for (const name of ["prop:foodPlate", "prop:noodleCup"]) {
        let shown: Object3D | null = null;
        mando.root.traverse((each) => {
          if (each.name === name && each.visible) shown = each;
        });
        expect(shown!.getWorldQuaternion(new Quaternion()).angleTo(body), `${name} at step ${step}`).toBeLessThan(0.001);
      }
    }
  });
});

describe("the phone and controller lying in the room", () => {
  const visibleNames = (group: Object3D): string[] => group.children.filter((each) => each.visible).map((each) => each.name).sort();

  it("shows the phone on its rest and the controller on the table only when asked", () => {
    const room = createRoomProps(VISUALS);
    room.show({ phoneRest: null, controllerOnTable: true });
    expect(visibleNames(room.group)).toEqual(["controllerOnTable"]);
    room.show({ phoneRest: "nightstand", controllerOnTable: false });
    expect(visibleNames(room.group)).toEqual(["phoneOnNightstand"]);
    room.show({ phoneRest: "couchArm", controllerOnTable: true });
    expect(visibleNames(room.group)).toEqual(["controllerOnTable", "phoneOnCouchArm"]);
  });

  it("puts each where the config says", () => {
    const room = createRoomProps(VISUALS);
    const phone = room.group.getObjectByName("phoneOnNightstand")!;
    const [x, y, z] = VISUALS.propSpots.nightstand.at;
    expect(phone.position.toArray()).toEqual([x, y + VISUALS.apartment.floorThickness, z]);
  });
});
