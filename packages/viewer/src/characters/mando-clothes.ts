// Mando's clothes, which come off for his shower. Every piece of them is named
// "worn…" in his model ("wornShirt"), and what's under them "bare…"
// ("bareBelly"): plain fur, like the rest of him, so there's no gap where the
// shirt was. Only one of the two sets shows. When he's undressed is decided
// elsewhere (director.ts).

import type { Object3D } from "three";

export interface MandoClothes {
  /** Whether he has them on. */
  readonly on: boolean;
  /** Puts them on him, or takes them off. */
  wear(on: boolean): void;
}

/** The clothes of a model. One that has nothing under them (a file made before he could undress) always keeps them on. */
export function createMandoClothes(model: Object3D): MandoClothes {
  const [worn, bare]: [Object3D[], Object3D[]] = [[], []];
  model.traverse((piece) => {
    // The Blender model's pieces have their bone's name first: "Spine1_wornShirt".
    if (/(^|_)worn[A-Z]/.test(piece.name)) worn.push(piece);
    if (/(^|_)bare[A-Z]/.test(piece.name)) bare.push(piece);
  });
  let on = true;
  const clothes: MandoClothes = {
    get on() {
      return on;
    },
    wear(wanted) {
      on = wanted || bare.length === 0;
      for (const piece of worn) piece.visible = on;
      for (const piece of bare) piece.visible = !on;
    },
  };
  clothes.wear(true);
  return clothes;
}
