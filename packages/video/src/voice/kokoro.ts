// Mando's voice: Kokoro, a small free speech model (Apache-2.0) that runs on
// this computer, so it costs nothing and no words leave the machine. The first
// use downloads the model. Its makers say it was trained only on freely usable
// audio and no cloned voices; they don't say where each voice came from
// (https://huggingface.co/hexgrad/Kokoro-82M).

import { env } from "@huggingface/transformers";
import { KokoroTTS, type GenerateOptions } from "kokoro-js";
import { VIDEO_SETTINGS } from "../config/settings";
import { PATHS } from "../paths";
import { sayInPieces, speakable, type Voice } from "./voice";

let model: Promise<KokoroTTS> | null = null;

/** Loads the model the first time it's needed, then keeps it. */
function loadModel(): Promise<KokoroTTS> {
  env.cacheDir = PATHS.voiceModel;
  const { id, precision } = VIDEO_SETTINGS.voice.model;
  model ??= KokoroTTS.from_pretrained(id, { dtype: precision, device: "cpu" });
  return model;
}

/** One of Kokoro's voices, like "am_puck". Throws, listing them, if there's no such voice. */
export async function kokoroVoice(name: string): Promise<Voice> {
  const speech = await loadModel();
  if (!(name in speech.voices)) throw new Error(`There's no voice called "${name}". Try one of: ${Object.keys(speech.voices).join(", ")}`);
  const voice = name as NonNullable<GenerateOptions["voice"]>;
  return {
    async speak(line, speed) {
      const words = speakable(line);
      if (words === "") return null;
      return sayInPieces(words, VIDEO_SETTINGS.voice.mostAtOnce, async (piece) => {
        const spoken = await speech.generate(piece, { voice, speed });
        return { samples: spoken.audio as Float32Array, rate: spoken.sampling_rate };
      });
    },
  };
}
