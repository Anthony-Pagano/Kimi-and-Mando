// The cloud in the sky behind the home while Mando is out, with him in it at
// what he's out for: a second, smaller stage with its own camera and its own
// soft light, drawn once the picture of the home is done. Everything in it
// counts as farther off than anything at home, so the walls stand in front of
// it, and it only covers the empty floor outside, which is what the sky is
// made of. It keeps its place in the window however the camera turns, and its
// light falls on nothing else. The Mando in it is a copy of the real one: the
// same shapes, with clips of his own going.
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
import { homeIn } from "./fit-camera";
import { buildThing, createThingMover } from "./moving-things";
import { softPicture } from "./particles";
import { asOne, buildGroup } from "./shapes";

/** What he can be doing in the cloud: the actions with a scene in the config. */
export type CloudSceneName = MandoActionName;

type Drawer = Pick<WebGLRenderer, "render" | "compile" | "getViewport" | "setViewport" | "autoClear">;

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
   * seen at in it, or null to have it go away. `atOnce`: no rising, it's been
   * there a while. `gag` is the one that's on.
   */
  update(seconds: number, now: { readonly wanted: CloudSceneName | null; readonly atOnce?: boolean; readonly gag: string | null; readonly time: EpochMs | null }): void;
  /** It's gone at once, without going down. */
  startOver(): void;
  /** Draws it behind what's in the picture of the home, in a window (or canvas) this big, in CSS pixels. */
  draw(renderer: Drawer, width: number, height: number): void;
  /** Whether he's at this point of a window this big (CSS pixels from its top left), and nothing else of the cloud is in front of him there. Something at home may be. */
  shows(x: number, y: number, width: number, height: number): boolean;
  /** Gets the graphics card ready for it while the page loads, so it doesn't stop the picture as it first comes. */
  warmUp(renderer: Drawer): void;
}

/** How much of a window's top corners his needs (left) and his followers, coins and rent (right) take up, in a window this big. */
export function topCorners(width: number, height: number, { cloud: { place: { corners } } }: Visuals) {
  return width < corners.narrow || height < corners.low ? corners.small : corners.wide;
}

/**
 * Where the middle of the cloud is in a window this big (from its top left),
 * and how wide it is, all in CSS pixels: over the back wall, as big as the
 * sky there has room for.
 */
