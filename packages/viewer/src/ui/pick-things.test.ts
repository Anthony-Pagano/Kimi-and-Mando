// @vitest-environment happy-dom
// Pointing at the things for his hobbies, and tapping them.

import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3, type Raycaster } from "three";
import { describe, expect, it } from "vitest";
import { createKimi, createMando } from "../characters/models";
import { VISUALS } from "../config/visuals";
import { listenForPicks } from "./pick";

/** A 200 × 200 canvas, looking at Mando in its middle, with a thing on the right. */
function setUp() {
  const [mando, kimi] = [createMando(VISUALS), createKimi(VISUALS)];
  kimi.root.visible = false;
  const camera = new PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.set(0, 1, 6);
  camera.lookAt(new Vector3(0, 1, 0));
  camera.updateMatrixWorld(true);
  mando.root.updateMatrixWorld(true);
  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect;
  const home = new Group();
  const wall = new Mesh(new BoxGeometry(3, 4, 0.1), new MeshBasicMaterial());
  home.add(wall);
  /** Puts the wall on the right so near. */
  const wallAt = (z: number): void => {
    wall.position.set(2, 1, z);
    home.updateMatrixWorld(true);
  };
  wallAt(-2);
  const [picked, pointed]: [string[], (string | null)[]] = [[], []];
  const things = {
    at: ({ ray }: Raycaster) => (ray.direction.x > 0.1 ? { name: "a board", distance: 6 } : null),
    onPoint: (thing: { name: string; distance: number } | null): void => void pointed.push(thing?.name ?? null),
  };
  listenForPicks(canvas, camera, { mando: mando.root, kimi: kimi.root }, VISUALS, (who) => picked.push(who), undefined, home, things);
  const send = (type: string, x: number, extra: PointerEventInit = {}): void => void canvas.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 100, button: 0, isPrimary: true, pointerType: "mouse", ...extra }));
  const tap = (x: number): void => {
    send("pointerdown", x, { pointerType: "touch", buttons: 1 });
    send("pointerup", x, { pointerType: "touch" });
    send("pointerleave", x, { pointerType: "touch" });
  };
  return { picked, pointed, send, tap, wallAt };
}
const [HIM, THING, NOTHING] = [100, 165, 20];

describe("pointing at a thing", () => {
  it("says which the mouse is over, until it's gone from there", () => {
    const { picked, pointed, send } = setUp();
    for (const x of [THING, NOTHING, THING]) send("pointermove", x);
    send("pointerleave", 250);
    expect(pointed).toEqual(["a board", null, "a board", null]);
    expect(picked).toEqual([]);
  });

  it("leaves it as it is while the camera's being turned", () => {
    const { pointed, send } = setUp();
    send("pointermove", THING, { buttons: 1 });
    expect(pointed).toEqual([]);
  });

  it("says which was tapped, until there's a tap somewhere else", () => {
    const { picked, pointed, tap } = setUp();
    tap(THING);
    expect(pointed).toEqual(["a board"]);
    tap(NOTHING);
    expect(pointed).toEqual(["a board", null]);
    expect(picked).toEqual([]);
  });

  it("closes it as a character is picked", () => {
    const { picked, pointed, tap } = setUp();
    tap(HIM);
    expect([picked, pointed]).toEqual([["mando"], [null]]);
  });

  it("doesn't see one behind a wall, but does see one in front of it", () => {
    const { pointed, send, wallAt } = setUp();
    wallAt(2);
    send("pointermove", THING);
    wallAt(-2);
    send("pointermove", THING);
    expect(pointed).toEqual([null, "a board"]);
  });
});
