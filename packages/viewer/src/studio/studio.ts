// The studio: one action at a time, on the real stage with the real models,
// for judging how it looks without waiting for its turn in the day. A
// development page only (`npm run dev`, then /studio.html); the built site
// doesn't include it. What the address can ask for:
//
//   mando=cookMeal   his action (left out: none), at=0.5 how far through it
//   kimi=leaveNote   hers, kimiAt=0.5. For her own fun (playHisGame, danceAround,
//                    napOnHisBed) he's out at work, unless mando= or room= say otherwise
//   calm             as for someone who asked their browser for less motion
//   time=22:00       the time of day (left out: noon)
//   room=bedroom     where he is (left out: where the action happens)
//   mess=80  prepped=2  hidden=phone,controller  boosts=preppedMeal
//   help=note,plan,contentIdea,cameraSetUp,workStuffLaidOut
//   think=…&say=…    his bubbles, kimiThink=…&kimiSay=… hers
//   gag=spinningDough  one gag, over and over, with a little of the action between: the
//                    page puts him or her into the action (the room, the moment) it's
//                    for. A wrong name lists them all
//   free=window      one thing Kimi does with her free time, whenever she has some. A
//                    wrong name lists them all
//   before=livingArea  he comes to it from this room, so he's seen on his way, and at his stop
//   seated           with mando=talkToKimi: he talks from the couch
//   pop=viral        what bursts from his phone (big, decent, eh, dead, gained, noGain, lost),
//                    or the rent on rent night (rentPaid, evicted: nothing bursts):
//                    each time the action ends, or with still, on `studio.pop()`
//   found=phone      the same for what he finds (or controller; with caught, he
//                    works out that Kimi hid it): with mando=searchForItem
//   items=surfboard,travelChess,keyboard  his hobbies' things, one for each place in
//                    turn (nothing between two commas: an empty one). A wrong name lists
//                    them all
//   still            time waits for `studio.advance(seconds)` (for screenshots);
//                    otherwise the action plays from start to end, over and over
//   over=40          with still: the action runs as time is moved on, start to end
//                    in this many seconds (to see him walk between its stops)
//   sign             the neon sign is on, and lights the kitchen after dark (left
//                    out, it's dark: it would tell what he's doing, and here
//                    that has to show without words)
//   cam=x,y,z&look=x,y,z   the camera and what it looks at

import type { WorldState } from "@kimi-mando/shared";
import { NeutralToneMapping, PCFShadowMap, SRGBColorSpace, Timer, WebGLRenderer } from "three";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { createDirector } from "../characters/director";
import { findKimi } from "../characters/load-kimi";
import { findMando } from "../characters/load-mando";
import { VISUALS } from "../config/visuals";
import { MINUTE_MS } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createItems } from "../scene/items";
import { createItemLoader } from "../scene/load-item";
import { createBeach } from "../scene/beach";
import { createNeonSign } from "../scene/neon-sign";
import { createStage } from "../scene/create-stage";
import { createDaylight } from "../scene/daylight";
import { fitCamera } from "../scene/fit-camera";
import { frameSeconds } from "../scene/frame-seconds";
import { createOrbit } from "../scene/orbit";
import { warmUp } from "../scene/warm-up";
import { createBubbles } from "../ui/bubbles";
import { applyTheme } from "../ui/theme";
import "../ui/ui.css";
import { studioLog, studioPop, studioState, withGagsAction } from "./studio-state";

declare global {
  interface Window {
    /**
     * For the screenshot script: moves everything on by game-free real seconds,
     * then draws; the same until the gag asked for has been on for `into`
     * seconds, the next time round if it's further than that already (false:
     * it never came); says how long the one that's on lasts (0: none is); and lets his phone burst out with the
     * `pop` asked for.
     */
    studio?: { advance(seconds: number): void; toGag(into?: number): boolean; gagSeconds(): number; pop(): void; view(cam: readonly number[], look: readonly number[]): void };
  }
}

const address = withGagsAction(new URLSearchParams(location.search));
const still = address.has("still");
const signOn = address.has("sign");

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.toneMapping = NeutralToneMapping;
renderer.toneMappingExposure = VISUALS.renderer.exposure;
renderer.outputColorSpace = SRGBColorSpace;
const page = document.getElementById("app")!;
page.appendChild(renderer.domElement);
const bubbleLayer = new CSS2DRenderer();
bubbleLayer.domElement.className = "bubble-layer";
page.appendChild(bubbleLayer.domElement);
applyTheme(document.documentElement, VISUALS);

const stage = createStage(VISUALS);
const apartment = createApartment(VISUALS);
stage.scene.add(apartment.group);
const [mando, kimi] = await Promise.all([findMando(VISUALS), findKimi(VISUALS)]);
const director = createDirector(apartment, VISUALS, { mando, kimi, signOff: !signOn, calm: () => address.has("calm") });
stage.scene.add(director.group);
const items = createItems(createItemLoader(null, VISUALS), VISUALS, () => address.has("calm"));
stage.scene.add(items.group);
items.show({ state: studioState(address) });
const daylight = createDaylight(stage, apartment, VISUALS);
const beach = createBeach(stage, VISUALS);
const sign = createNeonSign(VISUALS);
stage.scene.add(sign.group);
/** The world as the sign shows it: none unless the address asks for it. */
let signWorld: WorldState | null = null;
const bubbles = createBubbles({ ...director, begins: () => {} }, VISUALS, () => {});
stage.scene.add(bubbles.group);
const orbit = createOrbit(stage.camera, stage.cameraTarget, VISUALS, renderer.domElement);
// Closer than the audience may go, to check hands and props.
orbit.minDistance = VISUALS.studio.minDistance;
// And from all sides, through the walls too, wherever it's told to look.
orbit.minAzimuthAngle = -Infinity;
orbit.maxAzimuthAngle = Infinity;
orbit.maxTargetRadius = Infinity;

