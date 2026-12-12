// The part of the picture that's still to be seen beside the open history,
// which covers the right of it: for whatever must keep clear of the panel
// (the bubbles). The picture itself doesn't move; this is a second camera
// that sees only the part left of the panel, just as the first one does.

import { PerspectiveCamera } from "three";

export interface Seen {
  readonly camera: PerspectiveCamera;
  readonly window: { readonly width: number; readonly height: number };
}

/**
 * Gives what's to be seen of `camera`'s picture in this window (in CSS
 * pixels) with so much of its right covered: all of it if nothing is. Nor if
 * there's less left than is covered, as on a phone: there everyone's behind
 * the panel anyway.
 */
export function createBesideHistory(): (camera: PerspectiveCamera, window: Seen["window"], covered: number) => Seen {
  const part = new PerspectiveCamera();
  return (camera, window, covered) => {
    const width = window.width - covered;
    if (covered === 0 || width < covered) return { camera, window };
    part.copy(camera, false);
    const { offsetX, offsetY } = camera.view ?? { offsetX: 0, offsetY: 0 };
    part.setViewOffset(window.width, window.height, offsetX, offsetY, width, window.height);
    return { camera: part, window: { width, height: window.height } };
  };
}
