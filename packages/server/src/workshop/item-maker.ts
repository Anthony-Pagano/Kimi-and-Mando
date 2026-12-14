// The one place that talks to the item maker (packages/items/modal_items.py):
// a script goes in; a model, a picture of it and its size come out, or what's
// wrong with the script. If the item maker changes its answer, only this file
// changes.

import { z } from "zod";

/** What came of a script. The files are as they were sent: check-files.ts looks at them. */
export type Made =
  | { readonly ok: true; readonly model: Buffer; readonly picture: Buffer; /** In metres: wide, deep and high. */ readonly size: readonly [number, number, number] }
  /** What's wrong with the script, for the AI to put right. */
  | { readonly ok: false; readonly error: string };

/** Makes one item. Throws if there's no answer to go by: that says nothing about the script, so it's worth trying again later. */
export type MakeItem = (script: string, stop: AbortSignal) => Promise<Made>;

export interface ItemMakerLimits {
  readonly longestMs: number;
  /** The most that one of the two files may take. */
  readonly maxFileBytes: number;
  readonly maxErrorCharacters: number;
}

const metres = z.number().min(0);
const answerSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), glb: z.string(), picture: z.string(), numbers: z.object({ size: z.tuple([metres, metres, metres]) }) }),
  z.object({ ok: z.literal(false), kind: z.string(), error: z.string() }),
]);

/** Reads an answer up to `most` bytes; one that's bigger is given up on halfway, so it can't fill the memory. */
async function readUpTo(answer: Response, most: number): Promise<string> {
  const parts: Uint8Array[] = [];
  let bytes = 0;
  for await (const part of answer.body ?? []) {
    bytes += part.length;
    if (bytes > most) throw new Error("too big");
    parts.push(part);
  }
  return Buffer.concat(parts).toString("utf8");
}

export function createItemMaker({ url, key }: { readonly url: string; readonly key: string }, { longestMs, maxFileBytes, maxErrorCharacters }: ItemMakerLimits): MakeItem {
  // As text (base64) a file takes a third more room. The rest is for the numbers.
  const mostBytes = Math.ceil((2 * maxFileBytes * 4) / 3) + 20_000;
  return async (script, stop) => {
    let answer: Response;
    let text: string;
    try {
      // When it takes longer than 150 seconds, Modal answers with another address to wait at. fetch goes there by itself, and shows the key only to the same site.
      answer = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ script }),
        signal: AbortSignal.any([stop, AbortSignal.timeout(longestMs)]),
      });
      text = await readUpTo(answer, mostBytes);
    } catch {
      // Not what fetch says about it: that could have the address or the key in it.
      throw new Error("The item maker couldn't be reached, or took too long.");
    }
    if (!answer.ok) throw new Error(`The item maker said ${answer.status}.${answer.status === 401 || answer.status === 403 ? " Is ITEM_MAKER_KEY right?" : ""}`);
    let given;
    try {
      given = answerSchema.parse(JSON.parse(text));
    } catch {
      throw new Error("The item maker gave an answer that can't be read.");
    }
    if (given.ok) return { ok: true, model: Buffer.from(given.glb, "base64"), picture: Buffer.from(given.picture, "base64"), size: given.numbers.size };
    // "box": its own computer broke, which says nothing about the script.
    if (given.kind === "box") throw new Error("The item maker broke while making it.");
    return { ok: false, error: given.error.slice(0, maxErrorCharacters) };
  };
}
