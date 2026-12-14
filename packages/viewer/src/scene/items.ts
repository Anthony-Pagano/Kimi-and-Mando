// The things in the flat that go with his hobbies, each in its place. The
// world says which are there; this gets the model of each, once, and puts it
// up. If one turns up while someone's watching, what stood there shrinks away
// and the new one pops up in a puff. On a page that's opened later, or as
// someone looks back, what was there then is simply there.
//
// With nothing to show, all this does each frame is look at one number.

import type { HobbyItem } from "@kimi-mando/shared";
import { Box3, Group, Mesh, Object3D, Vector3, type BufferGeometry, type Material, type Raycaster } from "three";
import { degrees, type ItemPlace, type Part, type Vec3, type Visuals } from "../config/visuals";
import type { WorldUpdate } from "../data/feed";
import { fitItem } from "./item-places";
import type { ItemModel } from "./item-model";
import type { LoadItem } from "./load-item";
import { createParticles, type Particles } from "./particles";
import { asOne, makePart } from "./shapes";

/** One that's standing in the flat, as someone points at it. */
export interface PointedAt {
  readonly item: HobbyItem;
  /** How far it is from the camera. */
  readonly distance: number;
  /** The middle of its top, in the room. */
  readonly top: Vector3;
  /** Whether it's still there. */
  there(): boolean;
}

export interface Items {
  /** All of it: add this to the scene. */
  readonly group: Group;
  /** Takes in a world update: which things are in the flat now. */
  show(update: Pick<WorldUpdate, "state" | "backlog" | "jump">): void;
  /** Call it every frame. */
  update(seconds: number): void;
  /** The thing a ray from the camera meets first, or null. */
  at(ray: Raycaster): PointedAt | null;
}

/** One whose model has been asked for: on its way, here (`holder` is it, with its stand), or not to be had for now. */
interface Known {
  readonly item: HobbyItem;
  holder: Group | null;
  /** The room it takes up, at its full size. */
  box: Box3;
  /** When to ask again, if it couldn't be had; Infinity while it's on its way or here. */
  retryAt: number;
  /** When it was last to be shown. */
  wantedAt: number;
}

/** One of the places. */
interface Place {
  readonly spec: ItemPlace;
  /** What should stand there, and what does. They differ while the model is on its way, or the old one is still going. */
  wanted: Known | null;
  shown: Known | null;
  /** Whether it changes before our eyes, or at once. */
  gently: boolean;
  /** How far what stands there has grown, from 0 to 1. */
  grown: number;
  /** The puff things come in here, and the point it comes from. Made the first time one does: most visitors never see it. */
  puff: { readonly particles: Particles<ItemPop>; readonly from: Object3D } | null;
}

type ItemPop = keyof Visuals["items"]["pops"];
/** Nothing can be drawn at no size at all. */
const SMALLEST = 1e-3;

/** Its size as it grows: quickly at first, a little too far, and back. `over` says how far. */
const popped = (share: number, over: number): number => 1 + (over + 1) * (share - 1) ** 3 + over * (share - 1) ** 2;

/** The small stand under a low thing: a round-edged top on four legs. */
function buildStand([width, height, depth]: Vec3, visuals: Visuals): Group {
  const { top, legs } = visuals.items.stand;
  const [x, z] = [width / 2 - legs.inside, depth / 2 - legs.inside];
  const parts: Part[] = [
    { shape: "box", size: [width, top.thick, depth], round: top.round, at: [0, height - top.thick / 2, 0], color: top.color },
    ...[[x, z], [-x, z], [x, -z], [-x, -z]].map(([legX, legZ]): Part => ({ shape: "cylinder", radius: legs.radius, height: height - top.thick / 2, at: [legX!, (height - top.thick / 2) / 2, legZ!], color: legs.color })),
  ];
  const stand = new Group();
  for (const part of parts) stand.add(makePart(part, visuals));
  // One shape for the graphics card to draw, like the thing on it.
  asOne(stand, visuals);
  for (const part of stand.children) part.castShadow = part.receiveShadow = true;
  return stand;
}

