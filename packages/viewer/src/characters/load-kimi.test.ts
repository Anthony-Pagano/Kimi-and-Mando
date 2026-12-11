// Finding Kimi for the page: her real file when it's there, and the
// placeholder, with the console saying why, whenever it isn't or won't load.

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { VISUALS, type Visuals } from "../config/visuals";
import { findKimi, loadKimi } from "./load-kimi";

const fs = (await import("node:fs" as string)) as { readFileSync(path: URL): Uint8Array };

let glb: ArrayBuffer;
beforeAll(() => {
  // The loader needs `self` (a browser name) in Node.
  (globalThis as Record<string, unknown>).self ??= globalThis;
  const bytes = fs.readFileSync(new URL("../../public/models/kimi.glb", import.meta.url));
  glb = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Visuals that ask the file for one more piece than it has. */
function askingFor(piece: string): Visuals {
  const kimi = VISUALS.characters.kimi;
  return {
    ...VISUALS,
    characters: { ...VISUALS.characters, kimi: { ...kimi, glb: { ...kimi.glb, pieces: [...kimi.glb.pieces, piece] } } },
  };
}

/** Whether this Kimi is the real one: only the file has a painted face shell. */
const isReal = (kimi: Awaited<ReturnType<typeof findKimi>>): boolean => kimi.root.getObjectByName("face") !== undefined;

/** Hides the messages three prints because her face picture can't be decoded in Node. */
function quietPictures(): void {
  vi.spyOn(console, "error").mockImplementation(() => {});
}

describe("loading Kimi from a file", () => {
  it("names a piece the file doesn't have", async () => {
    quietPictures();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(loadKimi(glb.slice(0), askingFor("antenna"))).rejects.toThrow(/"antenna"/);
  });
});

describe("finding Kimi for the page", () => {
  const serve = (status: number, body: ArrayBuffer | string): void => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body, { status }));
  };

  it("uses the placeholder when there's no file", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    serve(404, "Not found");
    const kimi = await findKimi(VISUALS);
    expect(isReal(kimi)).toBe(false);
    expect(kimi.pieces.tail).toBeDefined();
  });

  it("treats a page sent instead of the file as no file, not a broken one", async () => {
    // Vite's dev server answers a missing file with the page itself.
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    serve(200, "<!doctype html><html></html>");
    expect(isReal(await findKimi(VISUALS))).toBe(false);
    expect(info).toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it("uses the placeholder, with a warning, when the server never answers", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));
    expect(isReal(await findKimi(VISUALS))).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Couldn't load Kimi"), expect.anything());
  });

  it("uses the placeholder, with a warning, when the file lacks a piece", async () => {
    quietPictures();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    serve(200, glb.slice(0));
    expect(isReal(await findKimi(askingFor("antenna")))).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Couldn't load Kimi"), expect.anything());
  });

  it("loads the file when it's there", async () => {
    quietPictures();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    serve(200, glb.slice(0));
    expect(isReal(await findKimi(VISUALS))).toBe(true);
  });
});
