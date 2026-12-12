// The beach behind the home: a sky with the sun or the moon, a strip of sea,
// and the sand the home stands on. It's one flat picture as big as the window
// (2 triangles), which keeps its place in the window however the camera turns,
// as the cloud he's in does. It's drawn after the home, and counts as farther
// off than anything, so it's only worked out where nothing is in front of it;
// then come the home's shadows on the sand (the floor, create-stage.ts).
//
// The colours, the sun and the moon go by the time the home's light is at
// (daylight.ts), so they always agree. Everything that drifts goes by real
// seconds, so it's as calm as ever when game time runs fast. Nothing in it
// says anything about the world: it's the same on every day.
//
// This file works out where everything is; beach.glsl draws it. All places
// are in CSS pixels from the window's top left, down is more.

import type { EpochMs } from "@kimi-mando/shared";
import { Color, LinearSRGBColorSpace, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import type { BeachLook, Visuals } from "../config/visuals";
import picture from "./beach.glsl?raw";
import { cloudPlace, topCorners } from "./cloud";
import type { Stage } from "./create-stage";
import { between, hourOf, lookAtHour } from "./daylight";
import { homeIn } from "./fit-camera";

/** Something round in the sky: where its middle is, and how big half of it is across. */
export interface Round {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** Where everything that stays in its place is, in a window this big. */
export function beachPlaces(width: number, height: number, visuals: Visuals) {
  const { skyline, shore, sun, highest, underNeeds, islands, islandSize } = visuals.beach;
  const { needs, counts } = topCorners(width, visuals);
  const { ends } = visuals.cloud.place;
  const { height: home, lower } = homeIn(width, height, visuals);
  const middle = height / 2 + lower;
  /** How far down the skyline is: so tall is the sky. */
  const sky = middle - home * skyline;
  const radius = Math.min(sun.most, Math.max(sun.least, sky * sun.size));
  const island = Math.min(width * islandSize.width, sky * islandSize.height);
  const his = cloudPlace(width, height, visuals);
  return {
    home,
    sky,
    shore: middle - home * shore,
    radius,
    // In a narrow window the needs and the counts reach all the way across: the sun stays under them.
    highest: width < needs.width + counts.width ? needs.foot + underNeeds + radius : sky * highest,
    /** How far across the small clouds keep clear of the cloud he's in. */
    his: { from: his.x - ends * his.width, to: his.x + ends * his.width },
    islands: islands.map(({ at, half: [wide, tall], palm, palmTall, leans }) => {
      const x = width * at;
      return { x, wide: wide! * island, tall: tall! * island, palm: { x: x + palm * island, y: sky - tall! * 0.7 * island, tall: palmTall * island, leans } };
    }),
    boat: islandSize.boat * island,
  };
}
export type BeachPlaces = ReturnType<typeof beachPlaces>;

/** How far it is on its way, from 0 as it comes up to 1 as it goes down. */
const onItsWay = (hour: number, [up, down]: readonly number[]): number => ((((hour - up!) % 24) + 24) % 24) / (down! - up!);
/** How high it is after that share of its way, from 0 (the skyline) to 1. */
const highAt = (way: number, steep: number): number => Math.sin(Math.PI * Math.min(1, way)) ** steep;

/** Where the sun is at an hour of the clock, or null while it's down. */
export function sunAt(hour: number, places: BeachPlaces, width: number, visuals: Visuals): Round | null {
  const { sun, steep } = visuals.beach;
  const way = onItsWay(hour, sun.hours);
  if (way >= 1) return null;
  const [from, to] = sun.across;
  // From wholly under the skyline to wholly under it again.
  const { sky, radius, highest } = places;
  return { x: width * (from! + (to! - from!) * way), y: sky + radius - (sky + radius - highest) * highAt(way, steep), radius };
}

/** The same for the moon, which begins at the top of its way. */
export function moonAt(hour: number, places: BeachPlaces, width: number, visuals: Visuals): Round | null {
  const { moon, steep } = visuals.beach;
  const way = onItsWay(hour, moon.hours);
  if (way >= 1) return null;
  const [from, to] = moon.across;
  const { sky, highest } = places;
  const radius = places.radius * moon.size;
  return { x: width * (from! + (to! - from!) * way), y: sky + radius - (sky + radius - highest) * highAt(0.5 + way / 2, steep), radius };
}

/** The small clouds after so many seconds: where the middle of each one's foot is, and how wide half of it is. */
export function smallClouds(seconds: number, places: BeachPlaces, width: number, visuals: Visuals): readonly { readonly x: number; readonly y: number; readonly half: number }[] {
  const { clouds, cloudSeconds } = visuals.beach;
  const { sky } = places;
  return clouds.map(({ at, up, size, speed }) => {
    const half = Math.min(sky * size, width * 0.15);
    // It comes in wholly from the left, and goes out wholly at the right.
    const way = width + 2 * half;
    const x = ((at + (seconds * speed) / cloudSeconds) % 1) * way - half;
    // From just over the skyline to just under his needs, if there's room there.
    const lowest = sky * 0.88;
    const highest = Math.min(sky * 0.7, topCorners(width, visuals).needs.foot + visuals.beach.underNeeds + half * 0.75);
    return { x, y: lowest - (lowest - Math.min(lowest, highest)) * up, half };
  });
}

const COLOURS = ["top", "middle", "low", "cloud", "cloudFoot", "sun", "moon", "glow", "island", "trunk", "boat", "sail", "seaFar", "sea", "foam", "sandFar", "sand"] as const satisfies readonly (keyof BeachLook)[];

export interface Beach {
  readonly picture: Mesh<PlaneGeometry, ShaderMaterial>;
  /**
   * Call every frame. `time`: what the home's light is at (null: not known
   * yet, so it's noon). `seconds`: the real ones since the last frame. The
   * window's size is in CSS pixels, with how many dots the canvas has for each.
   * `cloudThere`: the cloud he's in is in the sky.
   */
  show(time: EpochMs | null, seconds: number, window: { readonly width: number; readonly height: number; readonly ratio: number }, cloudThere: boolean): void;
}

/** `calm` says whether whoever is watching asked their browser for less motion: then nothing drifts, and only the time of day changes the picture. */
export function createBeach(stage: Stage, visuals: Visuals, calm: () => boolean = () => false): Beach {
  const { beach } = visuals;
  const { clouds, islands, stars, bends, foam, boat, clear } = beach;
  const uniforms = {
    ...(Object.fromEntries(COLOURS.map((name) => [name, { value: new Color() }])) as Record<(typeof COLOURS)[number], { value: Color }>),
    ratio: { value: 1 },
    height: { value: 1 },
    home: { value: 1 },
    stars: { value: 0 },
    skyline: { value: 0 },
    shore: { value: 0 },
    bends: { value: bends.map(() => new Vector3()) },
    sunAt: { value: new Vector4() },
    moonAt: { value: new Vector4() },
    gleam: { value: new Vector3() },
    clouds: { value: clouds.map(() => new Vector4()) },
    islands: { value: islands.map(() => new Vector4()) },
    palms: { value: islands.map(() => new Vector4()) },
    boatAt: { value: new Vector3() },
    wave: { value: 0 },
    apart: { value: stars.apart },
    twinkle: { value: 0 },
    starList: { value: stars.list.map((star) => (star ? new Vector4(...star) : new Vector4())) },
  };
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms,
      defines: { CLOUDS: clouds.length, ISLANDS: islands.length, STARS: stars.list.length },
      // Over the whole window, and as far off as can be: anything drawn already is in front of it.
      vertexShader: "void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }",
      fragmentShader: picture,
      depthWrite: false,
      // The colours come out just as they are in the config.
      toneMapped: false,
    }),
  );
  // It's always in view, and the last of the solid things to be drawn.
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  stage.scene.add(mesh);

  let size = new Vector2();
  let places: BeachPlaces | null = null;
  /** The real seconds everything has drifted for. */
  let drifted = 0;
  /** How far the small clouds have made way for his, from 0 to 1. Not known before the first frame. */
  let away: number | null = null;

  /** Puts what stays in its place there, in a window of a new size. */
  function place(width: number, height: number): BeachPlaces {
    size = size.set(width, height);
    const found = beachPlaces(width, height, visuals);
    uniforms.height.value = height;
    uniforms.home.value = found.home;
    uniforms.skyline.value = found.sky;
    uniforms.shore.value = found.shore;
    bends.forEach(({ far, often, from }, index) => uniforms.bends.value[index]!.set(far * found.home, (often * 2 * Math.PI) / found.home, from * 2 * Math.PI));
    found.islands.forEach(({ x, wide, tall, palm }, index) => {
      uniforms.islands.value[index]!.set(x, found.sky, wide, tall);
      uniforms.palms.value[index]!.set(palm.x, palm.y, palm.tall, palm.leans);
    });
    return found;
  }

  const end = new Color();
  // Mixed as the numbers in the config, not as light, like the fades in the picture itself.
  const blend = (color: Color, from: string, to: string, share: number): Color => color.setStyle(from, LinearSRGBColorSpace).lerp(end.setStyle(to, LinearSRGBColorSpace), share);

  function light(time: EpochMs | null, width: number, places: BeachPlaces): void {
    const hour = time === null ? 12 : hourOf(time, visuals.history.timeZone);
    const { from, to, share } = lookAtHour(hour, visuals);
    const [one, other] = [from.beach, to.beach];
    for (const name of COLOURS) blend(uniforms[name].value, one[name], other[name], share);
    uniforms.stars.value = between(one.stars, other.stars, share);
    const { material } = stage.floor;
    // The shadows are mixed as light, as three.js does for its own materials.
    material.color.set(one.shadow).lerp(end.set(other.shadow), share);
    material.opacity = between(one.shade, other.shade, share);
    const sun = sunAt(hour, places, width, visuals);
    const moon = moonAt(hour, places, width, visuals);
    uniforms.sunAt.value.set(sun?.x ?? 0, sun?.y ?? 0, sun?.radius ?? 1, sun ? 1 : 0);
    uniforms.moonAt.value.set(moon?.x ?? 0, moon?.y ?? 0, moon?.radius ?? 1, moon ? uniforms.stars.value : 0);
    // The lower the sun, the more of its light lies on the water; none at all as it's gone.
    const { sky, radius, highest } = places;
    const high = sun ? (sky + radius - sun.y) / (sky + radius - highest) : 0;
    uniforms.gleam.value.set(sun?.x ?? 0, radius, Math.min(1, high * 12) * Math.min(1, Math.max(0, 1.5 - high * 2)));
  }

  return {
    picture: mesh,
    show(time, seconds, { width, height, ratio }, cloudThere) {
      if (places === null || size.x !== width || size.y !== height) places = place(width, height);
      uniforms.ratio.value = ratio;
      light(time, width, places);
      if (!calm()) drifted += seconds;
      const wanted = cloudThere ? 1 : 0;
      const step = seconds / clear.seconds;
      away = away === null ? wanted : away + Math.min(step, Math.max(-step, wanted - away));
      const { his } = places;
      smallClouds(drifted, places, width, visuals).forEach(({ x, y, half }, index) => {
        // Pixels between its side and his cloud's, or less than 0.
        const gap = Math.max(his.from - (x + half), x - half - his.to);
        const near = 1 - Math.min(1, Math.max(0, gap / clear.over));
        uniforms.clouds.value[index]!.set(x, y, clouds[index]!.right ? half : -half, beach.cloudStrength * (1 - near * away!));
      });
      const turns = (every: number): number => (drifted / every) % 1;
      const bob = boat.bob * Math.sin(2 * Math.PI * turns(boat.bobSeconds));
      // It too comes in from past one side and goes out past the other.
      const way = width + 2 * places.boat;
      uniforms.boatAt.value.set(((boat.at + drifted / boat.seconds) % 1) * way - places.boat, places.sky + places.boat * 0.22 + bob, places.boat);
      uniforms.wave.value = foam.far * places.home * Math.sin(2 * Math.PI * turns(foam.seconds));
      uniforms.twinkle.value = turns(stars.seconds);
    },
  };
}