/** `calm`: whoever is watching asked their browser for less motion, so nothing pops. */
export function createItems(load: LoadItem, visuals: Visuals, calm: () => boolean = () => false): Items {
  const { places: specs, comes, pops, retrySeconds, keepSeconds, reach } = visuals.items;
  const group = new Group();
  group.name = "items";
  const places = specs.map((spec): Place => ({ spec, wanted: null, shown: null, gently: false, grown: 1, puff: null }));
  /** By when he asked for it. */
  const known = new Map<number, Known>();
  let elapsed = 0;
  let opened = false;

  /** Stands a model in its place, out of sight for now. */
  function putUp(one: Known, { spec }: Place, { mesh, size }: ItemModel): void {
    const { scale, stand, back } = fitItem(size, spec, visuals);
    const holder = new Group();
    mesh.scale.setScalar(scale);
    const inPlace = new Group();
    inPlace.position.z = -back;
    if (stand) {
      mesh.position.y = stand[1];
      inPlace.add(buildStand(stand, visuals));
    }
    inPlace.add(mesh);
    holder.add(inPlace);
    holder.position.set(spec.at[0], visuals.apartment.floorThickness, spec.at[1]);
    holder.rotation.y = degrees(spec.facing);
    holder.updateMatrixWorld(true);
    one.box = new Box3().setFromObject(holder);
    holder.visible = false;
    one.holder = holder;
    group.add(holder);
  }

  function ask(one: Known, place: Place): void {
    one.retryAt = Infinity;
    load(one.item).then(
      (model) => {
        // Thrown away in the meantime.
        if (known.get(one.item.askedAt) !== one) return discard(model.mesh);
        putUp(one, place, model);
        settle(place);
      },
      (error: unknown) => {
        console.info(`Couldn't show his thing for ${one.item.hobby}, so the flat stays as it is:`, error instanceof Error ? error.message : error);
        one.retryAt = elapsed + retrySeconds;
      },
    );
  }

  /** Takes it out of the flat, and frees what the graphics card keeps of it. */
  function discard(object: Object3D): void {
    object.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      (part.geometry as BufferGeometry).dispose();
      (part.material as Material).dispose();
    });
    object.removeFromParent();
  }

  /** Has the right thing stand there at once, if there's nothing to see of the change and its model is here. */
  function settle(place: Place): void {
    const { wanted, shown, gently } = place;
    if (gently || wanted === shown || (wanted && !wanted.holder)) return;
    swap(place);
    grow(place, 1);
  }

  function swap(place: Place): void {
    if (place.shown) place.shown.holder!.visible = false;
    place.shown = place.wanted;
    if (place.shown) place.shown.holder!.visible = true;
  }

  function grow(place: Place, grown: number): void {
    place.grown = Math.max(0, Math.min(1, grown));
    place.shown?.holder!.scale.setScalar(Math.max(SMALLEST, popped(place.grown, comes.over)));
  }

  /** The puff it comes in, from the middle of it. */
  function burst(place: Place): void {
    if (!place.puff) {
      const from = new Object3D();
      place.puff = { from, particles: createParticles<ItemPop>(() => from, visuals, Math.random, pops) };
      group.add(place.puff.particles.group, from);
    }
    const { particles, from } = place.puff;
    place.shown!.box.getCenter(from.position);
    particles.burst(Object.keys(pops) as ItemPop[]);
  }

  /** Moves a change before our eyes on: first what's there goes, then the new one comes. */
  function change(place: Place, seconds: number): void {
    const { wanted, shown } = place;
    if (wanted === shown) {
      if (place.grown < 1) grow(place, place.grown + seconds / comes.seconds);
      return;
    }
    // What's there stays until there's something to take its place.
    if (wanted && !wanted.holder) return;
    if (shown && place.grown > 0) return grow(place, place.grown - seconds / comes.goesSeconds);
    swap(place);
    grow(place, 0);
    if (place.shown) burst(place);
  }

  return {
    group,
    show({ state, backlog, jump }) {
      const here = (state.workshop?.items ?? []).filter((item) => item.state === "here");
      if (here.length === 0 && known.size === 0) {
        opened = true;
        return;
      }
      // Nothing pops up for what happened before the page was opened, or as someone goes to another moment.
      const gently = opened && !backlog && !jump && !calm();
      opened = true;
      places.forEach((place, index) => {
        // Should there ever be two in one place, the newest.
        const item = here.filter((each) => each.place === index).reduce<HobbyItem | null>((last, each) => (last && last.askedAt > each.askedAt ? last : each), null);
        const one = item && (known.get(item.askedAt) ?? { item, holder: null, box: new Box3(), retryAt: elapsed, wantedAt: elapsed });
        if (one) known.set(one.item.askedAt, one);
        if (one !== place.wanted || !gently) place.gently = gently;
        place.wanted = one;
        if (!gently) place.puff?.particles.startOver();
        if (one && one.retryAt <= elapsed) ask(one, place);
        settle(place);
        if (!place.gently && place.shown === place.wanted) grow(place, 1);
      });
    },
    update(seconds) {
      if (known.size === 0) return;
      elapsed += seconds;
      for (const place of places) {
        if (place.gently) change(place, seconds);
        place.puff?.particles.update(seconds);
        const { wanted, shown } = place;
        for (const one of [wanted, shown]) if (one) one.wantedAt = elapsed;
        if (wanted && wanted.retryAt <= elapsed) ask(wanted, place);
      }
      for (const [askedAt, one] of known) {
        // One that couldn't be had is remembered until it's time to ask again, or going back and forth would ask each time.
        if (elapsed - one.wantedAt < keepSeconds || (one.retryAt !== Infinity && one.retryAt > elapsed)) continue;
        known.delete(askedAt);
        if (one.holder) discard(one.holder);
      }
    },
    at(ray) {
      let nearest: PointedAt | null = null;
      for (const { shown } of places) {
        if (!shown) continue;
        const hit = ray.ray.intersectBox(shown.box.clone().expandByScalar(reach), new Vector3());
        const distance = hit?.distanceTo(ray.ray.origin) ?? Infinity;
        if (distance >= (nearest?.distance ?? Infinity)) continue;
        const { min, max } = shown.box;
        nearest = { item: shown.item, distance, top: new Vector3((min.x + max.x) / 2, max.y, (min.z + max.z) / 2), there: () => places.some((place) => place.shown === shown) };
      }
      return nearest;
    },
  };
}
