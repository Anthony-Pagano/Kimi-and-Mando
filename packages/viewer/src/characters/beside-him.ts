// For tests only: the config with Kimi staying beside Mando whenever she has
// nothing to do, as she does in between her pastimes. For tests of how she
// hovers there, which would otherwise have to wait for her to come back.

import type { Visuals } from "../config/visuals";

export const besideHim = (visuals: Visuals): Visuals => ({
  ...visuals,
  characters: { ...visuals.characters, kimi: { ...visuals.characters.kimi, freeTime: { ...visuals.characters.kimi.freeTime, pastimes: {} } } },
});
