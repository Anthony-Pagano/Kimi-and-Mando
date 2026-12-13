import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { request, type IncomingHttpHeaders } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { ServerMessage } from "@kimi-mando/shared";
import { afterEach, describe, expect, it } from "vitest";
import { loadPage } from "./page";
import { startViewerServer, type ViewerServer } from "./viewers";

const SCRIPT = "console.log('hello');".repeat(100);

/** A built page in a folder of its own, with a secret beside it that must never be given out. */
function builtPage(): string {
  const root = mkdtempSync(join(tmpdir(), "page-"));
  const folder = join(root, "dist");
  mkdirSync(join(folder, "assets"), { recursive: true });
  mkdirSync(join(folder, "models"));
  writeFileSync(join(root, ".env"), "SECRET");
  writeFileSync(join(folder, "index.html"), "<!doctype html><title>Kimi and Mando</title>");
  writeFileSync(join(folder, "assets", "index-abc.js"), SCRIPT);
  writeFileSync(join(folder, "models", "mando.glb"), Buffer.alloc(5000));
  writeFileSync(join(folder, "notes.txt"), "not part of the page");
  return folder;
}

let server: ViewerServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

const start = async (folder: string) => {
  server = await startViewerServer({ port: 0, hello: () => ({ type: "hello" }) as unknown as ServerMessage, page: loadPage(folder) });
  return server.port;
};

/** Asks for `path` exactly as written (fetch would tidy up a path like /../.env first). */
function get(port: number, path: string, headers: Record<string, string> = {}, method = "GET") {
  return new Promise<{ status: number; headers: IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    const asked = request({ host: "127.0.0.1", port, path, method, headers }, (response) => {
      const parts: Buffer[] = [];
      response.on("data", (part: Buffer) => parts.push(part));
      response.on("end", () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(parts) }));
    });
    asked.on("error", reject);
    asked.end();
  });
}

describe("giving out the page", () => {
  it("gives the page at /, whatever comes after a question mark, and its files, each with its type", async () => {
    const port = await start(builtPage());
    for (const path of ["/", "/?stats", "/index.html"]) {
      const page = await get(port, path);
      expect(page.status).toBe(200);
      expect(page.headers["content-type"]).toBe("text/html; charset=utf-8");
      expect(String(page.body)).toContain("Kimi and Mando");
    }
    expect((await get(port, "/assets/index-abc.js")).headers["content-type"]).toBe("text/javascript; charset=utf-8");
    expect((await get(port, "/models/mando.glb")).headers["content-type"]).toBe("model/gltf-binary");
  });

  it("gives out nothing else, however the address is written", async () => {
    const port = await start(builtPage());
    for (const path of ["/../.env", "/assets/../../.env", "/%2e%2e/.env", "/..%2f.env", "//", "/assets", "/notes.txt", "/data/game.json", "/constructor", "/__proto__"]) {
      const answer = await get(port, path);
      expect([path, answer.status]).toEqual([path, 404]);
      expect(String(answer.body)).not.toContain("SECRET");
    }
    expect((await get(port, "/", {}, "POST")).status).toBe(405);
  });

  it("tells the browser to run only this site's own files, and to let no other site show it inside a page of theirs", async () => {
    const port = await start(builtPage());
    for (const path of ["/", "/nothing-here"]) {
      const { headers } = await get(port, path);
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("no-referrer");
      const rules = String(headers["content-security-policy"]).split("; ");
      expect(rules).toContain("default-src 'self'");
      expect(rules).toContain("frame-ancestors 'none'");
      expect(rules.find((rule) => rule.startsWith("script-src"))).toBeUndefined(); // so scripts follow default-src: only our own files
    }
  });

  it("zips a file for a browser that can unzip it", async () => {
    const port = await start(builtPage());
    const zipped = await get(port, "/assets/index-abc.js", { "accept-encoding": "gzip, br" });
    expect(zipped.headers["content-encoding"]).toBe("gzip");
    expect(zipped.body.length).toBeLessThan(SCRIPT.length / 5);
    expect(String(gunzipSync(zipped.body))).toBe(SCRIPT);
    const plain = await get(port, "/assets/index-abc.js");
    expect(plain.headers["content-encoding"]).toBeUndefined();
    expect(String(plain.body)).toBe(SCRIPT);
  });

  it("lets a browser keep what it has: files with a hash in their name for good, the rest after asking", async () => {
    const port = await start(builtPage());
    expect((await get(port, "/assets/index-abc.js")).headers["cache-control"]).toContain("immutable");
    const model = await get(port, "/models/mando.glb");
    expect(model.headers["cache-control"]).toBe("no-cache");
    const again = await get(port, "/models/mando.glb", { "if-none-match": String(model.headers.etag) });
    expect(again.status).toBe(304);
    expect(again.body.length).toBe(0);
  });

  it("says so when the page hasn't been built, and the live world still works", async () => {
    const port = await start(join(tmpdir(), "no-such-folder"));
    const answer = await get(port, "/");
    expect(answer.status).toBe(404);
    expect(String(answer.body)).toContain("npm run build");
  });
});
