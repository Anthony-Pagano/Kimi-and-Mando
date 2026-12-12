// Joins the frames and the sound into an MP4 with ffmpeg, the way Instagram
// wants Reels: H.264 and AAC, the index at the front, no edit lists.

import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import ffmpegPath from "ffmpeg-static";
import { VIDEO_SETTINGS } from "../config/settings";
import { wavBytes } from "../sound/wav";
import { FRAME_DIGITS, type Encoder } from "./make-video";

/** Runs ffmpeg, and throws with what it said if it fails. */
function ffmpeg(args: readonly string[]): Promise<void> {
  return new Promise((done, fail) => {
    const run = spawn(ffmpegPath as unknown as string, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    let said = "";
    run.stderr.on("data", (text: Buffer) => (said += text.toString()));
    run.on("error", fail);
    run.on("close", (code) => (code === 0 ? done() : fail(new Error(`ffmpeg couldn't make the video: ${said.trim() || `it stopped with code ${code}`}`))));
  });
}

export const ffmpegEncoder: Encoder = {
  async encode(frames, sound, to) {
    const { fps, quality, soundBitrate, soundRateOut } = { fps: VIDEO_SETTINGS.fps, ...VIDEO_SETTINGS.file };
    const track = join(frames, "..", "sound.wav");
    await writeFile(track, wavBytes(sound));
    await ffmpeg([
      ...["-framerate", String(fps), "-i", join(frames, `%0${FRAME_DIGITS}d.jpg`), "-i", track],
      // JPEGs use the whole range of brightness; video players expect the narrower one.
      ...["-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"],
      // No frames that depend on later ones: those need an edit list to line up with the sound.
      ...["-c:v", "libx264", "-crf", String(quality), "-bf", "0"],
      ...["-c:a", "aac", "-b:a", soundBitrate, "-ar", String(soundRateOut)],
      ...["-use_editlist", "0", "-movflags", "+faststart", to],
    ]);
  },
};
