// Builds the placeholder characters from the config's part groups: each group
// is a joint (a three.js Group at its pivot) holding rounded parts and
// smaller joints. Pieces are kept by name so code can move them.

import { Group, type Object3D } from "three";
import { degrees, type PartGroup, type Pose, type Visuals } from "../config/visuals";
import { makePart } from "../scene/shapes";

export interface CharacterModel {
  /** Place and turn this to move the character. Its origin is under the feet. */
  readonly root: Group;
  /** Every named piece (body, head, legs, wings…). */
  readonly pieces: Readonly<Record<string, Object3D>>;
}

function buildGroup(spec: PartGroup, pieces: Record<string, Object3D>, visuals: Visuals): Group {
  const group = new Group();
  group.name = spec.name;
  group.position.set(...spec.pivot);
  if (spec.turn) group.rotation.set(degrees(spec.turn[0]), degrees(spec.turn[1]), degrees(spec.turn[2]));
  for (const part of spec.parts) group.add(makePart(part, visuals));
  for (const child of spec.children ?? []) group.add(buildGroup(child, pieces, visuals));
  pieces[spec.name] = group;
  return group;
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

/**
 * Holds Mando in a pose. `seat` is the height of what he sits, lies or stands
 * on, above the floor. A quick stand-in: sitting swings his legs forward
 * at the hips and lowers him onto the seat; lying tips him onto his back.
 * Step 6 replaces this with animation clips.
 */
export function poseMando(mando: CharacterModel, pose: Pose, seat: number, visuals: Visuals): void {
  const { sitBottom, lieLift } = visuals.characters.mando;
  const body = mando.pieces.body!;
  const legs = mando.pieces.legs!;
  body.position.y = pose === "sit" ? seat - sitBottom : pose === "lie" ? seat + lieLift : seat;
  body.rotation.x = pose === "lie" ? degrees(-90) : 0;
  legs.rotation.x = pose === "sit" ? degrees(-90) : 0;
}
