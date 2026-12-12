// Whatever he's at in his cloud, all of it stays in the window: in most
// windows the sky ends just over the top of the cloud, so what he throws may
// go no higher than that. Played with his real file, every gag from start to
// end.

import type { MandoActionName } from "@kimi-mando/shared";
import { InstancedMesh, Mesh, Vector3, type Object3D } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { loadMando, type MandoModel } from "../characters/load-mando";
import { degrees, VISUALS } from "../config/visuals";
import { createCloud } from "./cloud";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array };
const { scenes, middle, width, camera, place } = VISUALS.cloud;
const FRAME = 1 / 15;
/** The joke of these two is that the dough is gone from the picture for a while. */
const GONE_ON_PURPOSE = ["doughNeverLands", "tossingAsleep"];
/** There are always a few pixels of sky over the cloud (`place.spare`): as a share of a cloud about as wide as it gets. */
const SKY = place.spare / 650;

let mando: MandoModel;
beforeAll(async () => {
  // The face pictures can't be decoded here (no browser images), which three reports and carries on from.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    (globalThis as Record<string, unknown>).self ??= globalThis;
    const bytes = fs.readFileSync(new URL("../../public/models/mando.glb", import.meta.url));
    mando = await loadMando(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, VISUALS);
  } finally {
    vi.restoreAllMocks();
  }
});

const [cos, sin] = [Math.cos(degrees(camera.down)), Math.sin(degrees(camera.down))];
/** How far over the cloud's middle a point (or the top of a ball there) is in the picture, as a share of the cloud's width. */
function upAt(at: Vector3, radius = 0): number {
  const [y, z] = [at.y - middle[1], at.z - middle[2]];
  // The camera looks down a little, and what's nearer to it looks bigger.
  return ((y * cos - z * sin + radius) * camera.distance) / (camera.distance - (z * cos + y * sin) - radius) / width;
}
/** The same for the top of a thing, or nothing if it can't be over `than`: most of them are far below. */
function topOf(thing: Mesh, than: number): number {
  const { geometry, matrixWorld } = thing;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const ball = geometry.boundingSphere!.clone().applyMatrix4(matrixWorld);
  if (upAt(ball.center, ball.radius) <= than) return -Infinity;
  const points = geometry.getAttribute("position");
  const at = new Vector3();
  let top = -Infinity;
  for (let index = 0; index < points.count; index++) top = Math.max(top, upAt(at.fromBufferAttribute(points, index).applyMatrix4(matrixWorld)));
  return top;
}
const isCloud = (part: Object3D | null, ofCloud: readonly string[]): boolean => part !== null && (ofCloud.includes(part.name) || isCloud(part.parent, ofCloud));

const gags = (Object.entries(scenes) as [MandoActionName, NonNullable<(typeof scenes)[MandoActionName]>][]).flatMap(([scene, { gags }]) => Object.keys(gags).filter((gag) => !GONE_ON_PURPOSE.includes(gag)).map((gag) => [gag, scene] as const));

describe("what he throws in the cloud", () => {
  it.each(gags)("stays in the window: %s", (gag, scene) => {
    const cloud = createCloud(mando, VISUALS);
    const { seconds } = scenes[scene]!.gags[gag]!;
    const ofCloud = scenes[scene]!.ofCloud ?? [];
    let highest = { top: 0.3, name: "", at: 0 };
    for (let at = 0; at < seconds - FRAME; at += FRAME) {
      cloud.update(FRAME, { wanted: scene, atOnce: true, gag, time: null });
      cloud.scene.traverseVisible((part) => {
        if (!(part instanceof Mesh) || part instanceof InstancedMesh || part.material.transparent || isCloud(part, ofCloud)) return;
        const top = topOf(part, highest.top);
        if (top > highest.top) highest = { top, name: part.name || part.parent?.name || "", at };
      });
    }
    expect(highest.top, `${highest.name}, ${highest.at.toFixed(2)} s in`).toBeLessThan(place.top + SKY);
  }, 300_000);
});
