import type { HobbyItem, WorldState } from "@kimi-mando/shared";
import { createWorld } from "@kimi-mando/sim";
import { expect, it } from "vitest";
import { modelsToGive } from "./models-to-give";

const item = (askedAt: number, hobby: string, state: HobbyItem["state"]): HobbyItem => ({ askedAt, hobby, level: 2, words: "x", price: 10, state, place: 0, ...(state === "asked" ? {} : { hereAt: askedAt + 1 }) });
const world = (...items: HobbyItem[]): WorldState => ({ ...createWorld(0), workshop: { open: true, items } });

it("gives out what's in the flat, what each of those replaced, and then the newest others, up to a limit", () => {
  const all = world(item(1, "chess", "replaced"), item(2, "chess", "replaced"), item(3, "bees", "stored"), item(4, "darts", "stored"), item(5, "chess", "here"), item(6, "golf", "here"), item(7, "golf", "asked"));
  expect(modelsToGive(all, 10)).toEqual([6, 5, 2, 4, 3, 1]);
  expect(modelsToGive(all, 4)).toEqual([6, 5, 2, 4]);
  expect(modelsToGive(createWorld(0), 4)).toEqual([]);
});
