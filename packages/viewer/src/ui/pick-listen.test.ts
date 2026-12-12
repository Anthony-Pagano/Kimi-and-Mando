// @vitest-environment happy-dom
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { VISUALS } from "../config/visuals";
import { createKimi, createMando } from "../characters/models";
import { listenForPicks } from "./pick";

function setUp() {
  const mando = createMando(VISUALS);
  const kimi = createKimi(VISUALS);
  kimi.root.position.set(3, 1, 0);
  const camera = new PerspectiveCamera(40, 1, 0.1, 50);
  camera.position.set(0, 1, 6);
  camera.lookAt(new Vector3(0, 1, 0));
  camera.updateMatrixWorld(true);
  mando.root.updateMatrixWorld(true);
  kimi.root.updateMatrixWorld(true);
  const canvas = document.createElement("canvas");
  // A 200 × 200 canvas at the page's corner: its middle looks straight at Mando.
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, x: 0, y: 0, toJSON() {} });
  const picked: string[] = [];
  listenForPicks(canvas, camera, { mando: mando.root, kimi: kimi.root }, VISUALS, (who) => picked.push(who));
  const press = (type: string, x: number, extra: PointerEventInit = {}): void => {
    canvas.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 100, button: 0, isPrimary: true, ...extra }));
  };
  return { picked, press, canvas };
}

describe("listening for clicks on a character", () => {
  it("opens on a left click on him", () => {
    const { picked, press } = setUp();
    press("pointerdown", 100);
    press("pointerup", 100);
    expect(picked).toEqual(["mando"]);
  });

  it("ignores a drag (turning the camera)", () => {
    const { picked, press } = setUp();
    press("pointerdown", 100);
    press("pointerup", 100 + VISUALS.pick.clickPixels + 5);
    expect(picked).toEqual([]);
  });

  it("ignores the right button (it pans the camera) and a second finger", () => {
    const { picked, press } = setUp();
    press("pointerdown", 100, { button: 2 });
    press("pointerup", 100, { button: 2 });
    press("pointerdown", 100, { isPrimary: false });
    press("pointerup", 100, { isPrimary: false });
    expect(picked).toEqual([]);
  });

  it("shows over a character that there's something to click, but not as the camera is turned", () => {
    const { press, canvas } = setUp();
    press("pointermove", 100);
    expect(canvas.style.cursor).toBe("pointer");
    press("pointermove", 10);
    expect(canvas.style.cursor).toBe("");
    press("pointermove", 100, { buttons: 1 });
    expect(canvas.style.cursor).toBe("");
  });
});
