// Mando's face, which changes with his mood and when he sleeps. Each face is
// its own piece ("faceBored", "faceAsleep"…) and only one is shown. On the
// placeholder a face is a group of rounded parts; in the Blender model it's a
// thin shell over his head wearing that face's painted picture, so showing
// one and hiding the rest swaps the picture.

import { MANDO_FACE_NAMES, MANDO_MOODS, faceName, type MandoFaceName } from "../config/visuals";
import type { CharacterModel } from "./models";

export interface MandoFace {
  /** Shows one of his faces. */
  show(face: MandoFaceName): void;
}

/** The face switcher for a model. A model without faces (no "face…" pieces) shows nothing different. */
export function createMandoFace(model: CharacterModel): MandoFace {
  const faces = MANDO_FACE_NAMES.map((name) => ({ name, piece: model.pieces[faceName(name)] }));
  const face: MandoFace = {
    show(wanted) {
      // A file made before he could sleep has no such face: he keeps the one he has.
      if (!model.pieces[faceName(wanted)]) return;
      for (const { name, piece } of faces) if (piece) piece.visible = name === wanted;
    },
  };
  // Starts on his default face.
  face.show(MANDO_MOODS[0]);
  return face;
}
