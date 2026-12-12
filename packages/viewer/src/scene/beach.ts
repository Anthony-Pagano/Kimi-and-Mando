// The beach behind the home: a sky with the sun or the moon, a strip of sea,
// and the sand the home stands on. It's one flat picture as big as the window,
// with a little see-through card over it for each thing in the sky and on the
// sea. It keeps its place in the window however the camera turns, as the cloud
// he's in does. It's drawn after the home, and counts as farther off than
// anything, so it's only worked out where nothing is in front of it; then come
// the home's shadows on the sand (the floor, create-stage.ts).
//
// The colours, the sun and the moon go by the time the home's light is at
// (daylight.ts), so they always agree. Everything that drifts goes by real
// seconds, so it's as calm as ever when game time runs fast. Nothing in it
// says anything about the world: it's the same on every day.
//
// This file works out where everything is; beach.glsl draws the sky, the sea
// and the sand, and beach-things.glsl the rest. All places are in CSS pixels from the window's top left, down is more.

import type { EpochMs } from "@kimi-mando/shared";
import { Color, Group, LinearSRGBColorSpace, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from "three";
import type { BeachLook, Visuals } from "../config/visuals";
import pictureCode from "./beach.glsl?raw";
import thingsCode from "./beach-things.glsl?raw";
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
  const { skyline, shore, sun, highest, roomUnder, underNeeds, islands, islandSize } = visuals.beach;
  const { needs } = topCorners(width, height, visuals);
  const { ends } = visuals.cloud.place;
  const { height: home, lower } = homeIn(width, height, visuals);
  const middle = height / 2 + lower;
  /** How far down the skyline is: so tall is the sky. */
  const sky = middle - home * skyline;
  const radius = Math.min(sun.most, Math.max(sun.least, sky * sun.size));
  /** How far down the middle of the sun is when it's right under his needs. */
  const underThem = needs.foot + underNeeds + radius;
  const island = Math.min(width * islandSize.width, sky * islandSize.height);
  const his = cloudPlace(width, height, visuals);
  return {
    home,
    sky,
    shore: middle - home * shore,
    radius,
    /** How far down his needs go. */
    needsFoot: needs.foot,
    highest: underThem < sky * roomUnder ? underThem : sky * highest,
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
  const { clouds, cloudSeconds, cloudMost } = visuals.beach;
  const { sky, needsFoot } = places;
  return clouds.map(({ at, up, size, speed }) => {
    const half = Math.min(sky * size, width * cloudMost.share, cloudMost.pixels);
    // It comes in wholly from the left, and goes out wholly at the right.
    const way = width + 2 * half;
    const x = ((at + (seconds * speed) / cloudSeconds) % 1) * way - half;
    // From just over the skyline to just under his needs, if there's room there.
    const lowest = sky * 0.88;
    const highest = Math.min(sky * 0.7, needsFoot + visuals.beach.underNeeds + half * 0.75);
    return { x, y: lowest - (lowest - Math.min(lowest, highest)) * up, half };
  });
}

const COLOURS = ["top", "middle", "low", "cloud", "cloudFoot", "sun", "moon", "glow", "island", "trunk", "boat", "sail", "seaFar", "sea", "foam", "sandFar", "sand"] as const satisfies readonly (keyof BeachLook)[];

/** What can be on a card, from the farthest to the nearest, and how far each card reaches from the thing's place: left and right, up, and down, next to its size. */
const THINGS = {
  // Their light reaches much farther than they do.
  sun: { beside: 8, up: 8, down: 8 },
  moon: { beside: 8, up: 8, down: 8 },
  cloud: { beside: 1.1, up: 0.85, down: 0.1 },
  palm: { beside: 0.8, up: 1.3, down: 0.1 },
  island: { beside: 1.05, up: 0.4, down: 0.05 },
  gleam: { beside: 1.7, up: 0, down: 12 },
  boat: { beside: 0.7, up: 1.3, down: 0.1 },
} as const;
type ThingName = keyof typeof THINGS;
const ORDER = Object.keys(THINGS) as ThingName[];

/** One card, with the thing on it. */
export interface Thing {
  readonly name: ThingName;
  readonly card: Mesh<PlaneGeometry, ShaderMaterial>;
  /** Puts it at a place, so big (in CSS pixels), with so much of it there (0 to 1: none of it isn't drawn at all). `extra` is what else its picture has to know. */
  put(x: number, y: number, size: number, strength: number, extra?: number): void;
}

/** Puts a card in its place in the window. It's as far off as can be: anything drawn already is in front of it. */
const CARD_CODE = `
varying vec2 at;
uniform vec2 size;
uniform vec4 card; // its left, top, right and bottom
void main() {
  at = mix(card.xy, card.zw, vec2(uv.x, 1.0 - uv.y));
  gl_Position = vec4(at.x / size.x * 2.0 - 1.0, 1.0 - at.y / size.y * 2.0, 1.0, 1.0);
}`;

export interface Beach {
  /** The sky, the sea and the sand, and the things over them. */
  readonly group: Group;
  readonly picture: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly things: readonly Thing[];
  /**
   * Call every frame. `time`: what the home's light is at (null: not known
   * yet, so it's noon). `seconds`: the real ones since the last frame. The
   * window's size is in CSS pixels. `cloudThere`: the cloud he's in is in the
   * sky.
   */
  show(time: EpochMs | null, seconds: number, window: { readonly width: number; readonly height: number }, cloudThere: boolean): void;
}

/** `calm` says whether whoever is watching asked their browser for less motion: then nothing drifts, and only the time of day changes the picture. */
export function createBeach(stage: Stage, visuals: Visuals, calm: () => boolean = () => false): Beach {
  const { beach } = visuals;
  const { clouds, islands, stars, bends, foam, boat, clear } = beach;
  /** What all the pictures share: change it here, and it changes in each. */
  const uniforms = {
    ...(Object.fromEntries(COLOURS.map((name) => [name, { value: new Color() }])) as Record<(typeof COLOURS)[number], { value: Color }>),
    size: { value: new Vector2(1, 1) },
    home: { value: 1 },
    stars: { value: 0 },
    skyline: { value: 0 },
    shore: { value: 0 },
    bends: { value: bends.map(() => new Vector3()) },
    wave: { value: 0 },
    apart: { value: stars.apart },
    twinkle: { value: 0 },
    starList: { value: stars.list.map((star) => (star ? new Vector4(...star) : new Vector4())) },
  };
  const group = new Group();
  const flat = new PlaneGeometry(1, 1);
  // The colours come out just as they are in the config, and it hides nothing that's drawn later.
  const plain = { vertexShader: CARD_CODE, depthWrite: false, toneMapped: false };

  const whole = new Vector4();
  const picture = new Mesh(flat, new ShaderMaterial({ ...plain, uniforms: { ...uniforms, card: { value: whole } }, defines: { STARS: stars.list.length }, fragmentShader: pictureCode }));
  // The last of the solid things to be drawn, so the home is in front of it already.
  picture.renderOrder = 1;

  function makeThing(name: ThingName): Thing {
    const [corners, place, extra] = [new Vector4(), new Vector4(), { value: 1 }];
    const material = new ShaderMaterial({ ...plain, transparent: true, uniforms: { ...uniforms, card: { value: corners }, place: { value: place }, extra }, defines: { [name.toUpperCase()]: "" }, fragmentShader: thingsCode });
    const card = new Mesh(flat, material);
    // The first of the see-through things, from the farthest to the nearest, all before the shadows on the sand.
    card.renderOrder = stage.floor.renderOrder - ORDER.length + ORDER.indexOf(name);
    const { beside, up, down } = THINGS[name];
    return {
      name,
      card,
      put(x, y, size, strength, more = 1) {
        card.visible = strength > 0;
        place.set(x, y, size, strength);
        extra.value = more;
        corners.set(x - beside * size - 2, y - up * size - 2, x + beside * size + 2, y + down * size + 2);
      },
    };
  }
  const [sun, moon, gleam, sailing] = [makeThing("sun"), makeThing("moon"), makeThing("gleam"), makeThing("boat")];
  const [drifting, palms, hills] = [clouds.map(() => makeThing("cloud")), islands.map(() => makeThing("palm")), islands.map(() => makeThing("island"))];
  const things = [sun, moon, ...drifting, ...palms, ...hills, gleam, sailing];
  group.add(picture, ...things.map(({ card }) => card));
  // Where they are is worked out on the graphics card, so three.js can't tell whether they're in view.
  for (const each of group.children) each.frustumCulled = false;
  stage.scene.add(group);

  const { size } = uniforms;
  let places: BeachPlaces | null = null;
  /** The shown time that the colours, the sun and the moon are right for. Undefined: they aren't yet, for a window of this size. */
  let litFor: EpochMs | null | undefined;
  /** The real seconds everything has drifted for. */
  let drifted = 0;
  /** How far the small clouds have made way for his, from 0 to 1. Not known before the first frame. */
  let away: number | null = null;

  /** Puts what stays in its place there, in a window of a new size. */
  function place(width: number, height: number): BeachPlaces {
    size.value.set(width, height);
    whole.set(0, 0, width, height);
    const found = beachPlaces(width, height, visuals);
    uniforms.home.value = found.home;
    uniforms.skyline.value = found.sky;
    uniforms.shore.value = found.shore;
    bends.forEach(({ far, often, from }, index) => uniforms.bends.value[index]!.set(far * found.home, (often * 2 * Math.PI) / found.home, from * 2 * Math.PI));
    found.islands.forEach(({ x, wide, tall, palm }, index) => {
      hills[index]!.put(x, found.sky, wide, 1, tall / wide);
      palms[index]!.put(palm.x, palm.y, palm.tall, 1, palm.leans);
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
    const day = sunAt(hour, places, width, visuals);
    const night = moonAt(hour, places, width, visuals);
    sun.put(day?.x ?? 0, day?.y ?? 0, places.radius, day ? 1 : 0);
    moon.put(night?.x ?? 0, night?.y ?? 0, night?.radius ?? 1, night ? uniforms.stars.value : 0);
    // The lower the sun, the more of its light lies on the water; none at all as it's gone.
    const { sky, radius, highest } = places;
    const high = day ? (sky + radius - day.y) / (sky + radius - highest) : 0;
    gleam.put(day?.x ?? 0, sky, radius, Math.min(1, high * 12) * Math.min(1, Math.max(0, 1.5 - high * 2)));
  }

  return {
    group,
    picture,
    things,
    show(time, seconds, { width, height }, cloudThere) {
      if (places === null || size.value.x !== width || size.value.y !== height) [places, litFor] = [place(width, height), undefined];
      // Mixing all the colours is too much to do every frame for a time that has hardly moved.
      if (litFor === undefined || litFor === null || time === null ? litFor !== time : Math.abs(time - litFor) >= beach.moves * 1000) {
        light(time, width, places);
        litFor = time;
      }
      if (!calm()) drifted += seconds;
      const wanted = cloudThere ? 1 : 0;
      const step = seconds / clear.seconds;
      away = away === null ? wanted : away + Math.min(step, Math.max(-step, wanted - away));
      const { his } = places;
      smallClouds(drifted, places, width, visuals).forEach(({ x, y, half }, index) => {
        // Pixels between its side and his cloud's, or less than 0.
        const gap = Math.max(his.from - (x + half), x - half - his.to);
        const near = 1 - Math.min(1, Math.max(0, gap / clear.over));
        drifting[index]!.put(x, y, half, beach.cloudStrength * (1 - near * away!), clouds[index]!.right ? 1 : -1);
      });
      const turns = (every: number): number => (drifted / every) % 1;
      const bob = boat.bob * Math.sin(2 * Math.PI * turns(boat.bobSeconds));
      // It too comes in from past one side and goes out past the other.
      const way = width + 2 * places.boat;
      sailing.put(((boat.at + drifted / boat.seconds) % 1) * way - places.boat, places.sky + places.boat * boat.under + bob, places.boat, 1);
      uniforms.wave.value = foam.far * places.home * Math.sin(2 * Math.PI * turns(foam.seconds));
      uniforms.twinkle.value = turns(stars.seconds);
    },
  };
}
