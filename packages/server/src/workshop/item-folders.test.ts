import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { openItemFolders } from "./item-folders";

const ITEM = { askedAt: 1_765_000_000_000, hobby: "surfing", level: 2, words: "a foam board", price: 10 };
let folder: string;
let said: string[];
const open = () => openItemFolders(folder, (line) => said.push(line));

beforeEach(() => {
  folder = join(mkdtempSync(join(tmpdir(), "items-")), "items");
  said = [];
});

describe("the items' folders", () => {
  it("keep each item with what was asked, and are the same after a restart", () => {
    const folders = open();
    const record = folders.begin(ITEM, null, 5);
    expect(record).toMatchObject({ ...ITEM, before: null, state: "making", errors: [] });
    folders.putScript(ITEM.askedAt, 1, "import bpy\n");
    folders.keep({ ...record, errors: ["line 1: no"] });
    const again = open();
    expect(again.all()).toEqual([{ ...record, errors: ["line 1: no"] }]);
    expect(again.script(ITEM.askedAt, 1)).toBe("import bpy\n");
    expect(again.script(ITEM.askedAt, 2)).toBeNull();
    expect(readdirSync(join(folder, String(ITEM.askedAt))).sort()).toEqual(["item.json", "try-1.py"]);
    expect(said).toEqual([]);
  });

  it("give them oldest first, and the files only once they're there", () => {
    const folders = open();
    folders.begin({ ...ITEM, askedAt: 1000 }, null, 5);
    folders.begin({ ...ITEM, askedAt: 200 }, null, 5);
    expect(folders.all().map(({ askedAt }) => askedAt)).toEqual([200, 1000]);
    expect(folders.model(200)).toBeNull();
    folders.putFiles(200, Buffer.from("model"), Buffer.from("picture"));
    expect(String(folders.model(200))).toBe("model");
    expect(String(folders.picture(200))).toBe("picture");
    mkdirSync(join(folder, "1000", "item.glb")); // can't be read as a file
    expect(folders.model(1000)).toBeNull();
    expect(said).toHaveLength(1);
  });

  it("pass over anything else in there, and say so if an item's file is damaged", () => {
    mkdirSync(join(folder, "123"), { recursive: true });
    mkdirSync(join(folder, "456"));
    mkdirSync(join(folder, "notes"));
    writeFileSync(join(folder, "example_item.glb"), "");
    writeFileSync(join(folder, "123", "item.json"), "{ half");
    expect(open().all()).toEqual([]);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("123");
  });

  it("set an old folder aside when another item has its number, as in a new game", () => {
    open().begin(ITEM, null, 5);
    const folders = open();
    folders.begin({ ...ITEM, hobby: "bees" }, null, 6);
    folders.begin({ ...ITEM, hobby: "chess" }, null, 7);
    expect(folders.all()).toHaveLength(1);
    const old = (n: number) => join(folder, `${ITEM.askedAt}-old-${n}`, "item.json");
    expect(readFileSync(old(1), "utf8")).toContain("surfing");
    expect(readFileSync(old(2), "utf8")).toContain("bees");
    expect(existsSync(old(3))).toBe(false);
    expect(open().all()).toMatchObject([{ hobby: "chess" }]);
  });
});
