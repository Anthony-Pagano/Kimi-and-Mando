import { Box3, PerspectiveCamera, Vector2, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimi, createMando } from "../characters/models";
import { isClick, pickAt } from "./pick";

function setUp() {
  const mando = createMando(VISUALS);
  const kimi = createKimi(VISUALS);
  kimi.root.position.set(1.5, 1.2, 0);
  const camera = new PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.set(0.75, 1, 6);
  camera.lookAt(new Vector3(0.75, 1, 0));
  camera.updateMatrixWorld(true);
  mando.root.updateMatrixWorld(true);
  kimi.root.updateMatrixWorld(true);
  /** Where a world point lands on screen, in -1…1. */
  const onScreen = (point: Vector3): Vector2 => {
    const projected = point.clone().project(camera);
    return new Vector2(projected.x, projected.y);
  };
  return { mando, kimi, camera, onScreen, characters: { mando: mando.root, kimi: kimi.root } };
}

/** The middle of an object's bounding box. */
function middleOf(object: Object3D): Vector3 {
  object.updateMatrixWorld(true);
  return new Box3().setFromObject(object).getCenter(new Vector3());
}

describe("picking a character", () => {
  it("finds whoever is under the pointer, or no one", () => {
    const { mando, kimi, camera, onScreen, characters } = setUp();
    expect(pickAt(onScreen(mando.pieces.head!.getWorldPosition(new Vector3())), camera, characters)).toBe("mando");
    expect(pickAt(onScreen(middleOf(kimi.root)), camera, characters)).toBe("kimi");
    expect(pickAt(new Vector2(-0.95, 0.95), camera, characters)).toBeNull();
  });

  it("can't pick Mando while he's away (hidden)", () => {
    const { mando, camera, onScreen, characters } = setUp();
    const head = onScreen(mando.pieces.head!.getWorldPosition(new Vector3()));
    mando.root.visible = false;
    expect(pickAt(head, camera, characters)).toBeNull();
  });

  it("picks the nearer one when Kimi is in front of him", () => {
    const { mando, kimi, camera, onScreen, characters } = setUp();
    const head = mando.pieces.head!.getWorldPosition(new Vector3());
    kimi.root.position.set(head.x, head.y - 0.1, head.z + 1);
    kimi.root.updateMatrixWorld(true);
    expect(pickAt(onScreen(middleOf(kimi.root)), camera, characters)).toBe("kimi");
  });

  it("tells a click from a drag", () => {
    const { clickPixels, clickSeconds } = VISUALS.pick;
    expect(isClick(0, 0.1, VISUALS)).toBe(true);
    expect(isClick(clickPixels + 1, 0.1, VISUALS)).toBe(false);
    expect(isClick(0, clickSeconds + 0.1, VISUALS)).toBe(false);
  });
});
