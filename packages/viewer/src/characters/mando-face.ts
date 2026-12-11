// Mando's face, which changes with his mood. The placeholder has one group of
// parts per mood on the front of his head ("faceBored", "faceSmug"…), and
// only the current one is shown. The real model (step 9) will swap its face
// picture instead; it uses the same `show`, so nothing else has to change.

import { MANDO_MOODS, faceName, type MandoMoodName } from "../config/visuals";
import type { CharacterModel } from "./models";

export interface MandoFace {
  /** Shows the face for a mood. */
  show(mood: MandoMoodName): void;
}

/** The face switcher for a model. A model without mood faces (no "face…" pieces) shows nothing different. */
export function createMandoFace(model: CharacterModel): MandoFace {
  const faces = MANDO_MOODS.map((mood) => ({ mood, piece: model.pieces[faceName(mood)] }));
  const face: MandoFace = {
    show(mood) {
      for (const { mood: each, piece } of faces) if (piece) piece.visible = each === mood;
    },
  };
  // Starts on his default face.
  face.show(MANDO_MOODS[0]);
  return face;
}
