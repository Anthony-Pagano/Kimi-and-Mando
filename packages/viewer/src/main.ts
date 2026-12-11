// The browser entry: puts the stage on screen. It makes the WebGL renderer,
// lets the viewer orbit the camera with the mouse, keeps the picture sized to
// the window, and redraws every frame. Everything visual comes from VISUALS.

import { NeutralToneMapping, PCFShadowMap, SRGBColorSpace, Timer, WebGLRenderer } from "three";
import { createDirector } from "./characters/director";
import { findMando } from "./characters/load-mando";
import { VISUALS } from "./config/visuals";
import { createMockSource } from "./data/mock-source";
import { MOCK_DAY } from "./data/mock-script";
import { createApartment } from "./scene/apartment";
import { createOrbit } from "./scene/orbit";
import { createStage } from "./scene/create-stage";

function findContainer(): HTMLElement {
  const element = document.getElementById("app");
  if (!element) throw new Error('index.html needs a <div id="app">');
  return element;
}
const container = findContainer();

const renderer = new WebGLRenderer({ antialias: true });
// Soft shadows: PCF blurs each shadow edge by the key light's shadow radius.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
// Neutral tone mapping keeps colours close to their hex values (the palette
// in art-style.md) and only softens the very brightest light.
renderer.toneMapping = NeutralToneMapping;
renderer.toneMappingExposure = VISUALS.renderer.exposure;
renderer.outputColorSpace = SRGBColorSpace;
container.appendChild(renderer.domElement);

const stage = createStage(VISUALS);
const apartment = createApartment(VISUALS);
stage.scene.add(apartment.group);
// The real Mando if his model file is there, else the placeholder (the
// console says which). Everything that moves waits for him.
const director = createDirector(apartment, VISUALS, { mando: await findMando(VISUALS) });
stage.scene.add(director.group);
const controls = createOrbit(stage.camera, stage.cameraTarget, VISUALS, renderer.domElement);

function fitToWindow(): void {
  // Read the pixel density each time: it changes if the window moves to
  // another screen.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, VISUALS.renderer.maxPixelRatio));
  renderer.setSize(container.clientWidth, container.clientHeight);
  stage.camera.aspect = container.clientWidth / container.clientHeight;
  stage.camera.updateProjectionMatrix();
}
fitToWindow();
window.addEventListener("resize", fitToWindow);

const timer = new Timer();
renderer.setAnimationLoop((now) => {
  // Time since the last frame, capped so a long pause (a hidden tab) doesn't
  // make the characters jump.
  timer.update(now);
  director.tick(Math.min(timer.getDelta(), VISUALS.characters.maxFrameSeconds));
  // Damping only works if the controls are updated every frame.
  controls.update();
  renderer.render(stage.scene, stage.camera);
});

// Where the world comes from. Only the mock exists for now; a live connection
// to the world server will implement the same WorldSource and replace this.
const source = createMockSource({
  script: MOCK_DAY,
  firstMidnight: Date.parse(VISUALS.mock.firstMidnight),
  beatIntervalMs: VISUALS.mock.secondsPerBeat * 1000,
});
// The characters follow every update. The console log shows the feed too,
// until bubbles and history show it on screen.
source.subscribe((update) => {
  director.apply(update);
  console.info("world update", update);
});
source.start();
