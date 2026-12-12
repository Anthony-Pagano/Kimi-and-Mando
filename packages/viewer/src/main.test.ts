// @vitest-environment happy-dom
// The page itself, with a pretend graphics card: that its parts are put together.

import type { PerspectiveCamera, Scene } from "three";
import { Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { VISUALS } from "./config/visuals";

/** What the page gave the pretend renderer: what to do every frame, and the camera it drew with last. */
const drawn = vi.hoisted(() => ({ frame: null as ((now: number) => void) | null, camera: null as PerspectiveCamera | null }));

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: class {
    readonly domElement = document.createElement("canvas");
    readonly shadowMap = {};
    setPixelRatio(): void {}
    setSize(): void {}
    // What the cloud needs, to be drawn in a piece of the window of its own.
    getViewport<Place>(place: Place): Place {
      return place;
    }
    setViewport(): void {}
    compile(): void {}
    setAnimationLoop(frame: (now: number) => void): void {
      drawn.frame = frame;
    }
    render(_scene: Scene, camera: PerspectiveCamera): void {
      drawn.camera = camera;
    }
  },
}));
vi.mock("./scene/warm-up", () => ({ warmUp: () => {} }));
// The placeholders will do: no model files to wait for.
vi.mock("./characters/load-mando", async (original) => ({ ...(await original<typeof import("./characters/load-mando")>()), findMando: async () => undefined }));
vi.mock("./characters/load-kimi", async (original) => ({ ...(await original<typeof import("./characters/load-kimi")>()), findKimi: async () => undefined }));

it("has the closer view's button on the page, and it takes the camera to the room he's in", async () => {
  document.body.innerHTML = '<div id="app"></div>';
  await import("./main");
  let now = 0;
  const pass = (seconds: number): void => {
    for (let frame = 0; frame < seconds * 60; frame++) drawn.frame!((now += 1000 / 60));
  };
  /** How far the camera is from the bedroom's closer place: the made-up day starts with him in bed. */
  const away = (): number => drawn.camera!.position.distanceTo(new Vector3(...VISUALS.closerView.rooms.bedroom.position));
  pass(1);
  expect(away()).toBeGreaterThan(5);
  document.querySelector<HTMLButtonElement>("#app button.closer")!.click();
  pass(VISUALS.closerView.glideSeconds + 0.5);
  expect(away()).toBeLessThan(0.01);
});

it("has the slider back through the last game day, which takes the whole page with it", async () => {
  const text = (selector: string): string => document.querySelector(`#app ${selector}`)!.textContent!;
  const bar = document.querySelector("#app .look-back")!;
  // The style sheet goes by what's open before it on the page.
  expect(bar.previousElementSibling!.parentElement!.querySelector(".history")!.compareDocumentPosition(bar)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(bar.querySelector(".from")!.textContent).toBe("24 h ago");
  const coins = text(".counts");
  bar.querySelector<HTMLInputElement>("input")!.value = "23";
  bar.querySelector("input")!.dispatchEvent(new Event("input"));
  // It goes there with the next frame.
  await vi.waitFor(() => expect(text(".looking-back p")).toMatch(/^Looking back · /));
  expect(text(".counts")).not.toBe(coins);
  bar.querySelector<HTMLButtonElement>(".to-live")!.click();
  expect(text(".counts")).toBe(coins);
});
