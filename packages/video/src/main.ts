// `npm run video -- <shot-list.json>`: makes one video from a shot list.

import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { shotListSchema } from "@kimi-mando/shared";
import { z } from "zod";
import { makeHere } from "./make-here";
import { PATHS } from "./paths";

const USAGE = "Use: npm run video -- <shot-list.json> [--out file.mp4] [--voice name] [--time 15:00] [--mess 20]";

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { out: { type: "string" }, voice: { type: "string" }, time: { type: "string", default: "15:00" }, mess: { type: "string", default: "20" } },
  });
  const [file] = positionals;
  const mess = Number(values.mess);
  if (file === undefined || !/^([01]\d|2[0-3]):[0-5]\d$/.test(values.time) || !(mess >= 0 && mess <= 100)) throw new Error(USAGE);

  const checked = shotListSchema.safeParse(JSON.parse(await readFile(file, "utf8")));
  if (!checked.success) throw new Error(`${file} isn't a shot list: ${z.prettifyError(checked.error)}`);
  const out = resolve(values.out ?? join(PATHS.videos, `${basename(file, ".json")}.mp4`));
  const began = Date.now();
  const made = await makeHere({ list: checked.data, time: values.time, mess, out, voice: values.voice });
  console.log(`${made.video}\n${made.seconds.toFixed(1)} seconds long, made in ${((Date.now() - began) / 60_000).toFixed(1)} minutes.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
