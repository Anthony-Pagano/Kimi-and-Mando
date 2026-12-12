// The set for a shot: the live apartment and its characters, without what
// shouldn't be in his videos.

import { createDirector, type Director, type DirectorOptions } from "../characters/director";
import type { Visuals } from "../config/visuals";
import type { Apartment } from "../scene/apartment";

export function createFilmSet(apartment: Apartment, visuals: Visuals, models: Pick<DirectorOptions, "mando" | "kimi"> = {}): Director {
  for (const name of visuals.film.hides) apartment.furniture[name]!.visible = false;
  // Calm: none of the little gags that liven up the apartment, which would break into what he's saying.
  const director = createDirector(apartment, visuals, { ...models, calm: () => true });
  // Only he can see her, so the camera can't.
  director.kimi.root.visible = false;
  return director;
}
