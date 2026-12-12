// The apartment's look table, changed for filming: each action a pose uses
// puts him at the pose's spot, awake, looking as the pose says
// (VISUALS.film.poses). Everything else is as in the live apartment.

import type { MandoActionName, Room } from "@kimi-mando/shared";
import type { LookChange, MandoLook, Visuals } from "../config/visuals";

export function filmVisuals(visuals: Visuals): Visuals {
  const looks: Record<MandoActionName, MandoLook> = { ...visuals.characters.mando.looks };
  for (const { action, room, spot, look } of Object.values(visuals.film.poses)) {
    const asAtHome = visuals.characters.mando.looks[action];
    const { clip, holds, phone, room: reactions, effects }: LookChange = { ...asAtHome, ...asAtHome.inRoom?.[room], ...look };
    // An action two poses share (a vlog and a talk at the desk) keeps both its rooms.
    const other = looks[action] === asAtHome ? undefined : looks[action];
    const spots = other && typeof other.where === "object" && "spots" in other.where ? other.where.spots : {};
    looks[action] = {
      where: { spots: { ...spots, [room]: spot } },
      inRoom: { ...other?.inRoom, [room]: { clip, holds, phone, room: reactions, effects } } as Partial<Record<Room, LookChange>>,
    };
  }
  return { ...visuals, characters: { ...visuals.characters, mando: { ...visuals.characters.mando, looks } } } as Visuals;
}
