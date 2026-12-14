// The browser entry: puts the stage on screen. It makes the WebGL renderer
// and a layer of HTML bubbles over it, lets the viewer orbit the camera with
// the mouse and click a character for their history, keeps the picture
// sized to the window, and redraws every frame. Everything visual comes from
// VISUALS.

import { NeutralToneMapping, PCFShadowMap, Scene, SRGBColorSpace, Timer, WebGLRenderer } from "three";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { createDirector } from "./characters/director";
import { createThinkFirst } from "./characters/think-first";
import { findKimi } from "./characters/load-kimi";
import { findMando } from "./characters/load-mando";
import { VISUALS } from "./config/visuals";
import type { WorldSource } from "./data/feed";
import { fetchInterests } from "./data/interest-source";
import { mockInterests } from "./data/mock-interests";
import { onBack } from "./data/away";
import { createLiveSource } from "./data/live-source";
import { whichWorld } from "./data/which-world";
import { createLookBack } from "./data/look-back";
import { createMadeUpDay } from "./data/mock-source";
import { createApartment } from "./scene/apartment";
import { createBeach } from "./scene/beach";
import { createBesideHistory } from "./scene/beside-history";
import { createCloserView, opensClose } from "./scene/closer-view";
import { createItems } from "./scene/items";
import { createItemLoader } from "./scene/load-item";
import { createOrbit, fitOrbit } from "./scene/orbit";
import { createNeonSign } from "./scene/neon-sign";
import { createStage } from "./scene/create-stage";
import { createDaylight } from "./scene/daylight";
import { fitCamera } from "./scene/fit-camera";
import { frameSeconds } from "./scene/frame-seconds";
import { placeShown } from "./scene/place-shown";
import { joinStill } from "./scene/join-still";
import { warmUp } from "./scene/warm-up";
import { createBubbles } from "./ui/bubbles";
import { createCloserButton } from "./ui/closer-button";
import { followWorld } from "./ui/follow-world";
import { createHistoryButton } from "./ui/history-button";
import { createHistoryPanel } from "./ui/history-panel";
import { createItemCard } from "./ui/item-card";
import { createLookBackBar } from "./ui/look-back-bar";
import { createHistoryStore } from "./ui/history-store";
import { createLiveStatus } from "./ui/live-status";
import { createMapButton } from "./ui/map-button";
import { createMapPanel } from "./ui/map-panel";
import { addMoments } from "./ui/moments";
import { listenForPicks } from "./ui/pick";
import { addBehindScenes } from "./ui/behind-scenes";
import { addTopDisplay } from "./ui/top-display";
import { applyTheme } from "./ui/theme";
import { addWhoCard } from "./ui/who-card";
import "./ui/ui.css";
import "./ui/map.css";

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
// Someone who asked their browser for less motion gets a beach and a cloud that stand still, and no gags.
const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const calm = (): boolean => lessMotion.matches;
const director = createDirector(apartment, VISUALS, { mando, kimi, calm });
stage.scene.add(director.group);
const daylight = createDaylight(stage, apartment, VISUALS);
const beach = createBeach(stage, VISUALS, calm);
const sign = createNeonSign(VISUALS);
stage.scene.add(sign.group);
// Where the world comes from: the world server, or (null) the made-up day
// (data/which-world.ts says when).
const address = new URLSearchParams(location.search);
const liveUrl = whichWorld({ built: import.meta.env.PROD, href: location.href, developmentUrl: VISUALS.live.url });
// The things for his hobbies, from the same place, and the card that says what one is.
const items = createItems(createItemLoader(liveUrl, VISUALS), VISUALS, calm);
stage.scene.add(items.group);
const itemCard = createItemCard(bubbleLayer.domElement, VISUALS);
// Everything that has happened, the history panel showing it, and the
// bubbles. Clicking a character or their bubbles opens their history.
const history = createHistoryStore(VISUALS.history.limit);
const panel = createHistoryPanel(history, VISUALS);
container.appendChild(panel.element);
// What they do waits until the bubbles have shown what they think.
const thinkFirst = createThinkFirst(director);
const bubbles = createBubbles({ ...director, begins: thinkFirst.begins }, VISUALS, (who) => panel.open(who));
// On a stage of their own: looking for them in all of the home takes a while, every frame.
const bubbleScene = new Scene();
bubbleScene.add(bubbles.group);
// They keep clear of the open history.
const besideHistory = createBesideHistory();
listenForPicks(renderer.domElement, stage.camera, { mando: director.mando.root, kimi: director.kimi.root }, VISUALS, (who) => panel.open(who), director.cloud, apartment.group, { at: items.at, onPoint: itemCard.show });
const controls = createOrbit(stage.camera, stage.cameraTarget, VISUALS, renderer.domElement);
// The closer view moves the camera through the orbit controls, so either can take over from the other.
const closerView = createCloserView(controls, stage.camera, VISUALS);
container.appendChild(createCloserButton(closerView, document));
// On a phone held upright it's on from the start (its button shows the whole home), but not for someone who asked for less motion: it goes from room to room with him.
if (opensClose(container.clientWidth, container.clientHeight, VISUALS) && !calm()) closerView.toggle();
// The map of his interests, from the same place. It's only fetched once somebody opens it.
const map = createMapPanel({ load: async () => (liveUrl === null ? mockInterests(VISUALS) : fetchInterests(liveUrl, VISUALS.map.waitSeconds)), visuals: VISUALS });
container.appendChild(map.element);
// Who they are, for someone here for the first time. (Just asking for the browser's storage fails if it's blocked.)
addWhoCard(container, { visuals: VISUALS, storage: () => window.localStorage, covered: () => panel.isOpen || map.isOpen, beside: [createHistoryButton(panel, document), createMapButton(map, document)] });

