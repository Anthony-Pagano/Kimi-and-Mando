// The things Kimi holds and carries, and what her work leaves in the room (a
// note on the table, her plan on the desk). All are rounded parts from the
// config, built once and shown or hidden: what shows is decided elsewhere
// (kimi-flight.ts for what she's doing, kimi-now.ts for what the state says).

import { Group, type Object3D } from "three";
import { degrees, type KimiHold, type KimiHoldName, type KimiThingName, type Visuals } from "../config/visuals";
import { buildGroup } from "../scene/shapes";
import type { CharacterModel } from "./models";

export interface KimiProps {
  /** What lies in the room: add this to the scene. */
  readonly group: Group;
  /** Shows exactly what she holds (or nothing, for null), and exactly these things in the room. */
  show(now: { readonly holds: KimiHoldName | null; readonly things: ReadonlySet<KimiThingName> }): void;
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
  let held: KimiHoldName | null = null;
  for (const [name, spec] of Object.entries(config.holds) as [KimiHoldName, KimiHold][]) {
    const shape = buildGroup(spec, {}, visuals);
    shape.visible = false;
    (spec.worn ? body : hands).add(shape);
    holds.set(name, shape);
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

  return {
    group,
    show(now) {
      held = now.holds;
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
      }
      hands.position.subVectors(body.position, restingAt);
    },
  };
}
