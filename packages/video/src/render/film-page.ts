// Gives out the viewer's film page (packages/viewer/film.html), on this
// computer only. It's built first, into a folder of its own that's deleted
// afterwards: a built page opens the same way on a computer that has never
// opened it before, and an edit to the code halfway can't change the picture.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, preview } from "vite";
import { PATHS } from "../paths";

export interface FilmPage {
  readonly address: string;
  /** Where the built page is until it's closed. */
  readonly folder: string;
  close(): Promise<void>;
}

export async function openFilmPage(): Promise<FilmPage> {
  const folder = await mkdtemp(join(tmpdir(), "film-page-"));
  const clearUp = (): Promise<void> => rm(folder, { recursive: true, force: true });
  try {
    const about = { root: PATHS.viewer, logLevel: "error" } as const;
    await build({ ...about, build: { outDir: folder, emptyOutDir: false, chunkSizeWarningLimit: Infinity, rolldownOptions: { input: join(PATHS.viewer, "film.html") } } });
    const server = await preview({ ...about, build: { outDir: folder }, preview: { host: "127.0.0.1", port: 0 } });
    return {
      address: `${server.resolvedUrls!.local[0]!}film.html`,
      folder,
      async close() {
        await server.close();
        await clearUp();
      },
    };
  } catch (error) {
    await clearUp();
    throw error;
  }
}
