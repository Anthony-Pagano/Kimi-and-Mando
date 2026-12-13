import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { openFilmPage } from "./film-page";

test("gives out the film page with everything it loads, on this computer only, and clears up after itself", async () => {
  const page = await openFilmPage();
  expect(page.address).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/film\.html$/);
  const html = await (await fetch(page.address)).text();
  const scripts = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(([, path]) => new URL(path!, page.address).href);
  expect(scripts.length).toBeGreaterThan(0);
  // Built: joined and ready to run, so a computer that has never opened it doesn't have to prepare anything first.
  for (const script of scripts) expect(script).toContain("/assets/");
  for (const file of [...scripts, new URL("/models/mando.glb", page.address).href]) expect((await fetch(file)).headers.get("content-type")).not.toContain("text/html");
  expect(existsSync(page.folder)).toBe(true);
  await page.close();
  expect(existsSync(page.folder)).toBe(false);
}, 60_000);
