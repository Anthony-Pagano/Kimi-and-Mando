// The stage: the scene, its lights, the floor and the camera. Plain three.js
// objects with no browser needed, so tests can check them in Node. Drawing
// them on screen is main.ts's job.

import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Visuals } from "../config/visuals";

export interface Stage {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /** The point the camera looks at; the orbit controls circle around it. */
  readonly cameraTarget: Vector3;
  readonly hemisphere: HemisphereLight;
  readonly key: DirectionalLight;
  readonly floor: Mesh;
  readonly testBlock: Mesh;
}

export function createStage(visuals: Visuals): Stage {
  /** A matte material, like soft vinyl or felt (docs/design/art-style.md). */
  const matte = (color: string): MeshStandardMaterial =>
    new MeshStandardMaterial({ color, ...visuals.matte });

  const scene = new Scene();
  scene.background = new Color(visuals.background);
  scene.fog = new Fog(visuals.background, visuals.fog.near, visuals.fog.far);

  const { hemisphere: hemi, key: keyConfig } = visuals.lights;
  const hemisphere = new HemisphereLight(hemi.sky, hemi.ground, hemi.intensity);
  scene.add(hemisphere);

  const key = new DirectionalLight(keyConfig.color, keyConfig.intensity);
  key.position.set(...keyConfig.position);
  key.castShadow = true;
  key.shadow.radius = keyConfig.shadowBlur;
  key.shadow.bias = keyConfig.shadowBias;
  key.shadow.mapSize.set(keyConfig.shadowMapSize, keyConfig.shadowMapSize);
  // A directional light's shadow covers a box; make it span the floor.
  const shadowCamera = key.shadow.camera;
  shadowCamera.left = -keyConfig.shadowHalfSize;
  shadowCamera.right = keyConfig.shadowHalfSize;
  shadowCamera.bottom = -keyConfig.shadowHalfSize;
  shadowCamera.top = keyConfig.shadowHalfSize;
  shadowCamera.updateProjectionMatrix();
  scene.add(key);

  // A plane starts standing up, facing the viewer; tip it back to lie flat.
  const floor = new Mesh(
    new PlaneGeometry(visuals.floor.size, visuals.floor.size),
    matte(visuals.floor.color),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const block = visuals.testBlock;
  const testBlock = new Mesh(
    new RoundedBoxGeometry(
      block.size,
      block.size,
      block.size,
      block.cornerSegments,
      block.cornerRadius,
    ),
    matte(block.color),
  );
  testBlock.position.set(...block.position);
  testBlock.castShadow = true;
  testBlock.receiveShadow = true;
  scene.add(testBlock);

  const { camera: cameraConfig } = visuals;
  const camera = new PerspectiveCamera(cameraConfig.fov, 1, cameraConfig.near, cameraConfig.far);
  camera.position.set(...cameraConfig.position);
  const cameraTarget = new Vector3(...cameraConfig.target);
  camera.lookAt(cameraTarget);

  return { scene, camera, cameraTarget, hemisphere, key, floor, testBlock };
}
