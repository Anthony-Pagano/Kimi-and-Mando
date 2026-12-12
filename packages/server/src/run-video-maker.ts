// Makes one video by running the video program (packages/video) on its own: it
// keeps the processor busy for minutes, and the world has to go on meanwhile.
// So it runs at the lowest priority, and if it breaks, only the video is lost.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { constants, setPriority } from "node:os";
import { MODEL_SETTINGS } from "@kimi-mando/agents";
import type { Make } from "./video-queue";

export interface MakerOptions {
  /** A video that takes longer than this is given up on. */
  readonly longestMs: number;
  /** How long it gets to close its browser before it's stopped for good. */
  readonly graceMs: number;
  /** What Node runs: the video program, with any options for Node first. */
  readonly program: readonly string[];
}

export function runVideoMaker({ longestMs, graceMs, program }: MakerOptions): Make {
  return (job, stop) =>
    new Promise((resolve, reject) => {
      if (stop.aborted) return reject(new Error("it was stopped"));
      // It needs no AI, so it doesn't get the key.
      const { [MODEL_SETTINGS.apiKeyEnv]: _key, ...env } = process.env;
      const args = [...program, job.list, "--out", job.out, "--time", job.time, "--mess", String(job.mess)];
      // `detached` puts it and what it starts (a browser, ffmpeg) in a group of
      // their own, so they can all be stopped together.
      const maker = spawn(process.execPath, args, { env, detached: true, stdio: ["ignore", "ignore", "pipe"] });

      let complaint = "";
      maker.stderr.on("data", (text: Buffer) => (complaint = (complaint + text.toString()).slice(-KEPT_CHARS)));

      const signalAll = (signal: NodeJS.Signals): void => {
        if (maker.pid === undefined) return;
        try {
          process.kill(-maker.pid, signal); // minus: the whole group
        } catch {
          // Nothing left to stop.
        }
      };
      let givenUp: string | null = null;
      let grace: NodeJS.Timeout | undefined;
      const giveUp = (why: string): void => {
        givenUp ??= why;
        signalAll("SIGTERM");
        grace = setTimeout(() => signalAll("SIGKILL"), graceMs);
      };
      const tooLong = setTimeout(() => giveUp("it took too long"), longestMs);
      const stopped = (): void => giveUp("it was stopped");
      stop.addEventListener("abort", stopped, { once: true });
      const serverGone = (): void => signalAll("SIGTERM"); // a second Ctrl+C doesn't wait for the rest
      process.once("exit", serverGone);

      const finish = (problem: string | null): void => {
        clearTimeout(tooLong);
        clearTimeout(grace);
        stop.removeEventListener("abort", stopped);
        process.removeListener("exit", serverGone);
        signalAll("SIGKILL"); // anything it left running
        if (givenUp !== null) reject(new Error(givenUp));
        else if (problem !== null) reject(new Error(problem));
        else resolve();
      };
      maker.once("error", (error) => finish(error.message));
      maker.once("exit", (code) => {
        if (code !== 0) finish(complaint.trim() || `the video program ended with ${code ?? "a signal"}`);
        else finish(existsSync(job.out) ? null : "it finished, but there's no video");
      });

      if (maker.pid !== undefined) {
        try {
          setPriority(maker.pid, constants.priority.PRIORITY_LOW);
        } catch {
          // It's slower on the world, but it still works.
        }
      }
    });
}

/** How much of the program's complaint is kept: its end says what went wrong. */
const KEPT_CHARS = 500;
