// The furniture answering what they do: the TV lights up, the burner glows,
// the fridge opens, clean plates pile up. Each reaction in the config names
// the furniture's pieces it switches on; a piece knows what being on means
// for it (see `FurniturePiece`). What is on, and how far, is decided
// elsewhere (characters/room-now.ts); this only makes it so.

import { Mesh, type MeshStandardMaterial, type Object3D, type PointLight } from "three";
import { degrees, type FurniturePiece, type PictureName, type ReactionName, type Visuals } from "../config/visuals";
import type { Apartment } from "./apartment";
import { createPicture, type Picture } from "./pictures";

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
  /** The moving picture, if it's a screen. */
  readonly picture: Picture | null;
  /** Which picture it shows (it keeps the last one while it goes dark). */
  showing: PictureName | null;
  /** When the picture was last painted, in seconds since the start. */
  paintedAt: number;
  /** How far it should be on. */
  wanted: number;
  /** How brightly it's lit now, on its way to `wanted`. */
  lit: number;
  /** How much of its size it has come to, from 0 to 1, for one that grows as it comes. */
  size: number;
  /** How long it has been on, in seconds: where it is in a breath. */
  onFor: number;
}

/** The smallest a thing is drawn, as a share of its size: nothing can be drawn at no size at all. */
const SMALLEST = 1e-3;

/** Moves `from` towards `to` by at most `most`. */
const towards = (from: number, to: number, most: number): number => from + Math.max(-most, Math.min(most, to - from));

export function createReactions(apartment: Apartment, visuals: Visuals): Reactions {
  const switchables = new Map<string, Switchable>();
  /** The pieces that are screens: those a reaction shows a picture on. */
  const screens = new Set(Object.values(visuals.reactions).flatMap((reaction) => (reaction.picture ? reaction.pieces : [])));
  /** Seconds since the start, for moving the pictures on. */
  let elapsed = 0;
  for (const furniture of visuals.apartment.furniture) {
    for (const spec of furniture.pieces ?? []) {
      const name = `${furniture.name}.${spec.name}`;
      const object = apartment.pieces[name]!;
      const glowing: MeshStandardMaterial[] = [];
      object.traverse((each) => {
        if (!(each instanceof Mesh)) return;
        const material = each.material as MeshStandardMaterial;
        if (material.emissive.getHex() !== 0) glowing.push(material);
      });
      const picture = screens.has(name) ? createPicture(visuals) : null;
      if (picture) for (const material of glowing) material.emissiveMap = picture.texture;
      switchables.set(name, { spec, object, glowing, light: apartment.lights[name] ?? null, picture, showing: null, paintedAt: -Infinity, wanted: 0, lit: 0, size: 0, onFor: 0 });
    }
  }

  /** Puts a piece's light and glow at the strength it's lit to now. */
  function shine({ spec, glowing, light, lit }: Switchable): void {
    for (const material of glowing) material.emissiveIntensity = visuals.glowIntensity * lit;
    if (!light || !spec.light) return;
    light.intensity = spec.light.intensity * lit;
    // Every light that counts slows down drawing everything, even at no
    // strength, so one that's off doesn't. (warm-up.ts keeps the switch smooth.)
    light.visible = lit > 0;
  }

  function set(piece: Switchable, reactionAmount: number): void {
    const { spec, object } = piece;
    const amount = reactionAmount >= (spec.from ?? 0) ? reactionAmount : 0;
    piece.wanted = amount;
    // One that shrinks away as it goes is hidden once it's gone.
    if (spec.on === "show" || spec.on === "grow") object.visible = amount > 0 || (spec.comes !== undefined && piece.size > 0);
    if (spec.on === "always") object.visible = true;
    if (spec.on === "grow") {
      const shown = Math.ceil(amount * object.children.length);
      object.children.forEach((part, index) => (part.visible = index < shown));
    }
  }

  /** Moves one that grows as it comes on towards its full size, or away to nothing. */
  function growOn(piece: Switchable, seconds: number): void {
    const { spec, object } = piece;
    if (!spec.comes) return;
    const { from, along, billows = 0, goesIn = spec.comes.seconds } = spec.comes;
    const coming = piece.wanted > 0;
    piece.size = towards(piece.size, coming ? 1 : 0, seconds / (coming ? spec.comes.seconds : goesIn));
    object.visible = piece.size > 0;
    // Bigger out from one point: that point of it stays where it is.
    for (const [index, axis] of (["x", "y", "z"] as const).entries()) {
      const scale = along[index] ? Math.max(SMALLEST, piece.size) : 1;
      object.scale[axis] = scale;
      object.position[axis] = spec.pivot[index]! + from[index]! * (1 - scale);
    }
    if (coming) object.scale.y *= 1 + billows * 4 * piece.size * (1 - piece.size);
  }

  for (const piece of switchables.values()) {
    set(piece, 0);
    shine(piece);
  }

  return {
    show(amounts) {
      const wanted = new Map<string, number>();
      for (const [name, amount] of Object.entries(amounts)) {
        const { pieces, picture } = visuals.reactions[name as ReactionName];
        for (const piece of pieces) {
          // Two reactions on one piece: the stronger wins.
          if (amount <= (wanted.get(piece) ?? 0)) continue;
          wanted.set(piece, amount);
          const screen = switchables.get(piece)!;
          if (!picture || screen.showing === picture) continue;
          screen.showing = picture;
          screen.paintedAt = -Infinity; // a new picture is painted at once
        }
      }
      for (const [name, piece] of switchables) set(piece, wanted.get(name) ?? 0);
    },
    update(seconds) {
      const { fadeSeconds, swingSpeed, breath } = visuals.reactionMotion;
      elapsed += seconds;
      for (const piece of switchables.values()) {
        piece.lit = fadeSeconds > 0 ? towards(piece.lit, piece.wanted, seconds / fadeSeconds) : piece.wanted;
        shine(piece);
        if (piece.picture && piece.showing && piece.lit > 0 && elapsed - piece.paintedAt >= 1 / visuals.pictures.perSecond) {
          piece.paintedAt = elapsed;
          piece.picture.paint(piece.showing, elapsed);
          // The room is lit in the colours on the screen.
          piece.light?.color.copy(piece.picture.average);
        }
        growOn(piece, seconds);
        piece.onFor = piece.wanted > 0 ? piece.onFor + seconds : 0;
        if (piece.spec.breathes) {
          // Up and back down once a breath. It comes on as he lies down, when his breathing starts too, so they go together.
          const full = (1 - Math.cos((piece.onFor / breath.seconds) * 2 * Math.PI)) / 2;
          piece.object.traverse((each) => {
            if (each instanceof Mesh) each.morphTargetInfluences?.fill(full);
          });
        }
        if (piece.spec.on === "hinge") {
          const open = degrees(piece.spec.openAngle ?? 0) * piece.wanted;
          piece.object.rotation.y = towards(piece.object.rotation.y, open, degrees(swingSpeed) * seconds);
        }
      }
    },
  };
}
