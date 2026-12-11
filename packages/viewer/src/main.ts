// The browser entry: puts the stage on screen. It makes the WebGL renderer,
// lets the viewer orbit the camera with the mouse, keeps the picture sized to
// the window, and redraws every frame. Everything visual comes from VISUALS.

import { ACESFilmicToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { VISUALS } from "./config/visuals";
import { createStage } from "./scene/create-stage";

const container = document.getElementById("app");
if (!container) throw new Error("index.html needs a <div id=\"app\">");

const renderer = new WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, VISUALS.renderer.maxPixelRatio));
// Soft shadows: PCF blurs each shadow edge by the key light's shadow radius.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
// Filmic tone mapping rolls off bright light gently instead of clipping it,
// which keeps the pastel colours soft.
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = VISUALS.renderer.exposure;
renderer.outputColorSpace = SRGBColorSpace;
container.appendChild(renderer.domElement);

const stage = createStage(VISUALS);

// Drag to orbit, scroll to zoom, right-drag to pan. Damping makes the camera
// glide to a stop instead of halting dead.
const controls = new OrbitControls(stage.camera, renderer.domElement);
controls.target.copy(stage.cameraTarget);
controls.enableDamping = true;
controls.dampingFactor = VISUALS.orbit.dampingFactor;
controls.minDistance = VISUALS.orbit.minDistance;
controls.maxDistance = VISUALS.orbit.maxDistance;
controls.maxPolarAngle = VISUALS.orbit.maxPolarAngle;
controls.update();

function fitToWindow(): void {
  const width = container!.clientWidth;
  const height = container!.clientHeight;
  renderer.setSize(width, height);
  stage.camera.aspect = width / height;
  stage.camera.updateProjectionMatrix();
}
fitToWindow();
window.addEventListener("resize", fitToWindow);

renderer.setAnimationLoop(() => {
  // Damping only works if the controls are updated every frame.
  controls.update();
  renderer.render(stage.scene, stage.camera);
});
