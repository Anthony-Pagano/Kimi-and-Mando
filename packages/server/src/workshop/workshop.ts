// Has the things Mando asks for made, one at a time (docs/design/hobbies.md,
// "Making it"): the AI writes a script, the item maker runs it, and then it
// waits for the author. Each step is written down in the item's folder before
// the next begins (item-folders.ts), so a restart carries on where it was.
//
// A script that's wrong is a try, and there are only so many. The AI or the
// item maker not answering isn't: that waits, longer each time, for a day at most.
// Only what Mando is waiting for now is worked on: what's left over from another
// game, say, would cost money for nobody.

import { setTimeout as sleep } from "node:timers/promises";
import type { ItemToWrite, WrittenScript } from "@kimi-mando/agents";
import type { HobbyItem, ItemMaker } from "@kimi-mando/shared";
import { inWords } from "../in-words";
import { modelFile, type PageFile } from "../page";
import { checkModel, checkPicture, type FileLimits } from "./check-files";
import type { ItemFolders, ItemRecord } from "./item-folders";
import type { Made, MakeItem } from "./item-maker";

/** Has a script written. Never throws. */
export type WriteScript = (item: ItemToWrite) => Promise<WrittenScript>;

export interface WorkshopSettings {
  readonly tries: number;
  /** How long to wait after each time that nobody answered; the last one again and again. */
  readonly waitsMs: readonly number[];
  /** When nobody has answered for this long, it can't be made. */
  readonly giveUpMs: number;
  readonly noMoneyWaitMs: number;
  readonly maxErrorCharacters: number;
  readonly modelsInMemory: number;
  readonly files: FileLimits;
}

export interface WorkshopOptions {
  readonly folders: ItemFolders;
  /** The AI and the item maker; null if they aren't set up. What was made before is still there then. */
  readonly tools: { readonly write: WriteScript; readonly make: MakeItem } | null;
  readonly settings: WorkshopSettings;
  /** Whether the AI may still cost something today. */
  hasMoney(): boolean;
  now(): number;
  say(line: string): void;
}

export interface ItemWorkshop {
  /** What the game asks. */
  readonly maker: ItemMaker;
  /** Every item, oldest first, for the author's page. */
  items(): readonly ItemRecord[];
  picture(askedAt: number): Buffer | null;
  /** The author's yes or no. False if that item isn't waiting for one. */
  answer(askedAt: number, yes: boolean): boolean;
  /** The model of an item the author said yes to, for the page. */
  model(askedAt: number): PageFile | undefined;
  /** Carries on with what's still to be made. */
  start(): void;
  /** Stops and leaves what's being made for next time. A script that's being written is waited for, as it's paid for. */
  stop(): Promise<void>;
}

