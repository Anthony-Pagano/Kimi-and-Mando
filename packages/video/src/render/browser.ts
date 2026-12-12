// Draws shots in a browser with no window, on the viewer's film page
// (packages/viewer/film.html). It serves the page itself, on this computer only.

import type { FilmJob } from "@kimi-mando/shared";
import { chromium, type Browser, type Page } from "playwright-core";
import { createServer } from "vite";
import { VIDEO_SETTINGS } from "../config/settings";
import { PATHS } from "../paths";
import type { Filmer } from "./make-video";

/** What the film page offers (packages/viewer/src/film/film.ts). */
interface FilmWindow {
  readonly film?: { open(job: FilmJob): Promise<void>; frame(index: number): string };
}

export interface BrowserFilmer extends Filmer {
  close(): Promise<void>;
}

async function launchBrowser(): Promise<Browser> {
  try {
    return await chromium.launch({ args: ["--use-gl=angle", "--enable-unsafe-swiftshader"] });
  } catch (error) {
    if (!String(error).includes("Executable doesn't exist")) throw error;
    throw new Error("No browser to draw with. Install it with: npx playwright-core install chromium-headless-shell");
  }
}

export async function browserFilmer(): Promise<BrowserFilmer> {
  // Drawn by the processor when there's no graphics card (a server has none).
  const browser = await launchBrowser();
  const server = await createServer({
    root: PATHS.viewer,
    logLevel: "error",
    // Not watching for changes: an edit to the code halfway would reload the page under the drawing.
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  });
  await server.listen();
  const address = `${server.resolvedUrls!.local[0]!}film.html`;

  async function film(page: Page, job: FilmJob, onFrame: (jpeg: Buffer) => Promise<void>): Promise<void> {
    // What goes wrong on the page is otherwise only seen in its own console.
    let pageError: Error | null = null;
    page.on("pageerror", (error) => (pageError ??= error));
    page.setDefaultTimeout(0);
    await page.goto(address);
    await page.waitForFunction(() => !!(globalThis as FilmWindow).film, null, { timeout: VIDEO_SETTINGS.pageOpensWithin }).catch((error: unknown) => {
      throw pageError ?? error;
    });
    await page.evaluate((shot) => (globalThis as FilmWindow).film!.open(shot), job);
    for (let index = 0; index < job.frames; index++) {
      const jpeg = await page.evaluate((i) => (globalThis as FilmWindow).film!.frame(i), index);
      await onFrame(Buffer.from(jpeg, "base64"));
    }
  }

  return {
    async film(job, onFrame) {
      // A fresh page for every shot, so nothing is left over from the last one.
      const page = await browser.newPage();
      try {
        await film(page, job, onFrame);
      } finally {
        await page.close();
      }
    },
    async close() {
      await browser.close();
      await server.close();
    },
  };
}