function fit(): void {
  renderer.setSize(window.innerWidth, window.innerHeight);
  bubbleLayer.setSize(window.innerWidth, window.innerHeight);
  fitCamera(stage.camera, window.innerWidth, window.innerHeight, VISUALS);
}
fit();
window.addEventListener("resize", fit);
warmUp(renderer, stage.scene, stage.camera, apartment, VISUALS);
director.cloud.warmUp(renderer);
const gag = address.get("gag");
if (gag !== null) director.playGag(gag);
const pastime = address.get("free");
if (pastime !== null) director.playPastime(pastime);

function draw(): void {
  orbit.update();
  renderer.render(stage.scene, stage.camera);
  director.cloud.draw(renderer, window.innerWidth, window.innerHeight);
  // Twice: bubbles have no size to fit by until they've been put on the page once.
  for (let pass = 0; pass < 2; pass++) {
    bubbles.fit(stage.camera, bubbleLayer.getSize());
    bubbleLayer.render(stage.scene, stage.camera);
  }
}
/** Moves everything on: the characters and the room, then the bubbles over them. */
function tick(seconds: number): void {
  director.tick(seconds);
  daylight.show(director.time);
  beach.show(daylight.at, seconds, { width: window.innerWidth, height: window.innerHeight }, director.cloud.there);
  sign.follow(signWorld, director.time, director.mandoAt !== "away", seconds);
  bubbles.tick(seconds);
  items.update(seconds);
}
function advance(seconds: number): void {
  const step = VISUALS.studio.stepSeconds;
  for (let done = 0; done < seconds; done += step) tick(step);
  draw();
}
function toGag(into = 0): boolean {
  const { stepSeconds: step, gagWait } = VISUALS.studio;
  let waited = 0;
  const waitFor = (ready: () => boolean): void => {
    for (; !ready() && waited < gagWait; waited += step) tick(step);
  };
  if (director.gag && director.gag.seconds > into + step) waitFor(() => !director.gag);
  waitFor(() => director.gag !== null && director.gag.seconds >= into);
  draw();
  return waited < gagWait;
}
function view(cam: readonly number[], look: readonly number[]): void {
  stage.camera.position.set(cam[0]!, cam[1]!, cam[2]!);
  // The orbit controls keep their own copy of the point the camera looks at.
  orbit.target.set(look[0]!, look[1]!, look[2]!);
  draw();
}
const numbers = (name: string): number[] | null => address.get(name)?.split(",").map(Number) ?? null;
view(numbers("cam") ?? stage.camera.position.toArray(), numbers("look") ?? orbit.target.toArray());

/** Has him in the room he comes from first, if the address asks for that. */
function comeFrom(): void {
  if (!address.has("before")) return;
  const before = new URLSearchParams(address);
  before.delete("mando");
  before.set("room", address.get("before")!);
  director.apply({ state: studioState(before), log: [] });
}
// On the couch already as he starts talking.
if (address.has("seated")) {
  const before = new URLSearchParams(address);
  before.set("mando", "watchTv");
  director.apply({ state: studioState(before), log: [] });
}
if (still) {
  const log = studioLog(address);
  const over = Number(address.get("over") ?? 0);
  const update = { state: studioState(address), log, pace: over > 0 ? (VISUALS.studio.actionMinutes * MINUTE_MS) / (over * 1000) : 0 };
  comeFrom();
  director.apply(update);
  bubbles.show(update);
  if (signOn) signWorld = update.state;
  const pop = (): void => director.apply({ state: studioState(address), log: studioPop(address) });
  window.studio = { advance, toGag, gagSeconds: () => director.gagLasts, pop, view };
} else {
  // From its start to its end over a few seconds, then again.
  const { actionMinutes, actionSeconds } = VISUALS.studio;
  // For a gag time stands still, or he'd be back from work before it's over.
  const pace = gag === null ? (actionMinutes * MINUTE_MS) / (actionSeconds * 1000) : 0;
  const fromStart = new URLSearchParams(address);
  if (gag === null) {
    fromStart.set("at", "0");
    fromStart.set("kimiAt", "0");
  }
  const log = studioLog(address);
  const play = (): void => {
    // As the action ends and starts again, its news comes in (the page's first start has none).
    const update = { state: studioState(fromStart), log: [...log, ...studioPop(address)], pace };
    comeFrom();
    director.apply(update);
    bubbles.show(update);
    if (signOn) signWorld = update.state;
  };
  play();
  setInterval(play, actionSeconds * 1000);
  const timer = new Timer();
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    tick(frameSeconds(timer.getDelta(), VISUALS));
    draw();
  });
}
