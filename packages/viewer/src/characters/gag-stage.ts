// What the room does for one of Mando's gags at home: the little things that
// are only there meanwhile (a noodle, a burnt pancake), the pieces of the
// furniture that are out of sight for it (the pan he has in his claws), and
// one that he knocks round. It all goes back to how it was as soon as the gag
// is over. Which gag is on, and how far in he is, is decided elsewhere
// (director.ts).

import { Group, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import { degrees, type FloorPoint, type MandoGag, type Visuals } from "../config/visuals";
import type { Apartment } from "../scene/apartment";
import { buildThing, createThingMover } from "../scene/moving-things";
import { placeShown } from "../scene/place-shown";
import type { CharacterModel } from "./models";

export interface GagStage {
  /** The things: add this to the scene. */
  readonly group: Group;
  /** Puts the furniture back as it was. Call it each frame before the furniture moves on by itself. */
  putBack(): void;
  /** Puts everything where the gag has it, `seconds` into it, with him standing (or sitting) `at` a point on the floor plan, `facing` so many degrees; null for no gag. Call it each frame, once he and the furniture have moved. */
  show(gag: MandoGag | null, seconds: number, at: FloorPoint, facing: number): void;
  /** Turns a piece of the furniture as a gag has it, `seconds` into it: his, or one of Kimi's. Call it each frame, after `putBack`. */
  turn(turns: NonNullable<MandoGag["turns"]>, seconds: number): void;
}

const UP = new Vector3(0, 1, 0);

/** How far something is turned, `seconds` into the gag: gently from each moment to the next, and not at all before the first. */
export function turnAt(keys: readonly (readonly [at: number, degrees: number])[], seconds: number): number {
  const index = keys.findLastIndex(([at]) => at <= seconds);
  if (index < 0) return 0;
  const [from, start] = keys[index]!;
  const [to, end] = keys[index + 1] ?? keys[index]!;
  return to > from ? MathUtils.lerp(start, end, MathUtils.smoothstep(seconds, from, to)) : end;
}

export function createGagStage(mando: CharacterModel, apartment: Apartment, visuals: Visuals): GagStage {
  /** The floor between his feet, turned the way he faces: the things hang in it. */
  const group = new Group();
  group.name = "gagThings";
  const furniture = (name: string): Object3D | undefined => apartment.pieces[name] ?? apartment.furniture[name];
  const things = new Map<MandoGag, ReadonlyMap<string, Object3D>>();
  for (const [name, { turns }] of Object.entries<Pick<MandoGag, "turns">>({ ...visuals.gags.mandoHome, ...visuals.gags.kimi })) {
    if (turns && !furniture(turns.piece)) throw new Error(`The gag "${name}" turns "${turns.piece}", but there's no such furniture`);
  }
  for (const [name, gag] of Object.entries(visuals.gags.mandoHome)) {
    const built = new Map<string, Object3D>();
    for (const [thing, { parts }] of Object.entries(gag.things ?? {})) {
      const shape = buildThing(`${name}:${thing}`, parts, visuals);
      shape.visible = false;
      group.add(shape);
      built.set(thing, shape);
    }
    things.set(gag, built);
    for (const piece of gag.hides ?? []) if (!apartment.pieces[piece]) throw new Error(`The gag "${name}" hides "${piece}", but no furniture has such a piece`);
  }
  const mover = createThingMover({ set: group, right: mando.pieces.gripRight!, left: mando.pieces.gripLeft!, head: mando.pieces.head! });
  let shown: MandoGag | null = null;
  /** Each piece out of sight now, and whether it was there to be seen before. */
  const hidden = new Map<Object3D, boolean>();
  /** The piece he has knocked round (or Kimi has pushed), and how it stood before. */
  let turned: Object3D | null = null;
  const stood = new Quaternion();
  const more = new Quaternion();

  function turn({ piece, keys }: NonNullable<MandoGag["turns"]>, seconds: number): void {
    if (turned) return;
    turned = furniture(piece)!;
    stood.copy(turned.quaternion);
    turned.quaternion.multiply(more.setFromAxisAngle(UP, degrees(turnAt(keys, seconds))));
  }

  return {
    group,
    turn,
    putBack() {
      for (const [piece, visible] of hidden) piece.visible = visible;
      hidden.clear();
      turned?.quaternion.copy(stood);
      turned = null;
    },
    show(gag, seconds, [x, z], facing) {
      if (shown !== gag && shown) for (const thing of things.get(shown)!.values()) thing.visible = false;
      shown = gag;
      // With nothing in it to show, nobody has to go through it each frame.
      group.visible = gag?.things !== undefined;
      if (!gag) return;
      for (const name of gag.hides ?? []) {
        const piece = apartment.pieces[name]!;
        if (!hidden.has(piece)) hidden.set(piece, piece.visible);
        piece.visible = false;
      }
      if (gag.turns) turn(gag.turns, seconds);
      if (!gag.things) return;
      group.position.set(x, visuals.apartment.floorThickness, z);
      group.rotation.y = degrees(facing);
      placeShown(group);
      placeShown(mando.root);
      mover.look();
      for (const [name, thing] of things.get(gag)!) mover.put(thing, gag.things[name]!.keys, seconds);
    },
  };
}
