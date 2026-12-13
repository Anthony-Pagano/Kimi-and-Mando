import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createStorage, type Storage } from "./storage";

const NAME = "3f0e8a52-1111-4222-8333-944455556666.mp4";
const VIDEO = Buffer.alloc(300_000, 7);
let folder: string;
let web: Server;
let storage: Storage;
let site: string;
beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "kimi-mando-storage-"));
  web = createServer((request, response) => {
    if (!storage.handle(request, response)) response.writeHead(418).end();
  });
  await new Promise<void>((done) => web.listen(0, "127.0.0.1", done));
  site = `http://127.0.0.1:${(web.address() as AddressInfo).port}`;
  storage = createStorage({ folder: join(folder, "public"), siteUrl: `${site}/` });
  writeFileSync(join(folder, "video.mp4"), VIDEO);
  writeFileSync(join(folder, "login.json"), "the login");
});
afterEach(() => {
  web.closeAllConnections();
  web.close();
});

describe("where his videos wait for Instagram", () => {
  it("gives a video to anyone who knows its address, and takes it away again", async () => {
    expect((await fetch(storage.url(NAME))).status).toBe(404);
    await storage.put(NAME, join(folder, "video.mp4"));
    expect(storage.url(NAME)).toBe(`${site}/videos/${NAME}`);
    const answer = await fetch(storage.url(NAME));
    expect([answer.status, answer.headers.get("content-type"), answer.headers.get("content-length")]).toEqual([200, "video/mp4", "300000"]);
    expect(Buffer.from(await answer.arrayBuffer()).equals(VIDEO)).toBe(true);
    const head = await fetch(storage.url(NAME), { method: "HEAD" });
    expect([head.status, head.headers.get("content-length")]).toEqual([200, "300000"]);
    await storage.remove(NAME);
    await storage.remove(NAME); // fine if it's already gone
    expect((await fetch(storage.url(NAME))).status).toBe(404);
  });

  it("gives out nothing else, however the address is written", async () => {
    await storage.put(NAME, join(folder, "video.mp4"));
    for (const path of ["", "../login.json", "..%2flogin.json", "%2e%2e/login.json", "login.json", NAME.slice(0, -1), `${NAME}/`, `x/../${NAME}x`]) {
      // Not with fetch: it would tidy the address up before sending it.
      const { status } = await raw(`/videos/${path}`);
      expect([path, status]).toEqual([path, 404]);
    }
    expect((await fetch(storage.url(NAME), { method: "DELETE" })).status).toBe(404);
    expect(existsSync(join(folder, "public", NAME))).toBe(true);
    expect((await fetch(`${site}/index.html`)).status).toBe(418); // not its business
  });
});

async function raw(path: string): Promise<{ status: number }> {
  const { request } = await import("node:http");
  return new Promise((resolve, reject) => {
    request({ host: "127.0.0.1", port: new URL(site).port, path }, (answer) => {
      answer.resume();
      resolve({ status: answer.statusCode ?? 0 });
    })
      .once("error", reject)
      .end();
  });
}
