// With a tiny table of our own: three words, two numbers each.

import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openInBackground, openWordTable, readWordTable, type TableFile } from "./word-table";

const tokenizer = Buffer.from(JSON.stringify({
  version: "1.0", truncation: null, padding: null, added_tokens: [], post_processor: null, decoder: null,
  normalizer: { type: "BertNormalizer", clean_text: true, handle_chinese_chars: true, strip_accents: null, lowercase: true },
  pre_tokenizer: { type: "BertPreTokenizer" },
  model: { type: "WordPiece", unk_token: "[UNK]", continuing_subword_prefix: "##", max_input_chars_per_word: 100, vocab: { "[UNK]": 0, fridge: 1, work: 2, "##s": 3 } },
}));
/** The file's own layout: how long the header is, the header, then the numbers. */
function table(rows: readonly (readonly number[])[], dtype = "F32"): Buffer {
  const numbers = Buffer.from(Float32Array.from(rows.flat()).buffer);
  const header = Buffer.from(JSON.stringify({ embeddings: { dtype, shape: [rows.length, rows[0]!.length], data_offsets: [0, numbers.length] } }));
  const length = Buffer.alloc(8);
  length.writeBigUInt64LE(BigInt(header.length));
  return Buffer.concat([length, header, numbers]);
}
const numbers = table([[9, 9], [1, 0], [0, 1], [0.5, 0]]);

describe("readWordTable", () => {
  const meaning = readWordTable(tokenizer, numbers);

  it("adds up the numbers of a text's words, in any case", () => {
    expect(meaning("Fridge work FRIDGE")).toEqual([2, 1]);
  });

  it("builds a word it doesn't have from its parts, and skips one it can't", () => {
    expect(meaning("fridges")).toEqual([1.5, 0]);
    expect(meaning("zzz 😴 work")).toEqual([0, 1]);
    expect(meaning("")).toEqual([0, 0]);
  });

  it("refuses numbers stored another way", () => {
    expect(() => readWordTable(tokenizer, table([[1, 2]], "F16"))).toThrow(/F16/);
  });
});

describe("openWordTable", () => {
  const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");
  const files: { tokenizer: TableFile; numbers: TableFile } = {
    tokenizer: { name: "words.json", url: "https://table.test/words", sha256: sha256(tokenizer) },
    numbers: { name: "numbers.bin", url: "https://table.test/numbers", sha256: sha256(numbers) },
  };
  const folder = () => join(mkdtempSync(join(tmpdir(), "kimi-mando-words-")), "word-table");
  /** A download that counts, and gives these for the two files. */
  function site(words: Buffer = tokenizer, table: Buffer = numbers) {
    const asked: string[] = [];
    const get = (async (url: string) => {
      asked.push(url);
      return new Response(new Uint8Array(url.endsWith("words") ? words : table));
    }) as typeof fetch;
    return { asked, get };
  }

  it("downloads the table once, and after that reads it from the folder", async () => {
    const at = folder();
    const { asked, get } = site();
    expect((await openWordTable(at, get, files))("work")).toEqual([0, 1]);
    expect((await openWordTable(at, get, files))("work")).toEqual([0, 1]);
    expect(asked).toEqual([files.tokenizer.url, files.numbers.url]);
    expect(readdirSync(at).sort()).toEqual(["numbers.bin", "words.json"]);
  });

  it("keeps nothing that isn't exactly the file we chose", async () => {
    const at = folder();
    await expect(openWordTable(at, site(tokenizer, Buffer.from("something else")).get, files)).rejects.toThrow(/numbers\.bin/);
    expect(existsSync(join(at, "numbers.bin"))).toBe(false);
  });

  it("downloads one again that got damaged on the disk", async () => {
    const at = folder();
    await openWordTable(at, site().get, files);
    writeFileSync(join(at, "numbers.bin"), "cut off");
    const { asked, get } = site();
    await openWordTable(at, get, files);
    expect(asked).toEqual([files.numbers.url]);
    expect(readFileSync(join(at, "numbers.bin"))).toEqual(numbers);
  });

  it("can be opened in the background: nothing to compare with until it's there, and one line if it never is", async () => {
    const said: string[] = [];
    const table = openInBackground(folder(), (line) => said.push(line), site().get, files);
    expect(table.originality.meaning()).toBeNull();
    await table.done;
    expect(table.originality.meaning()?.("work")).toEqual([0, 1]);
    expect(said).toEqual([]);

    const down = openInBackground(folder(), (line) => said.push(line), (async () => Promise.reject(new Error("no connection"))) as typeof fetch, files);
    await down.done;
    expect(down.originality.meaning()).toBeNull();
    expect(said).toEqual([expect.stringMatching(/aren't compared.*no connection/)]);
  });

  it("stops a download at once, and without a word, when the server stops", async () => {
    const said: string[] = [];
    const slow = ((_: string, { signal }: RequestInit) => new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)))) as unknown as typeof fetch;
    const table = openInBackground(folder(), (line) => said.push(line), slow, files);
    table.stop();
    await table.done;
    expect(said).toEqual([]);
  });

  it("says so when the download isn't there", async () => {
    const gone = (async () => new Response("", { status: 404 })) as typeof fetch;
    await expect(openWordTable(folder(), gone, files)).rejects.toThrow(/404/);
  });
});