export function cloudPlace(width: number, height: number, visuals: Visuals): { readonly x: number; readonly y: number; readonly width: number } {
  const { right, wall, foot, top, ends, most, spare, clear } = visuals.cloud.place;
  const { needs, counts } = topCorners(width, height, visuals);
  const { height: home, lower } = homeIn(width, height, visuals);
  /** How high its middle is, so far from the left. */
  const over = (x: number, size: number): number => height / 2 + lower - home * (wall.up + wall.rises * (right - (x - width / 2) / home)) - foot * size;
  /** Where it would be if it were this big, and how much sky that leaves over it: between the two corners, or under them both. */
  function tried(size: number, under: boolean) {
    let x = Math.min(width / 2 + right * home, width - ends * size);
    if (!under) {
      // What's up beside the right corner stays left of it. Twice, for further left is also further up.
      for (const { side, top } of [...clear.right, ...clear.right]) if (over(x, size) - top * size < counts.foot) x = Math.min(x, width - counts.width - side * size);
    }
    const y = over(x, size);
    const ceiling = under ? counts.foot : x - clear.left * size < needs.width ? needs.foot : spare;
    return { x, y, width: size, sky: y - top * size - ceiling };
  }
  /** The biggest that fits there: half of what's still possible at a time. */
  function biggest(under: boolean) {
    const widest = width * most;
    if (tried(widest, under).sky >= 0) return tried(widest, under);
    let fits = 0;
    for (let step = widest / 2; step > 0.1; step /= 2) if (tried(fits + step, under).sky >= 0) fits += step;
    return tried(fits, under);
  }
  const [between, below] = [biggest(false), biggest(true)];
  return below.width > between.width ? below : between;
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
  /** Its gags that he has the clip for: without it, he'd do something else between that gag's things. */
  readonly gags: readonly string[];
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

/** `calm` says whether whoever is watching asked their browser for less motion: then it doesn't drift. */
export function createCloud(mando: MandoModel, visuals: Visuals, calm: () => boolean = () => false): Cloud {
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
  // All it sees is pressed into the last bit of how far off things can be, behind everything at home.
  camera.updateProjectionMatrix();
  camera.projectionMatrix.premultiply(new Matrix4().makeTranslation(0, 0, config.behind).scale(new Vector3(1, 1, 1 - config.behind)));
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  // --- The cloud itself ------------------------------------------------------
  /** Everything, drifting a little. It grows from its middle. */
  const all = new Group();
  scene.add(all);
  const { puffs } = config;
  const puffColour = new MeshStandardMaterial({ ...visuals.matte });
  const balls = new InstancedMesh(new SphereGeometry(1, visuals.rounding.curveSegments, visuals.rounding.curveSegments / 2), puffColour, puffs.length);
  puffs.forEach(([x, y, z, radius], index) => balls.setMatrixAt(index, new Matrix4().makeTranslation(x, y, z).scale(new Vector3().setScalar(radius))));
  balls.position.copy(middle);
  /** The wall behind him, the glow and the stage. */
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
  const clips = new Set(mando.clips.map(({ name }) => name));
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
    const gags = Object.keys(spec.gags).filter((gag) => clips.has(spec.gags[gag]!.clip));
    scenes.set(name, { spec, gags, group, things, along, worn, hidden, standing: [{ at: 0, on: "set", to: [0, 0, 0], turn: [0, spec.turned, 0] }] });
  }
  all.traverse((part) => {
    part.castShadow = part.receiveShadow = false;
  });

  let on: CloudSceneName | null = null;
  let act: CloudAct | null = null;
  /** How much of it is there, from 0 to 1, and which way it's going. */
  let there = 0;
  let coming = false;
  /** The real seconds it has drifted for. */
  let drifted = 0;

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

  /** Has it up in its place, or part of the way there from behind the home. */
  function rise(): void {
    const { from, over } = config.rises;
    const left = 1 - there;
    const up = coming ? 1 - (over + 1) * left ** 3 + over * left ** 2 : 1 - left ** 2;
    const size = Math.max(1e-4, 1 - left ** 2);
    const drift = config.drift.height * Math.sin((2 * Math.PI * drifted) / config.drift.seconds);
    all.scale.setScalar(size);
    all.position.copy(middle).multiplyScalar(1 - size);
    all.position.y += drift - from * (1 - up);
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
  /** How far along the ray this is, or Infinity if the ray misses all of it that's showing. */
  function hitAt(part: Object3D): number {
    const hit = ray.intersectObject(part, true).find(({ object }) => {
      for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
    return hit?.distance ?? Infinity;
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
      return on === null ? [] : scenes.get(on)!.gags;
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
      if (!calm()) drifted += frame;
      const built = scenes.get(on!)!;
      act = (gag === null ? undefined : built.spec.gags[gag]) ?? built.spec.plain;
      animator.play(act.clip);
      animator.update(frame);
      rise();
      lightUp(time);
      const into = animator.seconds;
      face.show(act.faces.findLast((each) => each.at <= into)?.face ?? act.faces[0]!.face);
      mover.put(him.root, act.him ?? built.standing, into);
      all.updateMatrixWorld(true);
      mover.look();
      for (const [name, thing] of built.things) mover.put(thing, act.things[name], into);
    },
    startOver() {
      there = 0;
      coming = false;
      on = null;
      act = null;
      animator.startOver();
    },
    draw(renderer, width, height) {
      if (there === 0) return;
      const { x, y, side } = square(width, height);
      const before = renderer.getViewport(new Vector4());
      const { autoClear } = renderer;
      // Behind what's drawn already. The graphics card counts up from the bottom.
      renderer.setViewport(x - side / 2, height - y - side / 2, side, side);
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
      renderer.setViewport(before);
    },
    shows(x, y, width, height) {
      if (there === 0) return false;
      const { x: middleX, y: middleY, side } = square(width, height);
      const point = new Vector2((x - middleX) / (side / 2), (middleY - y) / (side / 2));
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return false;
      camera.updateMatrixWorld();
      ray.setFromCamera(point, camera);
      const far = hitAt(him.root);
      return far < Infinity && hitAt(balls) > far;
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
