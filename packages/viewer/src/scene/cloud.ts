// The cloud in the sky while Mando is out, like a thought bubble, with him in
// it at what he's out for: a second, smaller stage with its own camera and
// its own soft light, drawn over the picture of the home once that's done. So
// it keeps its place in the window however the camera turns, nothing at home
// is ever in front of it, and its light falls on nothing else. The Mando in
// it is a copy of the real one: the same shapes, with clips of his own going.
//
// When it's there is decided elsewhere (characters/director.ts), and so is
// whose turn it is for a gag (characters/gag-turns.ts). What's in it is in
// the config (`cloud.scenes`): each thing's way through an act is a list of
// moments (moving-things.ts), gone through as far as his clip has got.

import type { EpochMs, MandoActionName } from "@kimi-mando/shared";
import {
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { degrees, type CloudAct, type CloudKey, type CloudScene, type Visuals } from "../config/visuals";
import type { MandoModel } from "../characters/load-mando";
import { createMandoAnimator } from "../characters/mando-animator";
import { createMandoClothes } from "../characters/mando-clothes";
import { createMandoFace } from "../characters/mando-face";
import type { CharacterModel } from "../characters/models";
import { lampsAt } from "./daylight";
import { buildThing, createThingMover } from "./moving-things";
import { softPicture } from "./particles";
import { asOne, buildGroup } from "./shapes";

/** What he can be doing in the cloud: the actions with a scene in the config. */
export type CloudSceneName = MandoActionName;

type Drawer = Pick<WebGLRenderer, "render" | "compile" | "getViewport" | "setViewport" | "clearDepth" | "autoClear">;

export interface Cloud {
  /** Any of it is there: he's out of the home as long as it is. */
  readonly there: boolean;
  /** All of it is there, and he's at the start of his plain act: the moment a gag may begin. */
  readonly atStart: boolean;
  /** The gags of the scene that's on. */
  readonly gags: readonly string[];
  /** The scene that's on, and everything in it. For tests. */
  readonly scene: Scene;
  /**
   * Moves it on by `seconds` (call every frame). `wanted` is what he should be
   * seen at in it, or null to have it go away. `atOnce`: no puffing, it's been
   * there a while. `gag` is the one that's on.
   */
  update(seconds: number, now: { readonly wanted: CloudSceneName | null; readonly atOnce?: boolean; readonly gag: string | null; readonly time: EpochMs | null }): void;
  /** Draws it over the picture of the home, in a window (or canvas) this big, in CSS pixels. */
  draw(renderer: Drawer, width: number, height: number): void;
  /** What of it is at this point of a window this big (CSS pixels from its top left): him, the rest of the cloud, or null for nothing. */
  at(x: number, y: number, width: number, height: number): "him" | "cloud" | null;
  /** Gets the graphics card ready for it while the page loads, so it doesn't stop the picture as it first comes. */
  warmUp(renderer: Drawer): void;
}

/**
 * Where the middle of the cloud is in a window this big (from its top left),
 * and how wide it is, all in CSS pixels. If the sky over the home has room for
 * a bigger cloud than the one beside the kitchen wall (a phone held upright),
 * it goes up there.
 */
export function cloudPlace(width: number, height: number, visuals: Visuals): { readonly x: number; readonly y: number; readonly width: number } {
  const { beside, above, counts } = visuals.cloud.place;
  // How tall the home is in the window (scene/fit-camera.ts), and how far down it starts.
  const home = Math.min(height, width / visuals.camera.narrowestShape);
  const sky = (height - home) / 2;
  const size = home * beside.size;
  const big = Math.min(width * above.size, (sky - above.under) * above.fits);
  if (big > size) return { x: width * (1 / 2 + above.across), y: (above.under + sky) / 2, width: big };
  const x = width / 2 + home * beside.at[0];
  const y = height / 2 - home * beside.at[1];
  // In a low window it would reach into the corner with his followers and coins. Left of them is the neon sign, so it goes lower instead.
  const scale = size / visuals.cloud.width;
  const corner = (width - counts.width - x) / scale;
  // How far each ball that reaches under the corner goes up there.
  const tops = visuals.cloud.puffs.map(([across, up, , radius]) => up + Math.sqrt(Math.max(0, radius ** 2 - Math.max(0, corner - across) ** 2)));
  const under = visuals.cloud.puffs.map(([across, , , radius], index) => (across + radius > corner ? counts.foot + tops[index]! * scale : 0));
  return { x, y: Math.max(y, ...under), width: size };
}

/** A copy of him that shares his shapes but has its own colours, so drawing it in another light doesn't get in the way of the first one's. Nothing he holds is in it. */
function copyOf(mando: MandoModel): CharacterModel {
  const root = mando.root.clone(true);
  const pieces: Record<string, Object3D> = {};
  const colours = new Map<unknown, MeshStandardMaterial>();
  const pair = (original: Object3D, copy: Object3D): void => {
    for (const [name, piece] of Object.entries(mando.pieces)) if (piece === original) pieces[name] = copy;
    if (copy instanceof Mesh) {
      const material = copy.material as MeshStandardMaterial;
      if (!colours.has(material)) colours.set(material, material.clone());
      copy.material = colours.get(material)!;
      copy.castShadow = copy.receiveShadow = false;
    }
    original.children.forEach((child, index) => pair(child, copy.children[index]!));
  };
  pair(mando.root, root);
  root.visible = true;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  return { root, pieces };
}

/** One scene, built: its things and what he wears. */
interface Built {
  readonly spec: CloudScene;
  readonly group: Group;
  readonly things: ReadonlyMap<string, Object3D>;
  /** The things that go along with him. */
  readonly along: readonly Object3D[];
  readonly worn: readonly Object3D[];
  /** Where he is if the act doesn't say: in the middle, turned as the scene says. */
  readonly standing: readonly CloudKey[];
  /** The bones of his that can't be seen in it. */
  readonly hidden: readonly Object3D[];
}

export function createCloud(mando: MandoModel, visuals: Visuals): Cloud {
  const config = visuals.cloud;
  const scene = new Scene();
  scene.name = "cloud";
  const { light } = config;
  scene.add(new HemisphereLight(light.sky, light.ground, light.soft));
  const main = new DirectionalLight(light.main, light.strength);
  main.position.set(...light.from);
  scene.add(main);

  const { distance, down, sees } = config.camera;
  const camera = new PerspectiveCamera(MathUtils.radToDeg(2 * Math.atan(sees / 2 / distance)), 1, distance / 4, distance * 2);
  const middle = new Vector3(...config.middle);
  camera.position.set(middle.x, middle.y + distance * Math.sin(degrees(down)), middle.z + distance * Math.cos(degrees(down)));
  camera.lookAt(middle);

  // --- The cloud itself ------------------------------------------------------
  /** Everything, drifting a little. */
  const all = new Group();
  scene.add(all);
  const puffs = [...config.puffs, ...config.trail];
  const puffColour = new MeshStandardMaterial({ ...visuals.matte });
  const balls = new InstancedMesh(new SphereGeometry(1, visuals.rounding.curveSegments, visuals.rounding.curveSegments / 2), puffColour, puffs.length);
  // They move and grow: never left out because of where they were at first.
  balls.frustumCulled = false;
  /** What grows with the cloud, from its middle: the wall, the set and him. */
  const inside = new Group();
  inside.position.copy(middle);
  const wallColour = new MeshBasicMaterial();
  const wall = new Mesh(new CircleGeometry(1, visuals.rounding.curveSegments * 2), wallColour);
  wall.scale.set(...config.wall.half, 1);
  wall.position.set(0, config.wall.up, config.wall.back);
  // The soft glow round it after dark: light from in there.
  const glowColour = new MeshBasicMaterial({ color: config.glow.color, map: softPicture(visuals.softPuffPixels), transparent: true, depthWrite: false });
  const glow = new Mesh(new PlaneGeometry(...config.glow.size), glowColour);
  glow.position.set(0, 0, config.glow.back);
  /** The stage, measured from its floor between his feet. Each scene sets its size and height. */
  const floor = new Group();
  inside.add(wall, glow, floor);
  all.add(balls, inside);

  // --- Him ----------------------------------------------------------------------
  const him = copyOf(mando);
  floor.add(him.root);
  createMandoClothes(him.root).wear(true);
  const face = createMandoFace(him);
  const animator = createMandoAnimator(him.root, mando.clips, visuals);

  // --- What's in it ---------------------------------------------------------------
  const scenes = new Map<CloudSceneName, Built>();
  for (const [name, spec] of Object.entries(config.scenes) as [CloudSceneName, CloudScene][]) {
    const group = new Group();
    group.add(asOne(buildGroup(spec.set, {}, visuals), visuals));
    const things = new Map<string, Object3D>();
    const along: Object3D[] = [];
    for (const [thing, parts] of Object.entries(spec.things)) {
      const shape = asOne(buildThing(thing, parts, visuals), visuals, spec.ofCloud?.includes(thing) ? puffColour : undefined);
      const withHim = spec.goWithHim?.includes(thing) ?? false;
      (withHim ? him.root : group).add(shape);
      if (withHim) along.push(shape);
      things.set(thing, shape);
    }
    const worn = spec.wears.map(({ on, group: piece }) => {
      const shape = asOne(buildGroup(piece, {}, visuals), visuals);
      (him.root.getObjectByName(on) ?? him.pieces.body!).add(shape);
      return shape;
    });
    floor.add(group);
    const hidden = (spec.hides ?? []).flatMap((bone) => him.root.getObjectByName(bone) ?? []);
    scenes.set(name, { spec, group, things, along, worn, hidden, standing: [{ at: 0, on: "set", to: [0, 0, 0], turn: [0, spec.turned, 0] }] });
  }
  all.traverse((part) => {
    part.castShadow = part.receiveShadow = false;
  });

  let on: CloudSceneName | null = null;
  let act: CloudAct | null = null;
  /** How much of it is there, from 0 to 1, and which way it's going. */
  let there = 0;
  let coming = false;
  let seconds = 0;

  function setUp(next: CloudSceneName): void {
    on = next;
    act = null;
    // Back to all of him first: the scenes hide different things.
    for (const { hidden } of scenes.values()) for (const part of hidden) part.visible = true;
    for (const [name, { group, along, worn }] of scenes) for (const each of [group, ...along, ...worn]) each.visible = name === next;
    const { spec, hidden } = scenes.get(next)!;
    for (const part of hidden) part.visible = false;
    const { size, up } = spec.stage ?? { size: 1, up: 0 };
    floor.scale.setScalar(size);
    floor.position.set(-middle.x, up - middle.y, -middle.z);
  }

  /** The size of something that's `share` of the way there: coming, it grows a little too big, then settles. */
  function grown(share: number): number {
    if (!coming) return share;
    const { over } = config.puffing;
    const left = share - 1;
    return Math.max(0, 1 + (over + 1) * left ** 3 + over * left ** 2);
  }

  // Scratch values reused every frame.
  const matrix = new Matrix4();
  const place = new Vector3();
  const size = new Vector3();
  const still = new Quaternion();
  /** Each ball one after the other, the little ones under it first, and what's inside along with them. */
  function showPuffs(): void {
    const { spread, from, insideFrom } = config.puffing;
    puffs.forEach(([x, y, z, radius], index) => {
      const order = ((index + config.trail.length) % puffs.length) / puffs.length;
      const own = MathUtils.clamp((there - order * spread) / (1 - spread), 0, 1);
      // From the middle outwards.
      const out = grown(own);
      balls.setMatrixAt(index, matrix.compose(place.set(x, y, z).multiplyScalar(Math.min(1, from + (1 - from) * out)).add(middle), still, size.setScalar(Math.max(1e-4, radius * out))));
    });
    balls.instanceMatrix.needsUpdate = true;
    inside.scale.setScalar(Math.max(1e-4, grown(MathUtils.clamp((there - insideFrom) / (1 - insideFrom), 0, 1))));
  }

  const mover = createThingMover({ set: floor, right: him.pieces.gripRight!, left: him.pieces.gripLeft!, head: him.pieces.head! });

  const end = new Color();
  const blend = (color: Color, one: string, other: string, share: number): Color => color.set(one).lerp(end.set(other), share);
  function lightUp(time: EpochMs | null): void {
    const dark = time === null ? 0 : lampsAt(time, visuals);
    const { day, night } = config;
    blend(puffColour.color, day.puffs, night.puffs, dark);
    blend(puffColour.emissive, day.puffsGlow, night.puffsGlow, dark);
    blend(wallColour.color, day.wall, night.wall, dark);
    glowColour.opacity = MathUtils.lerp(day.glow, night.glow, dark);
    glow.visible = glowColour.opacity > 0;
  }

  /** The square of the window the cloud's camera fills: its middle, and how wide it is, in CSS pixels. */
  function square(width: number, height: number): { readonly x: number; readonly y: number; readonly side: number } {
    const place = cloudPlace(width, height, visuals);
    return { x: place.x, y: place.y, side: (place.width / config.width) * sees };
  }
  const ray = new Raycaster();
  /** Whether the ray hits something of this that's showing. */
  function hits(part: Object3D): boolean {
    return ray.intersectObject(part, true).some(({ object }) => {
      for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
  }

  return {
    scene,
    get there() {
      return there > 0;
    },
    get atStart() {
      return there === 1 && on !== null && act === scenes.get(on)!.spec.plain && animator.seconds < visuals.gags.startsWithin;
    },
    get gags() {
      return on === null ? [] : Object.keys(scenes.get(on)!.spec.gags);
    },
    update(frame, { wanted, atOnce = false, gag, time }) {
      // Another scene only once this one has gone.
      const scenery = wanted !== null && scenes.has(wanted) ? wanted : null;
      if (there === 0 && scenery !== null && on !== scenery) setUp(scenery);
      coming = scenery !== null && scenery === on;
      if (coming) there = atOnce ? 1 : Math.min(1, there + frame / config.comes);
      else there = Math.max(0, there - frame / config.goes);
      if (there === 0) {
        if (!coming) on = null;
        act = null;
        return;
      }
      seconds += frame;
      const built = scenes.get(on!)!;
      act = (gag === null ? undefined : built.spec.gags[gag]) ?? built.spec.plain;
      animator.play(act.clip);
      animator.update(frame);
      all.position.y = config.drift.height * Math.sin((2 * Math.PI * seconds) / config.drift.seconds);
      showPuffs();
      lightUp(time);
      const into = animator.seconds;
      face.show(act.faces.findLast((each) => each.at <= into)?.face ?? act.faces[0]!.face);
      mover.put(him.root, act.him ?? built.standing, into);
      all.updateMatrixWorld(true);
      mover.look();
      for (const [name, thing] of built.things) mover.put(thing, act.things[name], into);
    },
    draw(renderer, width, height) {
      if (there === 0) return;
      const { x, y, side } = square(width, height);
      const before = renderer.getViewport(new Vector4());
      const { autoClear } = renderer;
      // Over what's drawn already, and in front of all of it. The graphics card counts up from the bottom.
      renderer.setViewport(x - side / 2, height - y - side / 2, side, side);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
      renderer.setViewport(before);
    },
    at(x, y, width, height) {
      if (there === 0) return null;
      const { x: middleX, y: middleY, side } = square(width, height);
      const point = new Vector2((x - middleX) / (side / 2), (middleY - y) / (side / 2));
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
      camera.updateMatrixWorld();
      ray.setFromCamera(point, camera);
      if (hits(him.root)) return "him";
      // The glow round it at night isn't something to click.
      balls.computeBoundingSphere();
      return hits(balls) || hits(wall) || hits(floor) ? "cloud" : null;
    },
    warmUp(renderer) {
      const before = renderer.getViewport(new Vector4());
      renderer.setViewport(0, 0, 1, 1);
      // `compile` gets hidden things ready too.
      renderer.compile(scene, camera);
      renderer.render(scene, camera);
      renderer.setViewport(before);
    },
  };
}
