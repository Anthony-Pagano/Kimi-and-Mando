// The things in Mando's flat that go with his hobbies (docs/design/hobbies.md,
// "Part 3"). He asks for one, the server has it made and the author says yes
// or no, and then it's in the flat. The world only holds what he asked for and
// where it stands; making it happens outside the simulation, like his videos.

import type { EpochMs } from "./world";

/**
 * - asked: paid for, and being made or waiting for the author;
 * - here: in the flat, in its place;
 * - replaced: a better one took its place;
 * - stored: his hobby ended, so it's packed away.
 */
export type HobbyItemState = "asked" | "here" | "replaced" | "stored";

export interface HobbyItem {
  /** When he asked for it, which tells it from the others. Its model is at `/items/<askedAt>.glb`. */
  readonly askedAt: EpochMs;
  readonly hobby: string;
  /** The level of the hobby it's for: 2 to 5. */
  readonly level: number;
  /** What it should be, in his words. */
  readonly words: string;
  /** What he paid, in coins. */
  readonly price: number;
  readonly state: HobbyItemState;
  /** Which of the flat's places it has, from 0; it's kept for it from the moment he asks. */
  readonly place: number;
  /** When it turned up in the flat; missing until then. */
  readonly hereAt?: EpochMs;
}

export interface Workshop {
  /** Whether things can be made at all right now. If not, he isn't offered to ask. */
  readonly open: boolean;
  /** When he last asked for something, whatever became of it; missing if never. */
  readonly lastAskedAt?: EpochMs;
  /** Everything he ever asked for and that was made or still may be, oldest first. One that couldn't be made is taken out again. */
  readonly items: readonly HobbyItem[];
}

/** Where an item is made. All of them answer at once, from what's already known. */
export interface ItemMaker {
  /** Whether things can be made. */
  working(): boolean;
  /** Hands it what he's waiting for. Called at every step with the same items, so it only starts on what it doesn't know yet. `before` is the one it replaces, if any. */
  want(item: HobbyItem, before: HobbyItem | null): void;
  /** null while it's being made, or waits for the author. */
  outcome(item: HobbyItem): "ready" | "failed" | null;
}
