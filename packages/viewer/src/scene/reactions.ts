// The furniture answering what they do: the TV lights up, the burner glows,
// the fridge opens, clean plates pile up. Each reaction in the config names
// the furniture's pieces it switches on; a piece knows what being on means
// for it (see `FurniturePiece`). What is on, and how far, is decided
// elsewhere (characters/room-now.ts); this only makes it so.

import { Mesh, PointLight, type MeshStandardMaterial, type Object3D } from "three";
import { degrees, type FurniturePiece, type ReactionName, type Visuals } from "../config/visuals";
import type { Apartment } from "./apartment";

/** How far each reaction is on: 0 (or left out) is off, 1 is fully on. */
export type ReactionAmounts = Readonly<Partial<Record<ReactionName, number>>>;

export interface Reactions {
  /** Puts exactly these reactions on, by these amounts; the rest go off. */
  show(amounts: ReactionAmounts): void;
  /** Moves lights and doors on towards where they should be (call every frame). */
  update(seconds: number): void;
}

/** One switchable piece, and how far it's on now and should be. */
interface Switchable {
  readonly spec: FurniturePiece;
  readonly object: Object3D;
  /** The materials of its parts that glow. */
  readonly glowing: readonly MeshStandardMaterial[];
  readonly light: PointLight | null;
  /** How far it should be on. */
  wanted: number;
  /** How brightly it's lit now, on its way to `wanted`. */
  lit: number;
}

/** Moves `from` towards `to` by at most `most`. */
const towards = (from: number, to: number, most: number): number => from + Math.max(-most, Math.min(most, to - from));

export function createReactions(apartment: Apartment, visuals: Visuals): Reactions {
  const switchables = new Map<string, Switchable>();
  for (const furniture of visuals.apartment.furniture) {
    for (const spec of furniture.pieces ?? []) {
      const name = `${furniture.name}.${spec.name}`;
      const object = apartment.pieces[name]!;
      const glowing: MeshStandardMaterial[] = [];
      let light: PointLight | null = null;
      object.traverse((each) => {
        if (each instanceof PointLight) light = each;
        if (!(each instanceof Mesh)) return;
        const material = each.material as MeshStandardMaterial;
        if (material.emissive.getHex() !== 0) glowing.push(material);
      });
      switchables.set(name, { spec, object, glowing, light, wanted: 0, lit: 0 });
    }
  }

  /** Puts a piece's light and glow at the strength it's lit to now. */
  function shine({ spec, glowing, light, lit }: Switchable): void {
    for (const material of glowing) material.emissiveIntensity = visuals.glowIntensity * lit;
    if (light && spec.light) light.intensity = spec.light.intensity * lit;
  }

  function set(piece: Switchable, amount: number): void {
    piece.wanted = amount;
    const { spec, object } = piece;
    if (spec.on === "show" || spec.on === "grow") object.visible = amount > 0;
    if (spec.on === "grow") {
      const shown = Math.ceil(amount * object.children.length);
      object.children.forEach((part, index) => (part.visible = index < shown));
    }
  }

  for (const piece of switchables.values()) {
    set(piece, 0);
    shine(piece);
  }

  return {
    show(amounts) {
      const wanted = new Map<string, number>();
      for (const [name, amount] of Object.entries(amounts)) {
        for (const piece of visuals.reactions[name as ReactionName].pieces) {
          // Two reactions on one piece: the stronger wins.
          wanted.set(piece, Math.max(wanted.get(piece) ?? 0, amount));
        }
      }
      for (const [name, piece] of switchables) set(piece, wanted.get(name) ?? 0);
    },
    update(seconds) {
      const { fadeSeconds, swingSpeed } = visuals.reactionMotion;
      for (const piece of switchables.values()) {
        piece.lit = fadeSeconds > 0 ? towards(piece.lit, piece.wanted, seconds / fadeSeconds) : piece.wanted;
        shine(piece);
        if (piece.spec.on === "hinge") {
          const open = degrees(piece.spec.openAngle ?? 0) * piece.wanted;
          piece.object.rotation.y = towards(piece.object.rotation.y, open, degrees(swingSpeed) * seconds);
        }
      }
    },
  };
}
