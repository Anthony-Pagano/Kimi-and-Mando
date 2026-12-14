// Where the models of his hobbies' things come from: the world server, at
// /items/<when he asked for it>.glb, or for the made-up day the shapes in the
// config. The server is ours, but the models aren't made by us, so there's a
// limit on how much is taken in, and item-model.ts reads it with care.

import type { HobbyItem } from "@kimi-mando/shared";
import type { Visuals } from "../config/visuals";
import { buildSampleModel, readItemModel, type ItemModel } from "./item-model";

/** Gets the model of a thing. Fails (the promise is rejected) if it can't be had. */
export type LoadItem = (item: HobbyItem) => Promise<ItemModel>;

/** The address of a thing's model, at the world server whose live address this is: the same place, but asked for like any page. */
export function itemAddress(liveUrl: string, askedAt: number): string {
  if (!Number.isSafeInteger(askedAt)) throw new Error("that's no time");
  return new URL(`/items/${askedAt}.glb`, liveUrl.replace(/^ws/, "http")).href;
}

/** The bytes at an address, but never more than `mostBytes`: it stops as soon as there are more. Nor does it wait longer than `waitSeconds`, or go on to another address. */
export async function fetchBytes(address: string, { mostBytes, waitSeconds }: Pick<Visuals["items"]["file"], "mostBytes" | "waitSeconds">): Promise<ArrayBuffer> {
  const stop = new AbortController();
  const response = await fetch(address, { signal: AbortSignal.any([stop.signal, AbortSignal.timeout(waitSeconds * 1000)]), redirect: "error", credentials: "omit" });
  if (!response.ok || !response.body) {
    stop.abort();
    throw new Error(`the server answered ${response.status}`);
  }
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
    size += piece.value.byteLength;
    if (size > mostBytes) {
      stop.abort();
      throw new Error(`it's over ${mostBytes} bytes`);
    }
    pieces.push(piece.value);
  }
  return new Blob(pieces).arrayBuffer();
}

/** Gets them from the world server at this address; or, for the made-up day (null), builds them. */
export function createItemLoader(liveUrl: string | null, visuals: Visuals): LoadItem {
  const { file, samples } = visuals.items;
  if (liveUrl !== null) return async ({ askedAt }) => readItemModel(await fetchBytes(itemAddress(liveUrl, askedAt), file), visuals);
  return async ({ askedAt }) => {
    const sample = Object.values(samples).find((each) => Date.parse(each.askedAt) === askedAt);
    if (!sample) throw new Error("the made-up day has no such thing");
    return buildSampleModel(sample.parts, visuals);
  };
}
