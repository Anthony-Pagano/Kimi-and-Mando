// Works out where everything to be drawn is in the room, once a frame. three.js
// does the same by itself, but for each renderer again, and for what's hidden
// too: the things he could hold in every grip, all that's in the gags, every
// particle. That's nine in ten of all the parts there are, and took longer
// than anything else in a frame.

import { Object3D } from "three";

/** Puts this and all that shows inside it in place. What's hidden is left as it was until it shows, or until somebody asks where it is. */
export function placeShown(object: Object3D): void {
  if (!object.visible) return;
  // A camera or a skin has more to work out: it does that itself.
  if (object.updateMatrixWorld !== Object3D.prototype.updateMatrixWorld) {
    object.updateMatrixWorld(true);
    return;
  }
  if (object.matrixAutoUpdate) object.updateMatrix();
  if (object.matrixWorldAutoUpdate) {
    if (object.parent) object.matrixWorld.multiplyMatrices(object.parent.matrixWorld, object.matrix);
    else object.matrixWorld.copy(object.matrix);
  }
  object.matrixWorldNeedsUpdate = false;
  for (const child of object.children) placeShown(child);
}
