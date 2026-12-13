// Draws shots in a browser with no window, on the viewer's film page
// (packages/viewer/film.html), given out by film-page.ts.

import type { FilmJob } from "@kimi-mando/shared";
import { chromium, type Browser, type Page } from "playwright-core";
import { VIDEO_SETTINGS } from "../config/settings";
import { openFilmPage } from "./film-page";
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
  const filmPage = await openFilmPage().catch(async (error: unknown) => {
    await browser.close();
    throw error;
  });

  async function film(page: Page, job: FilmJob, onFrame: (jpeg: Buffer) => Promise<void>): Promise<void> {
    // What goes wrong on the page is otherwise only seen in its own console.
    let pageError: Error | null = null;
    page.on("pageerror", (error) => (pageError ??= error));
    page.setDefaultTimeout(0);
    await page.goto(filmPage.address);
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
      await filmPage.close();
    },
  };
}