export function openWorkshop({ folders, tools, settings, hasMoney, now, say }: WorkshopOptions): ItemWorkshop {
  const stopping = new AbortController();
  let started = false;
  let busy = false;
  let work = Promise.resolve();
  /** When he asked for what he's waiting for now. Null until the game has said. */
  let wanted: number | null = null;
  const startedAt = now();
  /** How often in a row nobody answered. */
  let misses = 0;
  /** The last thing that went wrong with taking in what he wants, so it isn't said at every step. */
  let wantTrouble = "";
  const models = new Map<number, PageFile>();

  const name = ({ hobby, level, askedAt }: ItemRecord): string => `the item for his hobby ${JSON.stringify(hobby)} at level ${level} (${askedAt})`;
  const pause = (ms: number): Promise<unknown> => sleep(ms, undefined, { signal: stopping.signal }).catch(() => {}); // stopping ends the wait
  const isSame = (record: ItemRecord | undefined, { hobby, level, words, price }: HobbyItem): record is ItemRecord =>
    record !== undefined && record.hobby === hobby && record.level === level && record.words === words && record.price === price;
  /** The script of the item that this one replaces: its last try. */
  function earlierScript(before: number | null): string | null {
    const record = before === null ? undefined : folders.get(before);
    return record === undefined ? null : folders.script(record.askedAt, record.errors.length + 1);
  }

  /** The script of the try that an item is at: the one that's written already, or a new one. Null if the AI's reply had none. Throws if the AI didn't answer. */
  async function scriptFor(record: ItemRecord, write: WriteScript): Promise<string | null> {
    const { askedAt, hobby, level, words, before, errors } = record;
    const written = folders.script(askedAt, errors.length + 1);
    if (written !== null) return written;
    const error = errors.at(-1);
    const lastTry = error === undefined ? null : { script: folders.script(askedAt, errors.length), error };
    const reply = await write({ hobby, level, words, earlier: earlierScript(before), lastTry });
    if (!reply.ok) {
      if (reply.unreachable) throw new Error(reply.reason);
      wasWrong(record, reply.reason);
      return null;
    }
    folders.putScript(askedAt, errors.length + 1, reply.script);
    if (record.trouble !== null) folders.keep({ ...record, trouble: null }); // the AI is back
    return reply.script;
  }

  /** A try that didn't work: there's another one, unless this was the last. */
  function wasWrong(record: ItemRecord, why: string): void {
    const errors = [...record.errors, why.slice(0, settings.maxErrorCharacters)];
    const over = errors.length >= settings.tries;
    folders.keep({ ...record, errors, trouble: null, ...(over ? { state: "failed", since: now() } : {}) });
    say(`Try ${errors.length} at ${name(record)} didn't work${over ? ", and it was the last" : ""}: ${JSON.stringify(errors.at(-1))}`);
  }

  /** Keeps what came back, if it's what it should be. */
  function takeIn(record: ItemRecord, made: Extract<Made, { ok: true }>): void {
    let triangles: number;
    try {
      triangles = checkModel(made.model, settings.files).triangles;
      checkPicture(made.picture, settings.files);
    } catch (error) {
      return wasWrong(record, inWords(error));
    }
    folders.putFiles(record.askedAt, made.model, made.picture);
    folders.keep({ ...record, state: "waiting", since: now(), trouble: null, made: { triangles, bytes: made.model.length, size: [...made.size] } });
    say(`Ready for the author's yes or no, at /author: ${name(record)}.`);
  }

  /** One try at one item. Throws if nobody answered, or if the disk is in trouble. */
  async function tryOnce(record: ItemRecord, { write, make }: NonNullable<typeof tools>): Promise<void> {
    const script = await scriptFor(record, write);
    if (script === null || stopping.signal.aborted) return;
    const made = await make(script, stopping.signal);
    if (made.ok) takeIn(record, made);
    else wasWrong(record, made.error);
  }

  /** Writes down that nobody answered, and waits; or gives up on the item, if it has been a day. */
  async function wasTrouble(before: ItemRecord, error: unknown): Promise<void> {
    const record = folders.get(before.askedAt) ?? before;
    const why = inWords(error).slice(0, settings.maxErrorCharacters);
    // Time that the server was off doesn't count: nobody was trying.
    const since = Math.max(record.trouble?.since ?? now(), startedAt);
    const left = since + settings.giveUpMs - now();
    const wait = settings.waitsMs[Math.min(misses, settings.waitsMs.length - 1)] ?? settings.giveUpMs;
    misses++;
    say(`Couldn't go on with ${name(record)}: ${why} ${left <= 0 ? "It's given up on." : "Trying again later."}`);
    try {
      folders.keep({ ...record, trouble: { since, why }, ...(left <= 0 ? { state: "failed", since: now() } : {}) });
      if (left <= 0) return;
    } catch {
      // The disk is in trouble too. Waiting is all there is to do.
    }
    await pause(left <= 0 ? wait : Math.min(wait, left));
  }

  /** For what's only bookkeeping: a disk in trouble mustn't stop the rest. */
  function keepOrSay(record: ItemRecord): void {
    try {
      folders.keep(record);
    } catch (error) {
      say(`Couldn't write down how ${name(record)} is going: ${inWords(error)}`);
    }
  }

  async function makeAll(ours: NonNullable<typeof tools>): Promise<void> {
    const next = (): ItemRecord | undefined => (stopping.signal.aborted ? undefined : folders.all().find(({ askedAt, state }) => askedAt === wanted && state === "making"));
    for (let record = next(); record !== undefined; record = next()) {
      if (!hasMoney()) {
        // Not trouble: it waits for as long as it takes.
        if (record.trouble !== null) keepOrSay({ ...record, trouble: null });
        await pause(settings.noMoneyWaitMs);
        continue;
      }
      try {
        await tryOnce(record, ours);
        misses = 0;
      } catch (error) {
        if (!stopping.signal.aborted) await wasTrouble(record, error);
      }
    }
    busy = false;
  }
  function carryOn(): void {
    if (tools === null || !started || busy || stopping.signal.aborted) return;
    busy = true;
    work = makeAll(tools);
  }

  return {
    maker: {
      working: () => tools !== null,
      want(item, before) {
        wanted = item.askedAt;
        if (isSame(folders.get(item.askedAt), item)) return carryOn();
        try {
          folders.begin(item, before?.askedAt ?? null, now());
          models.delete(item.askedAt);
          wantTrouble = "";
          carryOn();
        } catch (error) {
          // It's asked for again at the next step.
          const why = `Couldn't write down what he asked for: ${inWords(error)}`;
          if (why !== wantTrouble) say(why);
          wantTrouble = why;
        }
      },
      outcome(item) {
        const record = folders.get(item.askedAt);
        if (!isSame(record, item)) return null;
        if (record.state === "yes") return "ready";
        // The keys were taken away. He has paid, so he isn't kept waiting for ever; but one start with a forgotten key cancels nothing.
        const open = record.state === "making" || record.state === "waiting";
        if (tools === null && open && now() - Math.max(record.since, record.trouble?.since ?? 0) >= settings.giveUpMs) {
          keepOrSay({ ...record, state: "failed", since: now() });
          return "failed";
        }
        return record.state === "no" || record.state === "failed" ? "failed" : null;
      },
    },
    items: folders.all,
    picture: folders.picture,
    answer(askedAt, yes) {
      const record = folders.get(askedAt);
      if (record?.state !== "waiting") return false;
      folders.keep({ ...record, state: yes ? "yes" : "no", since: now() });
      return true;
    },
    model(askedAt) {
      if (folders.get(askedAt)?.state !== "yes") return undefined;
      const ready = models.get(askedAt);
      if (ready !== undefined) return ready;
      const model = folders.model(askedAt);
      if (model === null) return undefined;
      const file = modelFile(model);
      // The one that was read longest ago makes room.
      const oldest = models.keys().next().value;
      if (models.size >= settings.modelsInMemory && oldest !== undefined) models.delete(oldest);
      models.set(askedAt, file);
      return file;
    },
    start() {
      started = true;
      carryOn();
    },
    async stop() {
      stopping.abort();
      await work;
    },
  };
}
