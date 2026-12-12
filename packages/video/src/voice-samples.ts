// `npm run voice-samples`: each candidate voice says the same lines, for the
// author to pick from. Saves one WAV file per voice in data/voices/.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { VIDEO_SETTINGS } from "./config/settings";
import { PATHS } from "./paths";
import { wavBytes } from "./sound/wav";
import { kokoroVoice } from "./voice/kokoro";

const LINES = "So. Funny story. Turns out rent is every week. Anyway, follow for tips.";

await mkdir(PATHS.voiceSamples, { recursive: true });
for (const name of VIDEO_SETTINGS.voice.candidates) {
  const sound = await (await kokoroVoice(name)).speak(LINES, 1);
  const file = join(PATHS.voiceSamples, `${name}.wav`);
  await writeFile(file, wavBytes(sound!));
  console.log(file);
}
