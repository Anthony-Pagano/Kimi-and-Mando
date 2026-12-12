// The film page: draws one shot of one of Mando's videos, a frame at a time,
// for packages/video to join up. It's the live viewer's own apartment and
// characters, seen by another camera, with words over it. A development page,
// like the studio: the built site doesn't include it.
//
// `open` sets the shot up; then `frame(0)`, `frame(1)`… in order, because he
// moves on by one frame's time with each.

import "@fontsource/baloo-2/700.css";
import type { FilmJob } from "@kimi-mando/shared";
import { DirectionalLight, NeutralToneMapping, PCFShadowMap, SRGBColorSpace, WebGLRenderer } from "three";
import { findKimi } from "../characters/load-kimi";
import { findMando } from "../characters/load-mando";
import { VISUALS, degrees } from "../config/visuals";
import { createApartment } from "../scene/apartment";
import { createBeach } from "../scene/beach";
import { createStage } from "../scene/create-stage";
import { createDaylight } from "../scene/daylight";
import { makePart } from "../scene/shapes";
import { filmCamera } from "./film-camera";
import { filmVisuals } from "./film-looks";
import { createFilmSet } from "./film-set";
import { filmLog, filmState } from "./film-state";
import { headOf } from "./head";
import { drawWords } from "./overlay";

declare global {
  interface Window {
    film?: {
      open(job: FilmJob): Promise<void>;
      /** One picture as a JPEG, in base64. */
      frame(index: number): string;
    };
  }
}

const visuals = filmVisuals(VISUALS);
const { film } = visuals;

async function open(job: FilmJob): Promise<(index: number) => string> {
  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(job.width, job.height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = visuals.renderer.exposure;
  renderer.outputColorSpace = SRGBColorSpace;

  const stage = createStage(visuals);
  stage.camera.fov = film.fieldOfView;
  stage.camera.aspect = job.width / job.height;
  stage.camera.updateProjectionMatrix();
  const apartment = createApartment(visuals);
  const [mando, kimi] = await Promise.all([findMando(visuals), findKimi(visuals)]);
  const director = createFilmSet(apartment, visuals, { mando, kimi });
  const daylight = createDaylight(stage, apartment, visuals);
  stage.scene.add(apartment.group, director.group);

  // His mouth opens over the one painted on his face, which shows when it's shut.
  const { color, depth, heightShut, heightOpen, faces } = film.mouth;
  const { at, turn, width } = faces[job.shot.face];
  const mouth = makePart({ shape: "sphere", radius: 1, at, color }, visuals);
  mouth.rotation.z = degrees(turn);
  mouth.castShadow = false;
  mando.pieces.head!.add(mouth);

  const fill = new DirectionalLight(film.fill.color, film.fill.intensity);
  stage.scene.add(fill, fill.target);

  director.apply({ state: filmState(job, visuals), log: filmLog(job) });
  const step = visuals.studio.stepSeconds;
  for (let done = 0; done < film.settles; done += step) director.tick(step);
  daylight.show(director.time);
  // The sky and sea over the walls. It stays still, so it's the same in every shot.
  createBeach(stage, visuals, () => true).show(daylight.at, 0, { width: job.width, height: job.height }, false);

  const picture = document.createElement("canvas");
  picture.width = job.width;
  picture.height = job.height;
  const canvas = picture.getContext("2d")!;
  // The font is only fetched once something asks for it.
  await document.fonts.load(`${film.text.weight} 20px ${film.text.font}`);
  // Where he is now is where the camera aims for the whole shot: following every sway would make people seasick.
  stage.scene.updateMatrixWorld(true);
  const head = headOf(mando, job.shot.pose, visuals);

  return (index) => {
    if (index > 0) director.tick(job.pace / job.fps);
    const open = job.mouth[index] ?? 0;
    mouth.visible = open > 0;
    mouth.scale.set(width, heightShut + (heightOpen - heightShut) * open, depth);
    const { position, look } = filmCamera(job, head, job.frames > 1 ? index / (job.frames - 1) : 0, visuals);
    stage.camera.position.copy(position);
    stage.camera.lookAt(look);
    fill.position.copy(position);
    fill.target.position.copy(look);
    renderer.render(stage.scene, stage.camera);
    canvas.drawImage(renderer.domElement, 0, 0);
    drawWords(canvas, job, index / job.fps, visuals);
    return picture.toDataURL("image/jpeg", film.jpegQuality).split(",")[1]!;
  };
}

let draw: ((index: number) => string) | null = null;
window.film = {
  async open(job) {
    draw = await open(job);
  },
  frame(index) {
    if (!draw) throw new Error("Open a shot before asking for its frames.");
    return draw(index);
  },
};
