// The furniture's switchable pieces: everything starts off, and each does
// its own thing (appear, light up, swing, pile up) when a reaction is on.

import { Box3, Mesh, Vector3, type MeshStandardMaterial, type Object3D, type PointLight } from "three";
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
const lightOf = (name: string): PointLight => apartment.lights[name]!;
/** Whether three.js counts a light: it and everything it hangs off are shown. */
function counted(light: Object3D): boolean {
  for (let at: Object3D | null = light; at; at = at.parent) if (!at.visible) return false;
  return true;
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
        if (each.light) expect(counted(lightOf(name)), name).toBe(false);
      }
    }
  });

  it("leave his pillow on the bed, and put it back if a gag had it out of sight", () => {
    const pillow = piece("bed.pillow");
    reactions.show({});
    expect(pillow.visible).toBe(true);
    pillow.visible = false;
    reactions.show({});
    expect(pillow.visible).toBe(true);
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
  });

  it("count a light only while it's lit: one that's off costs no drawing time", () => {
    for (const [reaction, name] of [["ringLight", "ringLight.ring"], ["laptop", "desk.laptop"], ["tvSoft", "tv.screen"], ["stoveOn", "stove.burner"], ["fridgeOpen", "fridge.inside"]] as const) {
      settleOn({ [reaction]: 1 });
      expect(counted(lightOf(name)), name).toBe(true);
      expect(Object.values(apartment.lights).filter(counted), name).toHaveLength(1);
      settleOn({});
      expect(counted(lightOf(name)), name).toBe(false);
    }
  });

  it("shine each light where its piece is, whether or not the piece is shown", () => {
    for (const spec of VISUALS.apartment.furniture) {
      for (const each of spec.pieces ?? []) {
        if (!each.light) continue;
        const name = `${spec.name}.${each.name}`;
        apartment.group.updateMatrixWorld(true);
        const from = piece(name).localToWorld(new Vector3(...each.light.at));
        expect(lightOf(name).getWorldPosition(new Vector3()).distanceTo(from), name).toBeLessThan(1e-6);
        for (let at: Object3D | null = lightOf(name).parent; at; at = at.parent) expect(at.visible, name).toBe(true);
      }
    }
  });

  it("repaint the TV only so often: not at every frame", () => {
    const screen = piece("tv.screen").children.find((each) => each instanceof Mesh) as Mesh<never, MeshStandardMaterial>;
    settleOn({ tvGame: 1 });
    const before = screen.material.emissiveMap!.version;
    for (let frame = 0; frame < 120; frame++) reactions.update(1 / 60);
    const painted = screen.material.emissiveMap!.version - before;
    expect(painted).toBeGreaterThanOrEqual(2 * 15);
    expect(painted).toBeLessThanOrEqual(2 * 20);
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

  it("put a pot of noodles and their open cup out for instant noodles, and a pan of food for a cooked meal", () => {
    const out = (): string[] => ["stove.pan", "stove.pot", "stove.openCup"].filter((name) => piece(name).visible);
    settleOn({ stoveNoodles: 1 });
    expect(out()).toEqual(["stove.pot", "stove.openCup"]);
    expect(glowOf("stove.burner")).toBeGreaterThan(0);
    settleOn({ stoveOn: 1 });
    expect(out()).toEqual(["stove.pan"]);
    settleOn({});
    expect(out()).toEqual([]);
  });

  it("stand the open cup on the counter, beside the stove, with its lid peeled back behind it", () => {
    settleOn({ stoveNoodles: 1 });
    apartment.group.updateMatrixWorld(true);
    const boxOf = (object: Object3D): Box3 => new Box3().setFromObject(object, true);
    const [cup, , , lid, ...more] = piece("stove.openCup").children;
    expect(more).toEqual([]);
    const top = apartment.furniture.counter!.children.map(boxOf).reduce((a, b) => (b.max.x - b.min.x > a.max.x - a.min.x ? b : a));
    const stands = boxOf(cup!);
    expect(Math.abs(stands.min.y - top.max.y)).toBeLessThan(0.005);
    for (const axis of ["x", "z"] as const) {
      expect(stands.min[axis], axis).toBeGreaterThan(top.min[axis]);
      expect(stands.max[axis], axis).toBeLessThan(top.max[axis]);
    }
    // Clear of the stove itself, its first part.
    expect(stands.intersectsBox(boxOf(apartment.furniture.stove!.children[0]!))).toBe(false);
    // As wide as the cup, up above its rim, and on the side away from the audience.
    const peeled = boxOf(lid!);
    expect(peeled.max.x - peeled.min.x).toBeGreaterThan((stands.max.x - stands.min.x) * 0.9);
    expect(peeled.max.y).toBeGreaterThan(stands.max.y + 0.1);
    expect(peeled.min.y).toBeLessThan(stands.max.y + 0.01);
    expect((peeled.min.z + peeled.max.z) / 2).toBeLessThan((stands.min.z + stands.max.z) / 2);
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

  it("lay out the mess a heap at a time: exactly those whose level it has reached", () => {
    const { pieces } = VISUALS.reactions.mess;
    const shown = (): string[] => pieces.filter((name) => piece(name).visible).map((name) => name.replace(/^mess|\.heap$/g, ""));
    const heaps = ["Dishes", "Takeout", "Shirt", "Cans", "Towel", "Pizza", "Laundry", "Bag"];
    [8, 14, 20, 27, 36, 48, 62, 78].forEach((level, index) => {
      settleOn({ mess: (level - 1) / 100 });
      expect(shown(), `just under ${level}`).toEqual(heaps.slice(0, index));
      settleOn({ mess: level / 100 });
      expect(shown(), `at ${level}`).toEqual(heaps.slice(0, index + 1));
    });
    settleOn({ mess: 0.8 });
    expect(shown()).toEqual(heaps);
    settleOn({});
    expect(shown()).toEqual([]);
  });

  it("grow a heap up from where it lies, and shrink it away again", () => {
    const heap = piece("messShirt.heap");
    const { seconds } = VISUALS.apartment.furniture.find(({ name }) => name === "messShirt")!.pieces![0]!.comes!;
    reactions.show({ mess: 1 });
    reactions.update(seconds / 2);
    expect(heap.scale.x).toBeCloseTo(0.5);
    reactions.update(seconds);
    expect(heap.scale.x).toBe(1);
    reactions.show({});
    reactions.update(seconds / 2);
    expect(heap.visible).toBe(true);
    expect(heap.scale.x).toBeCloseTo(0.5);
    reactions.update(seconds);
    expect(heap.visible).toBe(false);
  });

  it("lift his blanket and let it sink again with each breath, from as it lies", () => {
    const { seconds } = VISUALS.reactionMotion.breath;
    const blanket = piece("bed.blanket");
    reactions.show({ blanket: 1 });
    expect(blanket.visible).toBe(true);
    const cloth = blanket.children[0] as Mesh;
    const highest = (): number => new Box3().setFromObject(cloth, true).max.y;
    const flat = highest();
    const breaths = [0.25, 0.25, 0.25, 0.25].map((share) => {
      reactions.update(share * seconds);
      return highest() - flat;
    });
    // Half way, all the way in, half way, and out again.
    expect(breaths[1]).toBeGreaterThan(0.05);
    expect(breaths[0]).toBeCloseTo(breaths[1]! / 2);
    expect(breaths[2]).toBeCloseTo(breaths[1]! / 2);
    expect(breaths[3]).toBeCloseTo(0);
  });

  it("slide his blanket up from the foot of the bed, and off again", () => {
    const { seconds, goesIn } = VISUALS.apartment.furniture.find(({ name }) => name === "bed")!.pieces![0]!.comes!;
    const blanket = piece("bed.blanket");
    const edges = (): { top: number; foot: number } => {
      const { min, max } = new Box3().setFromObject(blanket);
      return { top: min.z, foot: max.z };
    };
    settleOn({ blanket: 1 });
    const full = edges();
    settleOn({});
    expect(blanket.visible).toBe(false);
    reactions.show({ blanket: 1 });
    reactions.update(seconds / 2);
    expect(blanket.visible).toBe(true);
    expect(edges().foot).toBeCloseTo(full.foot);
    expect(edges().top).toBeCloseTo((full.foot + full.top) / 2, 1);
    reactions.update(seconds);
    expect(edges().top).toBeCloseTo(full.top);
    reactions.show({});
    reactions.update(goesIn! / 2);
    expect(blanket.visible).toBe(true);
    reactions.update(goesIn!);
    expect(blanket.visible).toBe(false);
  });

  it("stack his moving boxes one on the other, each growing where it stands", () => {
    settleOn({ firstBox: 1 });
    expect([piece("movingBoxes.first").visible, piece("movingBoxes.second").visible]).toEqual([true, false]);
    reactions.show({ firstBox: 1, secondBox: 1 });
    reactions.update(0.05);
    const [first, small] = ["first", "second"].map((name) => new Box3().setFromObject(piece(`movingBoxes.${name}`)));
    expect(small!.min.y).toBeCloseTo(first!.max.y);
    settleOn({ firstBox: 1, secondBox: 1 });
    const second = new Box3().setFromObject(piece("movingBoxes.second"));
    expect(second.min.y).toBeCloseTo(first!.max.y);
    expect(second.max.y).toBeGreaterThan(small!.max.y + 0.1);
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
