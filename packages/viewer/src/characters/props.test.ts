// The things Mando holds, and the phone and controller lying in the room.

import { AnimationMixer, Box3, Mesh, Quaternion, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { PROP_NAMES, VISUALS, type PropHold } from "../config/visuals";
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
      { prop: "plate", hand: "left" },
      { prop: "sponge", hand: "right" },
    ]);
    expect(showing(mando.root)).toEqual(["plate@gripLeft", "sponge@gripRight"]);
    held.show([{ prop: "box", hand: "front" }]);
    held.update(1);
    expect(showing(mando.root)).toEqual(["box@gripFront"]);
    held.show([]);
    held.update(1);
    expect(showing(mando.root)).toEqual([]);
  });

  it("grows what comes into his hands, and shrinks what leaves them, all but what he has from the start", () => {
    const { propSeconds } = VISUALS.characters.mando;
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    const sizeOf = (prop: string, grip: string): number => {
      const each = mando.pieces[grip]!.getObjectByName(`prop:${prop}`)!;
      return each.visible ? each.scale.x : 0;
    };
    held.show([{ prop: "phone", hand: "right" }]);
    held.update(0);
    expect(sizeOf("phone", "gripRight")).toBe(1);
    held.show([{ prop: "box", hand: "front" }]);
    held.update(propSeconds / 2);
    expect(sizeOf("phone", "gripRight")).toBeCloseTo(0.5);
    expect(sizeOf("box", "gripFront")).toBeCloseTo(0.5);
    held.update(propSeconds / 2);
    expect(sizeOf("phone", "gripRight")).toBe(0);
    expect(sizeOf("box", "gripFront")).toBe(1);
    // Held another way in the same hand, it's the same thing: it doesn't blink.
    held.show([{ prop: "box", hand: "front", leans: true }]);
    held.update(0);
    expect(sizeOf("box", "gripFront")).toBe(1);
  });

  it("shines his phone's screen in the colour its hold says, and leaves it dark when it says none", () => {
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    const shine = (): string[] => {
      const colours: string[] = [];
      mando.pieces.gripRight!.getObjectByName("prop:phone")!.traverse((each) => {
        if (each instanceof Mesh && each.material.emissive.getHex() !== 0) colours.push(`#${each.material.emissive.getHexString()}`);
      });
      return colours;
    };
    held.show([{ prop: "phone", hand: "right", glow: "#4fc47a" }]);
    expect(shine()).toEqual(["#4fc47a"]);
    held.show([{ prop: "phone", hand: "right" }]);
    expect(shine()).toEqual([]);
  });

  it("sends the card on the screen up and off at its moment of the clip, fills the bar behind it, and then brings the card back", () => {
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    const hold = VISUALS.characters.mando.looks.postContent.phone!;
    const { clip, away, fills, back, screen, card: half } = hold.sends!;
    held.show([hold]);
    const phone = mando.pieces.gripRight!.getObjectByName("prop:phonePost")!;
    const [card, fill] = ["card", "fill"].map((name) => phone.getObjectByName(name)!) as [Object3D, Object3D];
    const at = (seconds: number, playing: typeof clip | "cheer" = clip): void => held.update(0, { playing, seconds });
    at(0);
    expect([card.visible, card.position.y, card.scale.y]).toEqual([true, 0, 1]);
    expect(fill.scale.x).toBeLessThan(0.01);
    // Up it goes, never past the edge of the screen.
    let last = 0;
    for (let share = 0.1; share < 0.95; share += 0.1) {
      at(away[0] + (away[1] - away[0]) * share);
      if (!card.visible) continue;
      expect(card.position.y).toBeGreaterThan(last);
      expect(card.position.y + half * card.scale.y).toBeLessThanOrEqual(screen + 1e-6);
      last = card.position.y;
    }
    at(away[1]);
    expect(card.visible).toBe(false);
    expect(fill.scale.x).toBeLessThan(0.01);
    at((fills[0] + fills[1]) / 2);
    expect(fill.scale.x).toBeCloseTo(0.5);
    at(back[0]);
    expect([card.visible, fill.scale.x]).toEqual([false, 1]);
    at(back[1]);
    expect([card.visible, card.position.y, card.scale.x, card.scale.y]).toEqual([true, 0, 1, 1]);
    // Cheering at the news, it has long been sent.
    at(0.2, "cheer");
    expect([card.visible, fill.scale.x]).toEqual([false, 1]);
  });

  it("stops the bar short in his gags, where nothing has been posted yet", () => {
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    for (const name of ["postPress", "holdsBreath"] as const) {
      const gag = VISUALS.gags.mandoHome[name]!;
      const hold = gag.holds!.find(({ sends }) => sends)!;
      held.show([hold], true);
      held.update(0, { playing: gag.clip, seconds: hold.sends!.fills[1] });
      const fill = mando.pieces.gripRight!.getObjectByName("prop:phonePost")!.getObjectByName("fill")!;
      expect(fill.scale.x, name).toBeGreaterThan(0.3);
      expect(fill.scale.x, name).toBeLessThan(0.9);
    }
  });

  it("shows his followers as green bars going up, or as red ones going down, on the same phone", () => {
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    /** The bars showing, from left to right: how tall, and what colour. */
    const bars = (hold: PropHold): { heights: number[]; red: boolean[] } => {
      held.show([hold]);
      const found: { x: number; height: number; red: boolean }[] = [];
      const prop = mando.pieces.gripRight!.getObjectByName("prop:phoneChart")!;
      prop.traverseVisible((each) => {
        if (!(each instanceof Mesh) || each.parent!.parent === prop) return;
        each.geometry.computeBoundingBox();
        found.push({ x: each.position.x, height: each.geometry.boundingBox!.getSize(new Vector3()).y, red: each.material.color.r > each.material.color.g });
      });
      found.sort((a, b) => a.x - b.x);
      return { heights: found.map(({ height }) => height), red: found.map(({ red }) => red) };
    };
    const rising = bars(VISUALS.characters.mando.looks.checkFollowerStats.phone!);
    const falling = bars(VISUALS.popReactions.lost.phone!);
    for (const { heights } of [rising, falling]) {
      expect(heights).toHaveLength(4);
      // No two bars look the same height.
      const sorted = [...heights].sort((a, b) => a - b);
      for (const bar of [1, 2, 3]) expect(sorted[bar]! - sorted[bar - 1]!).toBeGreaterThan(0.01);
    }
    expect(rising.red).toEqual([false, false, false, false]);
    expect(falling.red).toEqual([true, true, true, true]);
    // Up from first to last by a lot, or down at every bar.
    expect(rising.heights[3]).toBe(Math.max(...rising.heights));
    expect(rising.heights[0]).toBe(Math.min(...rising.heights));
    for (const bar of [1, 2, 3]) expect(falling.heights[bar]).toBeLessThan(falling.heights[bar - 1]!);
    // And green again the next time he looks.
    expect(bars(VISUALS.characters.mando.looks.checkFollowerStats.phone!).red).toEqual([false, false, false, false]);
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
  it("is turned and moved from the grip as its hold says, and one that leans goes with his body", () => {
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    mando.root.updateMatrixWorld(true);
    held.show([
      { prop: "spatula", hand: "right", turn: [90, 0, 0], at: [0, 0.2, 0] },
      { prop: "box", hand: "front", leans: true },
    ]);
    const find = (name: string): Object3D => {
      let shown: Object3D | null = null;
      mando.root.traverse((each) => {
        if (each.name === name && each.visible) shown = each;
      });
      return shown!;
    };
    mando.pieces.body!.rotation.x = -0.3;
    mando.root.updateMatrixWorld(true);
    held.update(1);
    mando.root.updateMatrixWorld(true);
    const up = new Vector3(0, 1, 0);
    // Its own up now points forward, and it's 20 cm straight above the grip, though he leans back.
    expect(up.clone().applyQuaternion(find("prop:spatula").getWorldQuaternion(new Quaternion())).z).toBeCloseTo(1);
    const lifted = find("prop:spatula").getWorldPosition(new Vector3()).sub(mando.pieces.gripRight!.getWorldPosition(new Vector3()));
    expect(lifted.distanceTo(new Vector3(0, 0.2, 0))).toBeLessThan(0.001);
    expect(up.applyQuaternion(find("prop:box").getWorldQuaternion(new Quaternion())).z).toBeCloseTo(Math.sin(-0.3));
  });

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
      held.update(1);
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

  it("keeps the mop he carries just off the floor, its pole through his claws, however his arm swings", () => {
    const mando = placeholderMando(VISUALS);
    const held = createHeldProps(mando, VISUALS);
    mando.root.position.set(1, VISUALS.apartment.floorThickness, 2);
    const mixer = new AnimationMixer(mando.root);
    mixer.clipAction(mando.clips.find((clip) => clip.name === "walk")!).play();
    const route = VISUALS.characters.mando.looks.deepClean.where;
    if (typeof route !== "object" || !("route" in route)) throw new Error("he cleans in a round");
    held.show(route.route[1]!.walkHolds!);
    const grip = new Vector3();
    for (let step = 0; step < 8; step++) {
      mixer.update(0.1);
      mando.root.updateMatrixWorld(true);
      held.update(1);
      mando.root.updateMatrixWorld(true);
      const mop = mando.pieces.gripRight!.children.find((each) => each.name === "prop:mopUpright")!;
      const { min } = new Box3().setFromObject(mop);
      expect(min.y - VISUALS.apartment.floorThickness, `at step ${step}`).toBeCloseTo(0.02);
      mando.pieces.gripRight!.getWorldPosition(grip).sub(mop.getWorldPosition(new Vector3()));
      expect(Math.hypot(grip.x, grip.z), `at step ${step}`).toBeLessThan(1e-6);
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
