import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { HobbyItem } from "@kimi-mando/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openItemFolders } from "./item-folders";
import type { Made } from "./item-maker";
import { smallModel, smallPicture } from "./small-files";
import { openWorkshop, type ItemWorkshop, type WriteScript } from "./workshop";

const ITEM: HobbyItem = { askedAt: 1_765_000_000_000, hobby: "surfing", level: 2, words: "a foam board", price: 10, state: "asked", place: 0 };
const BETTER: HobbyItem = { ...ITEM, askedAt: ITEM.askedAt + 1000, level: 3, words: "a better board" };
const GOOD: Made = { ok: true, model: smallModel(), picture: smallPicture(), size: [0.3, 0.3, 0.3] };
const DAY = 24 * 60 * 60_000;
const SETTINGS = { tries: 3, waitsMs: [1, 2], giveUpMs: DAY, noMoneyWaitMs: 1, maxErrorCharacters: 100, modelsInMemory: 1, files: { maxModelBytes: 10_000, maxTriangles: 100, maxParts: 5, maxPictureBytes: 10_000, maxPictureSide: 64 } };

let folder: string;
let now: number;
let said: string[];
let money: boolean;
/** What the AI and the item maker were asked, and what they answer: in order, and the last one again and again. An Error is thrown. */
let written: Parameters<WriteScript>[0][];
let sent: string[];
let scripts: (string | Error)[];
let results: (Made | Error | "hang")[];
let workshop: ItemWorkshop | null;

const next = <T>(list: T[]): T => {
  const first = list.length > 1 ? list.shift() : list[0];
  if (first === undefined) throw new Error("nothing left to answer");
  return first;
};
const write: WriteScript = async (item) => {
  written.push(item);
  const script = next(scripts);
  if (script instanceof Error) return { ok: false, reason: script.message, unreachable: true };
  return script === "" ? { ok: false, reason: "no script in it", unreachable: false } : { ok: true, script };
};
const make = async (script: string, stop: AbortSignal): Promise<Made> => {
  sent.push(script);
  const result = next(results);
  if (result === "hang") return new Promise((_, reject) => stop.addEventListener("abort", () => reject(new Error("stopped"))));
  if (result instanceof Error) throw result;
  return result;
};

/** Starts the workshop, as the server does: with what's in the folder. */
function open(tools: { write: WriteScript; make: typeof make } | null = { write, make }): ItemWorkshop {
  workshop = openWorkshop({ folders: openItemFolders(folder, (line) => said.push(line)), tools, settings: SETTINGS, hasMoney: () => money, now: () => now, say: (line) => said.push(line) });
  workshop.start();
  return workshop;
}
const record = (item = ITEM) => JSON.parse(readFileSync(join(folder, String(item.askedAt), "item.json"), "utf8"));
const reaches = (state: string, item = ITEM) => vi.waitFor(() => expect(record(item).state).toBe(state), { timeout: 5_000, interval: 5 });

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "workshop-"));
  now = 1000;
  said = [];
  money = true;
  written = [];
  sent = [];
  scripts = ["script 1", "script 2", "script 3", "script 4"];
  results = [GOOD];
  workshop = null;
});
afterEach(async () => {
  await workshop?.stop();
});

