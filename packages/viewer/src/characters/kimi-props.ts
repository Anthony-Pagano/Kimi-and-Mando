// The things Kimi holds and carries, and what her work leaves in the room (a
// note on the table, her plan on the desk). All are rounded parts from the
// config, built once and shown or hidden: what shows is decided elsewhere
// (kimi-flight.ts for what she's doing, kimi-now.ts for what the state says).
// The things in one of her gags at home (a ring of smoke, a little rain cloud)
// are here too: they follow their list of moments, as the cloud's do.

import { Group, Object3D } from "three";
import { degrees, type CloudKey, type KimiActionGag, type KimiHold, type KimiHoldName, type KimiThingMoment, type KimiThingName, type Visuals } from "../config/visuals";
import { buildThing, createThingMover } from "../scene/moving-things";
import { placeShown } from "../scene/place-shown";
import { buildGroup } from "../scene/shapes";
import type { CharacterModel } from "./models";

/** The gag she's in the middle of, at what she does or home alone, and how many seconds into it. */
export interface KimiGagNow {
  readonly name: string;
  readonly seconds: number;
}

/** What each of her moments is measured from, under the names the shared mover knows. */
const MEASURED_FROM: Readonly<Record<KimiThingMoment["on"], CloudKey["on"]>> = { place: "set", her: "head", leftWing: "left", rightWing: "right" };

export interface KimiProps {
  /** What lies in the room: add this to the scene. */
  readonly group: Group;
  /** Shows exactly what she holds (or nothing, for null), and exactly these things in the room. */
  show(now: { readonly holds: KimiHoldName | null; readonly things: ReadonlySet<KimiThingName>; readonly gag?: KimiGagNow | null }): void;
  /** Keeps what she holds under her as she bobs and dips, and unrolls it or rolls it up. Call it every frame, after her motion has moved her. */
  update(seconds: number): void;
}

export function createKimiProps(kimi: CharacterModel, visuals: Visuals): KimiProps {
  const config = visuals.characters.kimi;
  const body = kimi.pieces.body!;
  const restingAt = body.position.clone();
  // What she holds hangs from her as a whole, not from her body: it stays level however she tips or stretches.
  const hands = new Group();
  hands.name = "kimiHolds";
  kimi.root.add(hands);
  const holds = new Map<KimiHoldName, Object3D>();
  /** What comes with some of them on her head. */
  const faces = new Map<KimiHoldName, Object3D>();
  let held: KimiHoldName | null = null;
  for (const [name, spec] of Object.entries(config.holds) as [KimiHoldName, KimiHold][]) {
    const shape = buildGroup(spec, {}, visuals);
    shape.visible = false;
    (spec.worn ? body : hands).add(shape);
    holds.set(name, shape);
    if (!spec.face) continue;
    const face = buildGroup({ name: `${spec.name}Face`, pivot: [0, 0, 0], parts: spec.face }, {}, visuals);
    face.visible = false;
    kimi.pieces.head!.add(face);
    faces.set(name, face);
  }

  const group = new Group();
  group.name = "kimiThings";
  const things = new Map<KimiThingName, Object3D>();
  for (const [name, { at, turn, parts }] of Object.entries(config.things) as [KimiThingName, (typeof config.things)[KimiThingName]][]) {
    const shape = buildGroup({ name, pivot: [at[0], at[1] + visuals.apartment.floorThickness, at[2]], parts }, {}, visuals);
    // Turned about the upright axis first, then tipped.
    shape.rotation.set(degrees(turn[0]), degrees(turn[1]), degrees(turn[2]), "YXZ");
    shape.visible = false;
    group.add(shape);
    things.set(name, shape);
  }

  // --- The things in her gags ---------------------------------------------------
  /** A point at the tip of one of her wings. */
  function wingTip(side: 1 | -1): Object3D {
    const tip = new Object3D();
    const [x, y, z] = config.wingTip;
    tip.position.set(side * x, y, z);
    kimi.pieces[side > 0 ? "wingLeft" : "wingRight"]!.add(tip);
    return tip;
  }
  const mover = createThingMover({ set: kimi.root, head: hands, left: wingTip(1), right: wingTip(-1) });
  const inGags = Object.entries<Pick<KimiActionGag, "things">>({ ...visuals.gags.kimi, ...visuals.gags.kimiHome }).flatMap(([gag, spec]) =>
    Object.entries(spec.things ?? {}).map(([name, { parts, keys }]) => {
      const thing = buildThing(name, parts, visuals);
      thing.visible = false;
      kimi.root.add(thing);
      return { gag, thing, keys: keys.map((key): CloudKey => ({ ...key, on: MEASURED_FROM[key.on] })) };
    }),
  );
  let gagNow: KimiGagNow | null = null;

  return {
    group,
    show(now) {
      held = now.holds;
      gagNow = now.gag ?? null;
      for (const [name, shape] of things) shape.visible = now.things.has(name);
    },
    update(seconds) {
      for (const [name, shape] of holds) {
        const { unrolls } = config.holds[name] as KimiHold;
        // How much of it is down: all or nothing, unless it unrolls.
        const before = shape.visible ? shape.scale.y : 0;
        const down = !unrolls ? Number(name === held) : name === held ? Math.min(1, before + seconds / unrolls.opens) : Math.max(0, before - seconds / unrolls.shuts);
        shape.visible = down > 0;
        if (shape.visible) shape.scale.y = down;
        const face = faces.get(name);
        if (face) face.visible = shape.visible;
      }
      hands.position.subVectors(body.position, restingAt);
      const things = inGags.filter(({ gag, thing }) => thing.visible || gag === gagNow?.name);
      if (things.length === 0) return;
      placeShown(kimi.root);
      mover.look();
      for (const { gag, thing, keys } of things) mover.put(thing, gag === gagNow?.name ? keys : undefined, gagNow?.seconds ?? 0);
    },
  };
}
