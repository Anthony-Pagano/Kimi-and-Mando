// Where Mando's model comes from: the real one from a GLB file (step 9) if
// there is one, otherwise the placeholder made of rounded parts with its
// stand-in clips. Either way the rest of the viewer gets the same thing: a
// model, its named pieces and its clips.

import { Box3, Group, Mesh, type AnimationClip, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CLIP_NAMES, MANDO_MOODS, faceName, type Visuals } from "../config/visuals";
import { buildStandInClips } from "./mando-clips";
import { createMando, type CharacterModel } from "./models";

/** Mando's model with its animation clips, named as the viewer names them (idle, walk, sit…). */
export interface MandoModel extends CharacterModel {
  readonly clips: readonly AnimationClip[];
}

/** The placeholder: rounded parts and stand-in clips, all from the config. */
export function placeholderMando(visuals: Visuals): MandoModel {
  return { ...createMando(visuals), clips: buildStandInClips(visuals) };
}

/**
 * Mando from the bytes of a GLB file. The file's model is scaled to his
 * height and stood on the floor, inside a "lift" group the director raises
 * onto seats; its pieces and clips are found by the names in the config and
 * renamed to the viewer's. Throws, saying what's wrong, if a piece is missing.
 * A missing clip or mood face isn't an error: idle plays instead, or his face
 * stays as it is (the console says which).
 */
export async function loadMando(glb: ArrayBuffer, visuals: Visuals): Promise<MandoModel> {
  const config = visuals.characters.mando;
  const gltf = await new GLTFLoader().parseAsync(glb, "");
  const model = gltf.scene;

  // Scale to his height, feet on the floor.
  const size = new Box3().setFromObject(model);
  const height = size.max.y - size.min.y;
  if (!(height > 0)) throw new Error("the model in the file has no size");
  model.scale.multiplyScalar(config.height / height);
  model.updateMatrixWorld(true);
  model.position.y -= new Box3().setFromObject(model).min.y;
  model.traverse((part) => {
    if (part instanceof Mesh) {
      // Like the placeholder's parts: casts shadows and shows those falling on it.
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });

  const root = new Group();
  root.name = "mando";
  const lift = new Group();
  lift.name = "lift";
  lift.add(model);
  root.add(lift);

  const pieces: Record<string, Object3D> = { body: lift };
  for (const [piece, node] of Object.entries(config.glb.pieces)) {
    const found = model.getObjectByName(node);
    if (!found) throw new Error(`the file has no node "${node}" for his ${piece}`);
    pieces[piece] = found;
  }
  // His mood faces, filed under the names the face switcher looks for.
  const noFace: string[] = [];
  for (const mood of MANDO_MOODS) {
    const found = model.getObjectByName(config.glb.faces[mood]);
    if (found) pieces[faceName(mood)] = found;
    else noFace.push(`${mood} ("${config.glb.faces[mood]}")`);
  }
  if (noFace.length > 0) console.warn(`Mando's file has no face for ${noFace.join(", ")}: his face won't change for those moods`);

  const clips: AnimationClip[] = [];
  const missing: string[] = [];
  for (const name of CLIP_NAMES) {
    const inFile = config.glb.clipNames[name];
    const clip = gltf.animations.find((animation) => animation.name === inFile);
    if (!clip) {
      missing.push(`${name} ("${inFile}")`);
      continue;
    }
    const renamed = clip.clone();
    renamed.name = name;
    clips.push(renamed);
  }
  // Idle is what every missing clip falls back to: without it he'd stand in
  // the file's T-pose, so the file counts as broken.
  if (!clips.some((clip) => clip.name === "idle")) throw new Error(`the file has no idle clip ("${config.glb.clipNames.idle}")`);
  if (missing.length > 0) console.warn(`Mando's file has no clip for ${missing.join(", ")}: idle plays instead`);

  return { root, pieces, clips };
}

/**
 * Mando for the page: the GLB at the config's path if it's there and loads,
 * else the placeholder. The console says which, and why.
 */
export async function findMando(visuals: Visuals): Promise<MandoModel> {
  const path = visuals.characters.mando.glb.path;
  try {
    // Don't leave the page blank waiting on a server that never answers.
    const response = await fetch(path, { signal: AbortSignal.timeout(visuals.characters.mando.glb.waitSeconds * 1000) });
    const bytes = response.ok ? await response.arrayBuffer() : null;
    // A GLB file starts with the letters "glTF". (A missing file can come
    // back as the page itself, so the status alone isn't enough.)
    if (!bytes || new TextDecoder().decode(bytes.slice(0, 4)) !== "glTF") {
      console.info(`No Mando model at ${path}: using the placeholder`);
      return placeholderMando(visuals);
    }
    return await loadMando(bytes, visuals);
  } catch (error) {
    console.warn(`Couldn't load Mando from ${path}, using the placeholder:`, error);
    return placeholderMando(visuals);
  }
}
