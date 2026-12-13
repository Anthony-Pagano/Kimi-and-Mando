// The word table: a list of numbers for each of about 29,500 words and parts of
// words, made by others from an AI model (potion-base-8M, MIT licence). Words
// used in the same way have much the same numbers. A text's numbers are those of
// its words added up, so it's plain arithmetic: no AI runs here.
//
// It's 31 MB, so it isn't in the repo: it's downloaded once, into the data
// folder. Each file must be exactly the one we chose (its fingerprint is below),
// or it isn't used.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import type { Meaning, Originality } from "./alike";

export interface TableFile {
  readonly name: string;
  readonly url: string;
  readonly sha256: string;
}

const FROM = "https://huggingface.co/minishlab/potion-base-8M/resolve/bf8b056651a2c21b8d2565580b8569da283cab23";

const FILES: { readonly tokenizer: TableFile; readonly numbers: TableFile } = {
  /** Every word and part of a word, and which row of the table is its. */
  tokenizer: { name: "tokenizer.json", url: `${FROM}/tokenizer.json`, sha256: "e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50" },
  /** The rows. */
  numbers: { name: "model.safetensors", url: `${FROM}/model.safetensors`, sha256: "f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2" },
};

/** Give up on a download after this long. */
const DOWNLOAD_MS = 5 * 60_000;

/** What a word that isn't in the table, and can't be built from parts that are, is read as. */
const UNKNOWN = "[UNK]";

/**
 * The numbers file starts with the length of its header (8 bytes), then has the
 * header (JSON: how many rows, how many numbers in each, where they are), then
 * all the numbers in one long line.
 */
export function readWordTable(tokenizerFile: Buffer, numbersFile: Buffer): Meaning {
  const start = 8 + Number(numbersFile.readBigUInt64LE(0));
  const { embeddings } = JSON.parse(numbersFile.toString("utf8", 8, start));
  if (embeddings.dtype !== "F32") throw new Error(`The word table's numbers are stored as ${embeddings.dtype}, and this reads F32`);
  const width: number = embeddings.shape[1];
  const [from, to]: [number, number] = embeddings.data_offsets;
  // Copied out, as the numbers have to start at a multiple of 4 bytes in memory.
  const numbers = new Float32Array(new Uint8Array(numbersFile.subarray(start + from, start + to)).buffer);

  const tokenizer = new Tokenizer(JSON.parse(tokenizerFile.toString("utf8")), {});
  const unknown = tokenizer.token_to_id(UNKNOWN);
  return (text) => {
    const sum = new Array<number>(width).fill(0);
    for (const row of tokenizer.encode(text, { add_special_tokens: false }).ids) {
      if (row === unknown) continue;
      for (let i = 0; i < width; i++) sum[i]! += numbers[row * width + i]!;
    }
    return sum;
  };
}

const isRight = (data: Buffer, { sha256 }: TableFile): boolean => createHash("sha256").update(data).digest("hex") === sha256;

/** The file from the folder, or else downloaded into it. */
async function fetched(folder: string, file: TableFile, get: typeof fetch, stop: AbortSignal): Promise<Buffer> {
  const path = join(folder, file.name);
  if (existsSync(path)) {
    const data = readFileSync(path);
    if (isRight(data, file)) return data;
  }
  const answer = await get(file.url, { signal: AbortSignal.any([stop, AbortSignal.timeout(DOWNLOAD_MS)]) });
  if (!answer.ok) throw new Error(`Couldn't download ${file.name}: ${answer.status}`);
  const data = Buffer.from(await answer.arrayBuffer());
  if (!isRight(data, file)) throw new Error(`The downloaded ${file.name} isn't the file we chose`);
  mkdirSync(folder, { recursive: true });
  // Under another name first, so a stop halfway never leaves half a file under the real one.
  writeFileSync(`${path}.part`, data);
  renameSync(`${path}.part`, path);
  return data;
}

const NEVER = new AbortController().signal;

/** The word table in `folder`, downloaded first if it isn't there. Throws if it can't be had. */
export async function openWordTable(folder: string, get: typeof fetch = fetch, files = FILES, stop: AbortSignal = NEVER): Promise<Meaning> {
  const tokenizer = await fetched(folder, files.tokenizer, get, stop);
  return readWordTable(tokenizer, await fetched(folder, files.numbers, get, stop));
}

export interface OpeningTable {
  readonly originality: Originality;
  /** Once it's open, or it's clear that it won't be. Never throws. */
  readonly done: Promise<void>;
  /** Gives up on a download that's still going. */
  stop(): void;
}

/** Opens the word table while the world goes on. Without it his videos just aren't compared, so nothing waits for it, and nothing stops if it can't be had. */
export function openInBackground(folder: string, say: (line: string) => void, get: typeof fetch = fetch, files = FILES): OpeningTable {
  let table: Meaning | null = null;
  const stopping = new AbortController();
  const open = async (): Promise<void> => {
    try {
      table = await openWordTable(folder, get, files, stopping.signal);
    } catch (error) {
      if (!stopping.signal.aborted) say(`His videos aren't compared with each other until the next start: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  return { originality: { meaning: () => table, onCompared: say }, done: open(), stop: () => stopping.abort() };
}
