// The browser entry: puts the stage on screen. It makes the WebGL renderer
// and a layer of HTML bubbles over it, lets the viewer orbit the camera with
// the mouse and click a character for their history, keeps the picture
// sized to the window, and redraws every frame. Everything visual comes from
// VISUALS.

import { NeutralToneMapping, PCFShadowMap, SRGBColorSpace, Timer, WebGLRenderer } from "three";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { createDirector } from "./characters/director";
import { findKimi } from "./characters/load-kimi";
import { findMando } from "./characters/load-mando";
import { VISUALS } from "./config/visuals";
import type { WorldSource } from "./data/feed";
import { createLiveSource } from "./data/live-source";
import { createMockSource } from "./data/mock-source";
import { MOCK_DAY } from "./data/mock-script";
import { createApartment } from "./scene/apartment";
import { createCloserView } from "./scene/closer-view";
import { createOrbit } from "./scene/orbit";
import { createStage } from "./scene/create-stage";
import { createDaylight } from "./scene/daylight";
import { fitCamera } from "./scene/fit-camera";
import { frameSeconds } from "./scene/frame-seconds";
import { warmUp } from "./scene/warm-up";
import { createBubbles } from "./ui/bubbles";
import { createCloserButton } from "./ui/closer-button";
import { followWorld } from "./ui/follow-world";
import { createHistoryPanel } from "./ui/history-panel";
import { createHistoryStore } from "./ui/history-store";
import { createLiveStatus } from "./ui/live-status";
import { listenForPicks } from "./ui/pick";
import { addStatsPanel } from "./ui/stats-panel";
import { applyTheme } from "./ui/theme";
import "./ui/ui.css";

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
// The bubbles' layer: HTML over the canvas, kept in step with the camera.
const bubbleLayer = new CSS2DRenderer();
bubbleLayer.domElement.className = "bubble-layer";
container.appendChild(bubbleLayer.domElement);
applyTheme(document.documentElement, VISUALS);

const stage = createStage(VISUALS);
const apartment = createApartment(VISUALS);
stage.scene.add(apartment.group);
// The real Mando and Kimi if their model files are there, else the
// placeholders (the console says which). Everything that moves waits for them.
const [mando, kimi] = await Promise.all([findMando(VISUALS), findKimi(VISUALS)]);
const director = createDirector(apartment, VISUALS, { mando, kimi });
stage.scene.add(director.group);
const daylight = createDaylight(stage, apartment, VISUALS);
// Everything that has happened, the history panel showing it, and the
// bubbles. Clicking a character or their bubbles opens their history.
const history = createHistoryStore(VISUALS.history.limit);
const panel = createHistoryPanel(history, VISUALS);
container.appendChild(panel.element);
const bubbles = createBubbles({ mando: director.mando, kimi: director.kimi }, VISUALS, (who) => panel.open(who));
stage.scene.add(bubbles.group);
listenForPicks(renderer.domElement, stage.camera, { mando: director.mando.root, kimi: director.kimi.root }, VISUALS, (who) =>
  panel.open(who),
);
const controls = createOrbit(stage.camera, stage.cameraTarget, VISUALS, renderer.domElement);
// The closer view moves the camera through the orbit controls, so either can take over from the other.
const closerView = createCloserView(controls, stage.camera, VISUALS);
container.appendChild(createCloserButton(closerView, document));

function fitToWindow(): void {
  // Read the pixel density each time: it changes if the window moves to
  // another screen.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, VISUALS.renderer.maxPixelRatio));
  renderer.setSize(container.clientWidth, container.clientHeight);
  bubbleLayer.setSize(container.clientWidth, container.clientHeight);
  fitCamera(stage.camera, container.clientWidth, container.clientHeight, VISUALS);
}
fitToWindow();
window.addEventListener("resize", fitToWindow);
warmUp(renderer, stage.scene, stage.camera, apartment, VISUALS);

const timer = new Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const seconds = frameSeconds(timer.getDelta(), VISUALS);
  director.tick(seconds);
  daylight.show(director.time);
  bubbles.tick(seconds);
  // This updates the orbit controls too, which their damping needs every frame.
  closerView.update(seconds, director.mandoAt);
  bubbles.fit(stage.camera, bubbleLayer.getSize());
  renderer.render(stage.scene, stage.camera);
  bubbleLayer.render(stage.scene, stage.camera);
});

// Where the world comes from: the made-up day by default, or the world
// server with `?live` in the address (`?live=ws://host:port/` for another
// one). With a live world, a note shows while it's connecting, and
// `?controls` adds the author's speed buttons.
const address = new URLSearchParams(location.search);
const liveUrl = address.get("live");
let source: WorldSource;
if (liveUrl === null) {
  source = createMockSource({
    script: MOCK_DAY,
    firstMidnight: Date.parse(VISUALS.mock.firstMidnight),
    beatIntervalMs: VISUALS.mock.secondsPerBeat * 1000,
  });
} else {
  const live = createLiveSource({
    url: liveUrl || VISUALS.live.url,
    retrySeconds: VISUALS.live.retrySeconds,
    displayClock: VISUALS.displayClock,
  });
  container.appendChild(createLiveStatus(live, { controls: address.has("controls") }).element);
  source = live;
}
// Every update goes through the history to the characters and bubbles.
followWorld(source, history, { director, bubbles });
// `?stats` adds Mando's stats, bottom left, for the author: it follows
// every update too, from either source.
addStatsPanel(container, source, address, VISUALS);
source.start();
