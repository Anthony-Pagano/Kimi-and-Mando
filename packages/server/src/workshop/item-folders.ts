// Everything about the things Mando asked for, on the disk: a folder for each,
// named after when he asked. In it:
//   item.json       what he asked for, where it stands, and what was wrong with each try
//   try-1.py ...    the scripts, in the order they were tried; the last one is the item's
//   item.glb        the model
//   item.png        a picture of it, for the author
// Each file is written whole or not at all, and item.json always last. So
// wherever the server is stopped, item.json only says what's really there.

import { existsSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import type { HobbyItem } from "@kimi-mando/shared";
import { z } from "zod";
import { inWords } from "../in-words";
import { writeWhole } from "../write-whole";

/**
 * - making: its script is being written, or it's with the item maker;
 * - waiting: for the author's yes or no;
 * - yes, no: what the author said;
 * - failed: it couldn't be made.
 */
const STATES = ["making", "waiting", "yes", "no", "failed"] as const;

const recordSchema = z.object({
  askedAt: z.number().int().min(0),
  hobby: z.string(),
  level: z.number(),
  words: z.string(),
  price: z.number(),
  /** Which item it replaces: when he asked for that one. Null for a hobby's first. */
  before: z.number().nullable(),
  state: z.enum(STATES),
  /** Since when it has been in that state, on the computer's own clock. */
  since: z.number(),
  /** What was wrong with each try that didn't work. So there's one more script than this, or just as many. */
  errors: z.array(z.string()),
  /** Set while the AI or the item maker can't be reached: since when, and why. */
  trouble: z.object({ since: z.number(), why: z.string() }).nullable(),
  /** The finished item: its triangles, its size in bytes, and how many metres wide, deep and high. Null until then. */
  made: z.object({ triangles: z.number(), bytes: z.number(), size: z.tuple([z.number(), z.number(), z.number()]) }).nullable(),
});
export type ItemRecord = Readonly<z.infer<typeof recordSchema>>;

/** What he asked for. The rest of a HobbyItem is about the flat, and the world keeps that. */
export type Asked = Pick<HobbyItem, "askedAt" | "hobby" | "level" | "words" | "price">;

export interface ItemFolders {
  /** Every item, oldest first. */
  all(): readonly ItemRecord[];
  get(askedAt: number): ItemRecord | undefined;
  /** Makes the folder for something he has just asked for. */
  begin(item: Asked, before: number | null, now: number): ItemRecord;
  /** Writes down where an item stands now. */
  keep(record: ItemRecord): void;
  /** The script of its first, second or third try; null if that isn't written yet. */
  script(askedAt: number, number: number): string | null;
  putScript(askedAt: number, number: number, script: string): void;
  putFiles(askedAt: number, model: Buffer, picture: Buffer): void;
  model(askedAt: number): Buffer | null;
  picture(askedAt: number): Buffer | null;
}

const RECORD = "item.json";

export function openItemFolders(folder: string, say: (line: string) => void): ItemFolders {
  const path = (askedAt: number, name: string): string => join(folder, String(askedAt), name);
  const read = (askedAt: number, name: string): Buffer | null => (existsSync(path(askedAt, name)) ? readFileSync(path(askedAt, name)) : null);
  /** The same for what's shown to visitors: a disk in trouble is "not there" to them, and mustn't stop the server. */
  function show(askedAt: number, name: string): Buffer | null {
    try {
      return read(askedAt, name);
    } catch (error) {
      say(`Couldn't read ${path(askedAt, name)}: ${inWords(error)}`);
      return null;
    }
  }
  /** Waits until it's really on the disk: each of these took an AI call, a computer or the author to get. */
  const write = (askedAt: number, name: string, content: string | Buffer): void => writeWhole(path(askedAt, name), content, { sure: true });

  const records = new Map<number, ItemRecord>();
  for (const name of existsSync(folder) ? readdirSync(folder) : []) {
    // Only folders with just a number for a name: what's set aside, or saved there by hand, isn't ours to carry on with.
    if (!/^[0-9]+$/.test(name) || !existsSync(join(folder, name, RECORD))) continue;
    try {
      const record = recordSchema.parse(JSON.parse(readFileSync(join(folder, name, RECORD), "utf8")));
      if (String(record.askedAt) !== name) throw new Error("it's about another item");
      records.set(record.askedAt, record);
    } catch {
      say(`The item in ${join(folder, name)} is passed over: its ${RECORD} is damaged.`);
    }
  }

  function keep(record: ItemRecord): void {
    write(record.askedAt, RECORD, JSON.stringify(record, null, 2));
    records.set(record.askedAt, record); // after it's written, so this never knows more than the disk
  }

  /** Moves a folder that's in the way: in a new game he can ask for something at the same moment as in the old one. */
  function setAside(askedAt: number): void {
    const place = join(folder, String(askedAt));
    if (!existsSync(place)) return;
    let number = 1;
    while (existsSync(`${place}-old-${number}`)) number++;
    renameSync(place, `${place}-old-${number}`);
    records.delete(askedAt);
  }

  return {
    all: () => [...records.values()].sort((a, b) => a.askedAt - b.askedAt),
    get: (askedAt) => records.get(askedAt),
    begin({ askedAt, hobby, level, words, price }, before, now) {
      setAside(askedAt);
      const record: ItemRecord = { askedAt, hobby, level, words, price, before, state: "making", since: now, errors: [], trouble: null, made: null };
      keep(record);
      return record;
    },
    keep,
    script: (askedAt, number) => read(askedAt, `try-${number}.py`)?.toString("utf8") ?? null,
    putScript: (askedAt, number, script) => write(askedAt, `try-${number}.py`, script),
    putFiles(askedAt, model, picture) {
      write(askedAt, "item.glb", model);
      write(askedAt, "item.png", picture);
    },
    model: (askedAt) => show(askedAt, "item.glb"),
    picture: (askedAt) => show(askedAt, "item.png"),
  };
}
