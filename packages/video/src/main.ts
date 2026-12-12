// `npm run video -- <shot-list.json>`: makes one video from a shot list.

import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { shotListSchema } from "@kimi-mando/shared";
import { z } from "zod";
import { VIDEO_SETTINGS } from "./config/settings";
import { PATHS } from "./paths";
import { browserFilmer } from "./render/browser";
import { ffmpegEncoder } from "./render/encode";
import { makeVideo } from "./render/make-video";
import { kokoroVoice } from "./voice/kokoro";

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
  // The date only matters for the light, and any day will do; Sydney is 11 hours ahead of UTC on this one.
  const time = Date.parse(`2026-12-16T${values.time}:00+11:00`);

  const began = Date.now();
  const voice = await kokoroVoice(values.voice ?? VIDEO_SETTINGS.voice.name);
  const filmer = await browserFilmer();
  try {
    const onShot = (shot: number): void => console.log(`Filming shot ${shot} of ${checked.data.shots.length}`);
    const made = await makeVideo(checked.data, { time, mess }, out, { voice, filmer, encoder: ffmpegEncoder, onShot });
    console.log(`${made.video}\n${made.seconds.toFixed(1)} seconds long, made in ${((Date.now() - began) / 60_000).toFixed(1)} minutes.`);
  } finally {
    await filmer.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
