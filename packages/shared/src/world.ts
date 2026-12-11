// The world state: everything the simulation knows at one moment.
// See docs/design/premise-and-world.md and docs/design/needs-and-actions.md.
//
// Every field is `readonly`: the simulation never changes a state in place.
// Each update builds a new state, so old states stay intact for logs and tests.

/** A moment in time: milliseconds since 1 January 1970, UTC (what Date.now() returns). */
export type EpochMs = number;

/** The four rooms of the apartment. */
export type Room = "livingArea" | "bedroom" | "bathroom" | "kitchen";

/** Where Mando is: in a room, or out of the apartment (a shift or grocery run). */
export type MandoLocation = Room | "away";

/** Where an item is: in a room, carried by Mando, or hidden by Kimi. */
export type ItemLocation = Room | "withMando" | "hidden";

/** The items whose location matters (Kimi can hide them). */
export type ItemName = "controller" | "phone";

/**
 * Mando's needs, each from 0 to 100.
 * Hunger, cleanliness and energy: 100 = fully satisfied.
 * Boredom: 0 = content, 100 = unbearable.
 */
export interface Needs {
  readonly hunger: number;
  readonly cleanliness: number;
  readonly energy: number;
  readonly boredom: number;
}

/** Everything about Mando the world tracks. */
export interface MandoState {
  readonly location: MandoLocation;
  readonly asleep: boolean;
  readonly needs: Needs;
}

/** The fridge, counted in meals. Prepped meals are ones Kimi made ready to eat. */
export interface Fridge {
  readonly meals: number;
  readonly preppedMeals: number;
}

/** The apartment itself. Mess runs from 0 (spotless) to 100 (filthy). */
export interface Apartment {
  readonly mess: number;
  readonly fridge: Fridge;
}

/** The whole world at one moment. */
export interface WorldState {
  /** The current game time. */
  readonly time: EpochMs;
  /** Mando's money. Only he can earn it. */
  readonly coins: number;
  readonly mando: MandoState;
  readonly apartment: Apartment;
  readonly items: Readonly<Record<ItemName, ItemLocation>>;
}
