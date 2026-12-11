// Builds the placeholder characters from the config's part groups: each group
// is a joint (a three.js Group at its pivot) holding rounded parts and
// smaller joints. Pieces are kept by name so code can move them.

import { Group, type Object3D } from "three";
import type { PartGroup, Visuals } from "../config/visuals";
import { buildGroup } from "../scene/shapes";

export interface CharacterModel {
  /** Place and turn this to move the character. Its origin is under the feet. */
  readonly root: Group;
  /** Every named piece (body, head, legs, wings…). */
  readonly pieces: Readonly<Record<string, Object3D>>;
}

function buildCharacter(name: string, spec: PartGroup, visuals: Visuals): CharacterModel {
  const pieces: Record<string, Object3D> = {};
  const root = new Group();
  root.name = name;
  root.add(buildGroup(spec, pieces, visuals));
  return { root, pieces };
}

export const createMando = (visuals: Visuals): CharacterModel =>
  buildCharacter("mando", visuals.characters.mando.model, visuals);

export const createKimi = (visuals: Visuals): CharacterModel =>
  buildCharacter("kimi", visuals.characters.kimi.model, visuals);

