// The furniture's switchable pieces: everything starts off, and each does
// its own thing (appear, light up, swing, pile up) when a reaction is on.

import { Box3, Mesh, PointLight, type MeshStandardMaterial, type Object3D } from "three";
import { beforeEach, describe, expect, it } from "vitest";
import { degrees, REACTION_NAMES, VISUALS, type ReactionName } from "../config/visuals";
import { createApartment, type Apartment } from "./apartment";
import { createReactions, type Reactions } from "./reactions";

let apartment: Apartment;
let reactions: Reactions;
beforeEach(() => {
  apartment = createApartment(VISUALS);
  reactions = createReactions(apartment, VISUALS);
});

/** Shows these reactions and lets any fading and swinging finish. */
function settleOn(amounts: Partial<Record<ReactionName, number>>): void {
  reactions.show(amounts);
  for (let t = 0; t < 3; t += 1 / 30) reactions.update(1 / 30);
}
const piece = (name: string): Object3D => apartment.pieces[name]!;
/** How brightly a piece's glowing parts shine (0 = dark). */
function glowOf(name: string): number {
  let most = 0;
  piece(name).traverse((each) => {
    if (!(each instanceof Mesh)) return;
    const material = each.material as MeshStandardMaterial;
    if (material.emissive.getHex() !== 0) most = Math.max(most, material.emissiveIntensity);
  });
  return most;
}
function lightOf(name: string): PointLight {
  return piece(name).children.find((each) => each instanceof PointLight) as PointLight;
}

describe("the furniture's reactions", () => {
  it("only name pieces that exist", () => {
    for (const name of REACTION_NAMES) {
      expect(VISUALS.reactions[name].pieces.length, name).toBeGreaterThan(0);
      for (const each of VISUALS.reactions[name].pieces) expect(apartment.pieces[each], `${name}: ${each}`).toBeDefined();
    }
  });

  it("are all off to begin with: hidden, dark or shut", () => {
    for (const spec of VISUALS.apartment.furniture) {
      for (const each of spec.pieces ?? []) {
        const name = `${spec.name}.${each.name}`;
        if (each.on === "show" || each.on === "grow") expect(piece(name).visible, name).toBe(false);
        if (each.on === "glow") expect(glowOf(name), name).toBe(0);
        if (each.on === "hinge") expect(piece(name).rotation.y, name).toBe(0);
        if (each.light) expect(lightOf(name).intensity, name).toBe(0);
      }
    }
  });

  it("light a glowing piece by their amount, and let it go dark again", () => {
    settleOn({ ringLight: 1 });
    const full = glowOf("ringLight.ring");
    expect(full).toBeCloseTo(VISUALS.glowIntensity);
    expect(lightOf("ringLight.ring").intensity).toBeGreaterThan(0);
    settleOn({ ringLight: 0.4 });
    expect(glowOf("ringLight.ring")).toBeCloseTo(full * 0.4);
    settleOn({});
    expect(glowOf("ringLight.ring")).toBe(0);
    expect(lightOf("ringLight.ring").intensity).toBe(0);
  });

  it("fade a light up rather than snapping it on", () => {
    reactions.show({ ringLight: 1 });
    reactions.update(1 / 60);
    expect(glowOf("ringLight.ring")).toBeGreaterThan(0);
    expect(glowOf("ringLight.ring")).toBeLessThan(VISUALS.glowIntensity / 2);
  });

  it("show and hide a piece", () => {
    settleOn({ stoveOn: 1 });
    expect(piece("stove.pan").visible).toBe(true);
    settleOn({});
    expect(piece("stove.pan").visible).toBe(false);
  });

  it("pile up a growing piece by their amount, at least one as soon as it's on", () => {
    const plates = piece("sink.cleanPlates");
    const shown = (): number => (plates.visible ? plates.children.filter((each) => each.visible).length : 0);
    const all = plates.children.length;
    reactions.show({ cleanPlates: 0.01 });
    expect(shown()).toBe(1);
    reactions.show({ cleanPlates: 0.5 });
    expect(shown()).toBe(Math.ceil(all / 2));
    reactions.show({ cleanPlates: 1 });
    expect(shown()).toBe(all);
    reactions.show({});
    expect(shown()).toBe(0);
  });

  it("swing the fridge door open at its own speed, towards the room, and shut it again", () => {
    const door = piece("fridge.door");
    const edge = (): number => new Box3().setFromObject(door).max.z;
    const shutAt = edge();
    reactions.show({ fridgeOpen: 1 });
    reactions.update(0.1);
    expect(Math.abs(door.rotation.y)).toBeCloseTo(degrees(VISUALS.reactionMotion.swingSpeed * 0.1));
    settleOn({ fridgeOpen: 1 });
    expect(edge()).toBeGreaterThan(shutAt + 0.5);
    expect(glowOf("fridge.inside")).toBeGreaterThan(0);
    settleOn({});
    expect(door.rotation.y).toBe(0);
    expect(glowOf("fridge.inside")).toBe(0);
  });

  it("use the stronger when two of them share a piece", () => {
    settleOn({ tvSoft: 0.3, tvGame: 0.8 });
    expect(glowOf("tv.screen")).toBeCloseTo(VISUALS.glowIntensity * 0.8);
  });

  it("show the TV's picture for what he does, and light the room in its colours", () => {
    const screen = piece("tv.screen").children.find((each) => each instanceof Mesh) as Mesh<never, MeshStandardMaterial>;
    const picture = (): number[] => Array.from((screen.material.emissiveMap!.image as { data: Uint8Array }).data);
    settleOn({ tvSoft: 1 });
    const soft = { picture: picture(), light: lightOf("tv.screen").color.clone() };
    settleOn({ tvGame: 1 });
    expect(picture()).not.toEqual(soft.picture);
    expect(lightOf("tv.screen").color.equals(soft.light)).toBe(false);
    // And it moves.
    const before = picture();
    reactions.update(0.2);
    expect(picture()).not.toEqual(before);
  });
});