describe("making an item", () => {
  it("has the script written and the item made, and waits for the author", async () => {
    const { maker, answer } = open();
    expect(maker.working()).toBe(true);
    for (let step = 0; step < 5; step++) maker.want(ITEM, null); // at every step, the same
    expect(maker.outcome(ITEM)).toBeNull();
    await reaches("waiting");
    expect(written).toEqual([{ hobby: "surfing", level: 2, words: "a foam board", earlier: null, lastTry: null }]);
    expect(sent).toEqual(["script 1"]);
    expect(record()).toMatchObject({ errors: [], trouble: null, made: { triangles: 12, bytes: smallModel().length, size: [0.3, 0.3, 0.3] } });
    expect(maker.outcome(ITEM)).toBeNull();
    expect(answer(ITEM.askedAt, true)).toBe(true);
    expect(maker.outcome(ITEM)).toBe("ready");
    maker.want(ITEM, null);
    expect(sent).toHaveLength(1);
  });

  it("is over when the author says no, and an answer can't be taken back", async () => {
    const { maker, answer } = open();
    expect(answer(ITEM.askedAt, true)).toBe(false); // nobody has heard of it
    maker.want(ITEM, null);
    expect(answer(ITEM.askedAt, true)).toBe(false); // it isn't there yet
    await reaches("waiting");
    expect(answer(ITEM.askedAt, false)).toBe(true);
    expect(maker.outcome(ITEM)).toBe("failed");
    expect(answer(ITEM.askedAt, true)).toBe(false);
    expect(maker.outcome(ITEM)).toBe("failed");
  });

  it("gives the AI its script back with what was wrong, three tries at most", async () => {
    scripts = ["script 1", "", "script 3", "script 4"];
    results = [{ ok: false, error: "line 2: no" }, { ok: false, error: "too big" }, GOOD];
    const { maker } = open();
    maker.want(ITEM, null);
    await reaches("failed");
    expect(written.map(({ lastTry }) => lastTry)).toEqual([null, { script: "script 1", error: "line 2: no" }, { script: null, error: "no script in it" }]);
    expect(sent).toEqual(["script 1", "script 3"]);
    expect(record().errors).toEqual(["line 2: no", "no script in it", "too big"]);
    expect(maker.outcome(ITEM)).toBe("failed");
  });

  it("doesn't keep a model or a picture that isn't what it should be: that's a try too", async () => {
    results = [{ ...GOOD, model: Buffer.from("<html>") }, { ...GOOD, picture: Buffer.from("<svg>") }, GOOD];
    const { maker } = open();
    maker.want(ITEM, null);
    await reaches("waiting");
    expect(record().errors).toEqual([expect.stringContaining("GLB"), expect.stringContaining("PNG")]);
    expect(sent).toHaveLength(3);
  });

  it("makes one at a time, only what he's waiting for now, and shows the AI the script of the item it replaces", async () => {
    results = ["hang"];
    const first = open();
    first.maker.want(ITEM, null);
    first.maker.want(BETTER, ITEM);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(written).toHaveLength(1);
    await first.stop();
    results = [GOOD];
    open().maker.want(BETTER, ITEM);
    await reaches("waiting", BETTER);
    await workshop?.stop();
    expect(record().state).toBe("making"); // left over from before, say from another game
    expect(written.map(({ words, earlier }) => [words, earlier])).toEqual([["a foam board", null], ["a better board", "script 1"]]);
  });
});

describe("a restart", () => {
  it("carries on with the script that was already written, and the tries that were had", async () => {
    results = [{ ok: false, error: "line 2: no" }, "hang"];
    const before = open();
    before.maker.want(ITEM, null);
    await vi.waitFor(() => expect(sent).toEqual(["script 1", "script 2"]));
    await before.stop();
    expect(record()).toMatchObject({ state: "making", errors: ["line 2: no"], trouble: null });
    results = [GOOD];
    const after = open();
    after.maker.want(ITEM, null);
    await reaches("waiting");
    expect(written).toHaveLength(2);
    expect(sent).toEqual(["script 1", "script 2", "script 2"]);
  });

  it("makes nothing again that's done", async () => {
    const before = open();
    before.maker.want(ITEM, null);
    await reaches("waiting");
    await before.stop();
    const after = open();
    after.maker.want(ITEM, null);
    expect(after.answer(ITEM.askedAt, true)).toBe(true);
    await after.stop();
    const last = open();
    expect(last.maker.outcome(ITEM)).toBe("ready");
    expect(last.model(ITEM.askedAt)?.body).toEqual(smallModel());
    expect([written.length, sent.length]).toEqual([1, 1]);
  });

  it("with another game, where something else has the same number, begins that one from nothing", async () => {
    const { maker, answer } = open();
    maker.want(ITEM, null);
    await reaches("waiting");
    answer(ITEM.askedAt, true);
    const other = { ...ITEM, hobby: "bees", words: "a hive" };
    expect(maker.outcome(other)).toBeNull();
    maker.want(other, null);
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    await reaches("waiting");
    expect(record().hobby).toBe("bees");
  });
});

