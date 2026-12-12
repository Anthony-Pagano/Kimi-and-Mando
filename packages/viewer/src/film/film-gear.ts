// Takes what he films with out of the picture.

import type { Visuals } from "../config/visuals";
import type { Apartment } from "../scene/apartment";

export function hideFilmGear(apartment: Apartment, visuals: Visuals): void {
  for (const name of visuals.film.hides) apartment.furniture[name]!.visible = false;
}
