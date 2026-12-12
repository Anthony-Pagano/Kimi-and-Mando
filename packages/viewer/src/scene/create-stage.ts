// The stage: the scene, its lights, the ground and the camera. Plain three.js
// objects with no browser needed, so tests can check them in Node. Drawing
// them on screen is main.ts's job.

import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
} from "three";
import type { Visuals } from "../config/visuals";

export interface Stage {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** The point the camera looks at; the orbit controls circle around it. */
  readonly cameraTarget: Vector3;
  readonly hemisphere: HemisphereLight;
  readonly key: DirectionalLight;
  /** The ground the home stands on. */
  readonly floor: Mesh<PlaneGeometry, ShadowMaterial>;
}

export function createStage(visuals: Visuals): Stage {
  const scene = new Scene();

  const { hemisphere: hemi, key: keyConfig } = visuals.lights;
  const hemisphere = new HemisphereLight(hemi.sky, hemi.ground, hemi.intensity);
  scene.add(hemisphere);

  const key = new DirectionalLight(keyConfig.color, keyConfig.intensity);
  key.position.set(...keyConfig.position);
  key.castShadow = true;
  key.shadow.radius = keyConfig.shadowBlur;
  key.shadow.bias = keyConfig.shadowBias;
  key.shadow.normalBias = keyConfig.shadowOff;
  key.shadow.mapSize.set(keyConfig.shadowMapSize, keyConfig.shadowMapSize);
  // A directional light's shadow covers a box; make it just span the home.
  const shadowCamera = key.shadow.camera;
  shadowCamera.left = -keyConfig.shadowHalfSize;
  shadowCamera.right = keyConfig.shadowHalfSize;
  shadowCamera.bottom = -keyConfig.shadowHalfSize;
  shadowCamera.top = keyConfig.shadowHalfSize;
  shadowCamera.near = keyConfig.shadowFrom;
  shadowCamera.far = keyConfig.shadowTo;
  shadowCamera.updateProjectionMatrix();
  scene.add(key);

  // A plane starts standing up, facing the viewer; tip it back to lie flat.
  // Only the shadows on it are drawn: the sand they fall on is in the picture
  // behind everything (scene/beach.ts). It leaves no trace of how far off it
  // is, so the cloud he's in while he's out goes over it, behind the home
  // (scene/cloud.ts).
  const floor = new Mesh(new PlaneGeometry(visuals.floor.size, visuals.floor.size), new ShadowMaterial({ depthWrite: false, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  // The first of the see-through things: the sign's glow and the steam go over it.
  floor.renderOrder = -1;
  scene.add(floor);

  const { camera: cameraConfig } = visuals;
  const camera = new PerspectiveCamera(cameraConfig.fov, 1, cameraConfig.near, cameraConfig.far);
  camera.position.set(...cameraConfig.position);
  const cameraTarget = new Vector3(...cameraConfig.target);
  camera.lookAt(cameraTarget);

  return { scene, camera, cameraTarget, hemisphere, key, floor };
}