describe("trouble", () => {
  it("with the AI or the item maker isn't a try: it waits and goes on where it was", async () => {
    scripts = [new Error("AI down"), new Error("AI down"), "script 1"];
    results = [new Error("maker down"), new Error("maker down"), new Error("maker down"), new Error("maker down"), GOOD];
    const { maker } = open();
    maker.want(ITEM, null);
    await reaches("waiting");
    expect(record()).toMatchObject({ errors: [], trouble: null });
    expect(new Set(sent)).toEqual(new Set(["script 1"]));
    expect(said.join("\n")).toContain("AI down");
  });

  it("that lasts a day ends it", async () => {
    results = [new Error("maker down")];
    const before = open();
    before.maker.want(ITEM, null);
    await vi.waitFor(() => expect(record().trouble).toEqual({ since: 1000, why: "maker down" }));
    now += DAY - 1;
    const tries = sent.length;
    await vi.waitFor(() => expect(sent.length).toBeGreaterThan(tries + 2));
    expect(record().state).toBe("making");
    now += 1;
    await reaches("failed");
    expect(before.maker.outcome(ITEM)).toBe("failed");
    expect(record().errors).toEqual([]);
  });

  it("with the disk doesn't stop the server, and is tried again", async () => {
    const { maker } = open();
    rmSync(folder, { recursive: true });
    writeFileSync(folder, "a file where the folder should be");
    expect(() => maker.want(ITEM, null)).not.toThrow();
    expect(() => maker.want(ITEM, null)).not.toThrow();
    expect(maker.outcome(ITEM)).toBeNull();
    expect(said).toHaveLength(1); // said once, not at every step
    rmSync(folder);
    maker.want(ITEM, null);
    await reaches("waiting");
  });

  it("counts only the time that somebody was trying: not while the server was off, nor without money", async () => {
    scripts = [new Error("nobody there")];
    open().maker.want(ITEM, null);
    await vi.waitFor(() => expect(record().trouble).not.toBeNull());
    await workshop?.stop();
    now += 2 * DAY;
    scripts = [new Error("nobody there"), "script 1"];
    open().maker.want(ITEM, null);
    await reaches("waiting");
  });

  it("with money is none: without any left today, nothing is asked until there is", async () => {
    money = false;
    const { maker } = open();
    maker.want(ITEM, null);
    now += 2 * DAY;
    await new Promise((done) => setTimeout(done, 50));
    expect(written).toEqual([]);
    expect(record()).toMatchObject({ state: "making", trouble: null });
    money = true;
    await reaches("waiting");
  });
});

describe("without an item maker", () => {
  it("nothing can be asked for, what was asked waits, and what's ready stays", async () => {
    const before = open();
    before.maker.want(ITEM, null);
    await reaches("waiting");
    before.answer(ITEM.askedAt, true);
    await before.stop();
    const { maker, model } = open(null);
    expect(maker.working()).toBe(false);
    expect(maker.outcome(ITEM)).toBe("ready");
    expect(model(ITEM.askedAt)).toBeDefined();
    maker.want(BETTER, ITEM);
    expect(maker.outcome(BETTER)).toBeNull();
    expect(record(BETTER).state).toBe("making");
    expect(written).toHaveLength(1);
  });
});

describe("giving out a model", () => {
  it("gives him his coins back after a day of that, if it isn't ready", async () => {
    results = ["hang"];
    open().maker.want(ITEM, null);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    await workshop?.stop();
    const { maker } = open(null);
    maker.want(ITEM, null);
    expect(maker.outcome(ITEM)).toBeNull(); // one start with a forgotten key cancels nothing
    now += DAY;
    expect(maker.outcome(ITEM)).toBe("failed");
    expect(record().state).toBe("failed");
  });

  it("only happens once the author has said yes", async () => {
    const { maker, answer, model } = open();
    maker.want(ITEM, null);
    maker.want(BETTER, ITEM);
    await reaches("waiting", BETTER);
    expect(model(ITEM.askedAt)).toBeUndefined();
    expect(model(1)).toBeUndefined();
    answer(ITEM.askedAt, true);
    answer(BETTER.askedAt, false);
    expect(model(ITEM.askedAt)).toMatchObject({ type: "model/gltf-binary", body: smallModel(), caching: expect.stringContaining("immutable") });
    expect(model(ITEM.askedAt)).toBe(model(ITEM.askedAt)); // kept ready
    expect(model(BETTER.askedAt)).toBeUndefined();
  });
});