function fitToWindow(): void {
  // Read the pixel density each time: it changes if the window moves to
  // another screen.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, VISUALS.renderer.maxPixelRatio));
  renderer.setSize(container.clientWidth, container.clientHeight);
  bubbleLayer.setSize(container.clientWidth, container.clientHeight);
  fitCamera(stage.camera, container.clientWidth, container.clientHeight, VISUALS);
  fitOrbit(controls, container.clientHeight, VISUALS);
}
// The furniture has been measured by all who need to.
joinStill(apartment, VISUALS);
fitToWindow();
window.addEventListener("resize", fitToWindow);
warmUp(renderer, stage.scene, stage.camera, apartment, VISUALS);
director.cloud.warmUp(renderer);
// From now on `placeShown` says where everything is, once a frame.
stage.scene.matrixWorldAutoUpdate = false;

const timer = new Timer();
renderer.setAnimationLoop((now) => {
  timer.update(now);
  const seconds = frameSeconds(timer.getDelta(), VISUALS);
  director.tick(seconds);
  daylight.show(director.time, seconds);
  beach.show(daylight.at, seconds, { width: container.clientWidth, height: container.clientHeight }, director.cloud.there);
  topDisplay.at(director.time);
  items.update(seconds);
  sign.follow(thinkFirst.world, director.time, director.mandoAt !== "away", seconds);
  bubbles.tick(seconds);
  // This updates the orbit controls too, which their damping needs every frame.
  closerView.update(seconds, director.mandoAt);
  const seen = besideHistory(stage.camera, bubbleLayer.getSize(), panel.isOpen ? VISUALS.history.width : 0);
  bubbles.fit(seen.camera, seen.window);
  itemCard.follow(stage.camera, bubbleLayer.getSize());
  placeShown(stage.scene);
  renderer.render(stage.scene, stage.camera);
  director.cloud.draw(renderer, container.clientWidth, container.clientHeight);
  bubbleLayer.render(bubbleScene, stage.camera);
});

// With a live world, a note shows while it's connecting, and `?controls` adds
// the author's speed buttons (the server obeys them only if it was started
// with --controls).
let origin: WorldSource;
if (liveUrl === null) {
  origin = createMadeUpDay(VISUALS);
} else {
  const live = createLiveSource({
    url: liveUrl,
    retrySeconds: VISUALS.live.retrySeconds,
    fullRetrySeconds: VISUALS.live.fullRetrySeconds,
    displayClock: VISUALS.displayClock,
  });
  container.appendChild(createLiveStatus(live, { controls: address.has("controls") }).element);
  origin = live;
}
// What the page follows: that world as it goes on, or a moment of its last
// game day, once the visitor looks back.
const source = createLookBack(origin, { hours: VISUALS.lookBack.hours, historyLimit: VISUALS.history.limit });
// Every update goes through the history to the characters (and the sign, which says what he is seen doing) and bubbles.
followWorld(source, history, { director: thinkFirst, bubbles });
source.subscribe((update) => items.show(update));
// A banner when the rent is taken, and the dark when he has moved out: over the home, and under all the rest.
addMoments(renderer.domElement, source, VISUALS);
// Gone to another moment: its light and its sign are there at once.
source.subscribe(({ jump }) => {
  if (!jump) return;
  daylight.startOver();
  sign.startOver();
});
// How he is and what he has, along the top, follow every update too, from
// either source; and with `?stats`, what's behind the scenes, for the author.
const topDisplay = addTopDisplay(bubbleLayer.domElement, source, VISUALS);
addBehindScenes(container, source, address, VISUALS);
// The slider back through that day. It comes last: the style sheet goes by what's open before it.
container.appendChild(createLookBackBar(source, VISUALS).element);
source.start();
// Back from another tab: on with now, not with what was missed.
onBack(document, VISUALS.lookBack.awaySeconds, () => source.startAfresh());
