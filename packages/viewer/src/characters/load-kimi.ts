// Where Kimi's model comes from: the real one from a GLB file (step 10) if
// there is one, otherwise the placeholder made of rounded parts. She has no
// skeleton and no clips: her motion (kimi-motion.ts) turns her pieces in
// code, so the file only has to have them, named as the placeholder's are.

import { Group, Mesh, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Visuals } from "../config/visuals";
import { fetchModel } from "./fetch-model";
import { createKimi, type CharacterModel } from "./models";

/**
 * Kimi from the bytes of a GLB file, at the size it was made (the same as
 * the placeholder's). Throws, naming it, if a piece her motion needs is
 * missing.
 */
export async function loadKimi(glb: ArrayBuffer, visuals: Visuals): Promise<CharacterModel> {
  const gltf = await new GLTFLoader().parseAsync(glb, "");
  const model = gltf.scene;
  model.traverse((part) => {
    if (part instanceof Mesh) {
      // Like the placeholder's parts: casts shadows and shows those falling on it.
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  const root = new Group();
  root.name = "kimi";
  root.add(model);

  const pieces: Record<string, Object3D> = {};
  for (const name of visuals.characters.kimi.glb.pieces) {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`the file has no node "${name}" for her ${name}`);
    pieces[name] = found;
  }
  return { root, pieces };
}

/**
 * Kimi for the page: the GLB at the config's path if it's there and loads,
 * else the placeholder. The console says which, and why.
 */
export async function findKimi(visuals: Visuals): Promise<CharacterModel> {
  const { path, waitSeconds } = visuals.characters.kimi.glb;
  try {
    const bytes = await fetchModel(path, waitSeconds);
    return bytes ? await loadKimi(bytes, visuals) : createKimi(visuals);
  } catch (error) {
    console.warn(`Couldn't load Kimi from ${path}, using the placeholder:`, error);
    return createKimi(visuals);
  }
}
